import fs from 'fs';
import path from 'path';
import { randomBytes } from 'crypto';
import WebSocket from 'ws';
import { IsomorphicDRM, IsomorphicEdgeTTS } from 'edge-tts-universal';
import { logger } from '../../config/logger.js';
import { AppError } from '../../core/utils/appError.js';
import { MediaService } from '../media/media.service.js';
import { VOICE_PRESETS, VOICE_STYLE_RATE_DELTA } from './aiReels.constants.js';

/**
 * @file aiReels.tts.js
 * @description Unlimited Free Neural TTS synthesis via Microsoft Edge Read Aloud (edge-tts-universal)
 * with exact WordBoundary extraction and character-weighted fallback timing.
 */

const EDGE_V2_WSS_BASE = 'wss://api.msedgeservices.com/tts/cognitiveservices/websocket/v1';
const EDGE_TRUSTED_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
const EDGE_CHROMIUM_VERSION = '143.0.3650.75';
const EDGE_GEC_VERSION = `1-${EDGE_CHROMIUM_VERSION}`;
const EDGE_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0';

/**
 * Escapes characters unsafe inside SSML XML text nodes.
 * @param {string} text
 * @returns {string}
 */
const escapeXml = (text = '') =>
  String(text)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ' ')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

/**
 * Converts a short Edge voice ID (e.g., "hi-IN-MadhurNeural") to SSML full voice format.
 * @param {string} voiceId
 * @returns {string}
 */
const formatSsmlVoiceName = (voiceId = 'hi-IN-MadhurNeural') => {
  if (voiceId.startsWith('Microsoft Server Speech')) return voiceId;
  const match = /^([a-z]{2,})-([A-Z]{2,})-(.+Neural)$/.exec(voiceId.trim());
  if (!match) return 'Microsoft Server Speech Text to Speech Voice (hi-IN, MadhurNeural)';
  const [, lang, region, name] = match;
  return `Microsoft Server Speech Text to Speech Voice (${lang}-${region}, ${name})`;
};

/**
 * Computes normalized speech rate percentage (e.g., "+10%") from voice preset + delivery style.
 * @param {string} voiceName
 * @param {string} voiceStyle
 * @returns {string}
 */
export const resolveEffectiveRate = (voiceName = 'hi-IN-MadhurNeural', voiceStyle = 'energetic') => {
  const preset = VOICE_PRESETS.find((v) => v.id === voiceName) || VOICE_PRESETS[0];
  const basePct = parseInt(preset?.rate || '+6%', 10) || 6;
  const deltaPct = VOICE_STYLE_RATE_DELTA[voiceStyle] ?? 0;
  const combined = Math.max(-15, Math.min(20, basePct + deltaPct));
  return `${combined >= 0 ? '+' : ''}${combined}%`;
};

/**
 * Builds accurate character-weighted word timings across a spoken duration when exact boundary events are absent.
 * @param {string} text
 * @param {number} durationSec
 * @returns {Array<{ word: string, startSec: number, endSec: number }>}
 */
export const buildCharWeightedWordTimings = (text = '', durationSec = 5) => {
  const words = String(text).trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const padStart = Math.min(0.06, durationSec * 0.02);
  const padEnd = Math.min(0.08, durationSec * 0.03);
  const activeSpan = Math.max(0.4, durationSec - padStart - padEnd);

  // Give slightly higher weight to characters and trailing sentence punctuation pauses
  const weights = words.map((w) => {
    const cleanLen = Math.max(2, w.replace(/[^\p{L}\p{N}]/gu, '').length);
    const pauseBonus = /[,.!?।]$/.test(w) ? 2.5 : 0;
    return cleanLen + pauseBonus;
  });
  const totalWeight = weights.reduce((acc, val) => acc + val, 0) || words.length;

  let cursor = padStart;
  return words.map((word, idx) => {
    const segDur = (weights[idx] / totalWeight) * activeSpan;
    const startSec = Number(cursor.toFixed(3));
    const endSec = Number(Math.min(durationSec, cursor + segDur).toFixed(3));
    cursor += segDur;
    return { word, startSec, endSec };
  });
};

/**
 * Normalizes raw WordBoundary records against the probed MP3 duration.
 * @param {Array<{ word: string, startSec: number, endSec: number }>} boundaries
 * @param {string} narration
 * @param {number} durationSec
 * @returns {Array<{ word: string, startSec: number, endSec: number }>}
 */
const normalizeWordTimings = (boundaries = [], narration = '', durationSec = 5) => {
  const valid = boundaries
    .map((item) => ({
      word: String(item.word || '').trim(),
      startSec: Math.max(0, Math.min(durationSec, Number(item.startSec) || 0)),
      endSec: Math.max(0, Math.min(durationSec, Number(item.endSec) || 0)),
    }))
    .filter((item) => item.word.length > 0 && item.endSec >= item.startSec);

  if (valid.length === 0) {
    return buildCharWeightedWordTimings(narration, durationSec);
  }

  return valid.map((item, idx) => {
    const nextStart = valid[idx + 1]?.startSec;
    const minEnd = Math.max(item.endSec, item.startSec + 0.06);
    const clampedEnd = nextStart !== undefined ? Math.min(minEnd, nextStart) : Math.min(durationSec, minEnd);
    return {
      word: item.word,
      startSec: Number(item.startSec.toFixed(3)),
      endSec: Number(Math.max(item.startSec, clampedEnd).toFixed(3)),
    };
  });
};

/**
 * Synthesizes MP3 + WordBoundary events over Edge Read Aloud V2 WebSocket using edge-tts-universal DRM tokens.
 * @param {object} params
 * @param {string} params.text
 * @param {string} params.voice
 * @param {string} params.rate
 * @returns {Promise<{ audioBuffer: Buffer, wordTimings: Array<{ word: string, startSec: number, endSec: number }> }>}
 */
const synthesizeViaEdgeV2WebSocket = async ({ text, voice, rate }) => {
  const secMsGec = await IsomorphicDRM.generateSecMsGec();
  const connectionId = randomBytes(16).toString('hex');
  const wssUrl =
    `${EDGE_V2_WSS_BASE}?Ocp-Apim-Subscription-Key=${EDGE_TRUSTED_TOKEN}` +
    `&Sec-MS-GEC=${secMsGec}&Sec-MS-GEC-Version=${EDGE_GEC_VERSION}&ConnectionId=${connectionId}`;

  return new Promise((resolve, reject) => {
    const audioChunks = [];
    const wordTimings = [];
    let settled = false;

    const ws = new WebSocket(wssUrl, {
      headers: IsomorphicDRM.headersWithMuid({
        Pragma: 'no-cache',
        'Cache-Control': 'no-cache',
        Origin: 'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold',
        'Accept-Encoding': 'gzip, deflate, br, zstd',
        'Accept-Language': 'en-US,en;q=0.9',
        'User-Agent': EDGE_USER_AGENT,
      }),
      handshakeTimeout: 10000,
    });

    const timeoutHandle = setTimeout(() => {
      if (!settled) {
        settled = true;
        try { ws.terminate(); } catch (_) {}
        reject(new Error('Edge TTS V2 WebSocket timed out after 20s'));
      }
    }, 20000);

    const finishError = (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutHandle);
      try { ws.terminate(); } catch (_) {}
      reject(err instanceof Error ? err : new Error(String(err)));
    };

    const finishSuccess = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutHandle);
      if (audioChunks.length === 0) {
        reject(new Error('Edge TTS V2 WebSocket returned zero audio bytes'));
        return;
      }
      resolve({
        audioBuffer: Buffer.concat(audioChunks),
        wordTimings,
      });
    };

    ws.on('open', () => {
      const timestamp = new Date().toUTCString().replace('GMT', 'GMT+0000 (Coordinated Universal Time)');
      const configMsg =
        `X-Timestamp:${timestamp}\r\n` +
        `Content-Type:application/json; charset=utf-8\r\n` +
        `Path:speech.config\r\n\r\n` +
        `{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"true"},"outputFormat":"audio-24khz-48kbitrate-mono-mp3"}}}}\r\n`;

      const ssml =
        `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='en-US'>` +
        `<voice name='${formatSsmlVoiceName(voice)}'>` +
        `<prosody pitch='+0Hz' rate='${rate}' volume='+0%'>${escapeXml(text)}</prosody>` +
        `</voice></speak>`;

      const ssmlMsg =
        `X-RequestId:${randomBytes(16).toString('hex')}\r\n` +
        `Content-Type:application/ssml+xml\r\n` +
        `X-Timestamp:${timestamp}Z\r\n` +
        `Path:ssml\r\n\r\n${ssml}`;

      ws.send(configMsg);
      ws.send(ssmlMsg);
    });

    ws.on('message', (data, isBinary) => {
      if (isBinary) {
        if (data.length > 2) {
          const headerLen = data.readUInt16BE(0);
          const payload = data.subarray(headerLen + 2);
          if (payload.length > 0) {
            audioChunks.push(payload);
          }
        }
        return;
      }

      const rawText = data.toString('utf8');
      const headerEnd = rawText.indexOf('\r\n\r\n');
      if (headerEnd === -1) return;
      const headers = rawText.slice(0, headerEnd);
      const body = rawText.slice(headerEnd + 4);

      if (headers.includes('Path:audio.metadata')) {
        try {
          const parsed = JSON.parse(body);
          for (const meta of parsed.Metadata || []) {
            if (meta.Type === 'WordBoundary' && meta.Data) {
              const offset = Number(meta.Data.Offset) || 0;
              const duration = Number(meta.Data.Duration) || 0;
              const wordText = meta.Data.text?.Text || '';
              wordTimings.push({
                word: wordText,
                startSec: offset / 1e7,
                endSec: (offset + duration) / 1e7,
              });
            }
          }
        } catch (_) {
          // Ignore malformed metadata frames without aborting audio stream
        }
      } else if (headers.includes('Path:turn.end')) {
        try { ws.close(); } catch (_) {}
        finishSuccess();
      }
    });

    ws.on('unexpected-response', (_req, res) => {
      finishError(new Error(`Edge TTS handshake HTTP ${res.statusCode}`));
    });
    ws.on('error', finishError);
    ws.on('close', () => {
      if (!settled) {
        finishSuccess();
      }
    });
  });
};

/**
 * Fallback wrapper calling `edge-tts-universal`'s IsomorphicEdgeTTS directly with a strict timeout.
 * @param {object} params
 * @param {string} params.text
 * @param {string} params.voice
 * @param {string} params.rate
 * @returns {Promise<{ audioBuffer: Buffer, wordTimings: Array<{ word: string, startSec: number, endSec: number }> }>}
 */
const synthesizeViaUniversalFallback = async ({ text, voice, rate }) => {
  const tts = new IsomorphicEdgeTTS(text, formatSsmlVoiceName(voice), { rate });
  const timeoutPromise = new Promise((_, reject) =>
    setTimeout(() => reject(new Error('IsomorphicEdgeTTS timed out')), 12000)
  );
  const result = await Promise.race([tts.synthesize(), timeoutPromise]);
  const audioBuffer = Buffer.from(await result.audio.arrayBuffer());
  const wordTimings = (result.subtitle || []).map((wb) => ({
    word: wb.text,
    startSec: (Number(wb.offset) || 0) / 1e7,
    endSec: ((Number(wb.offset) || 0) + (Number(wb.duration) || 0)) / 1e7,
  }));
  return { audioBuffer, wordTimings };
};

/**
 * Synthesizes TTS audio + aligned word timestamps for a single scene.
 * @param {object} params
 * @param {string} params.narration
 * @param {string} params.voiceName
 * @param {string} params.rate
 * @param {string} params.workDir
 * @param {number} params.sceneNumber
 * @returns {Promise<{ audioPath: string, audioFilename: string, durationSec: number, wordTimings: Array<{ word: string, startSec: number, endSec: number }> }>}
 */
const synthesizeSingleScene = async ({ narration, voiceName, rate, workDir, sceneNumber }) => {
  const audioFilename = `tts_${sceneNumber}.mp3`;
  const audioPath = path.join(workDir, audioFilename);

  let synthesis = null;
  let lastError = null;

  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      synthesis = await synthesizeViaEdgeV2WebSocket({ text: narration, voice: voiceName, rate });
      break;
    } catch (err) {
      lastError = err;
      logger.warn(`[AiReelsTTS] Scene ${sceneNumber} V2 attempt ${attempt} failed: ${err.message}`);
      if (attempt < 4) {
        const is429 = /429|503|timeout/i.test(err.message);
        const backoffMs = is429 ? attempt * 1800 : 800;
        await new Promise((r) => setTimeout(r, backoffMs));
      }
    }
  }

  if (!synthesis) {
    try {
      synthesis = await synthesizeViaUniversalFallback({ text: narration, voice: voiceName, rate });
    } catch (fallbackErr) {
      throw new AppError(
        `Edge TTS synthesis failed for scene ${sceneNumber}: ${lastError?.message || fallbackErr.message}`,
        502,
        'AI_REELS_TTS_ERROR'
      );
    }
  }

  fs.writeFileSync(audioPath, synthesis.audioBuffer);

  const probe = await MediaService.probeVideo(audioPath);
  const fallbackEstDur = Math.max(2.5, narration.split(/\s+/).filter(Boolean).length / 2.4);
  const durationSec = Number(Math.max(2.0, Number(probe?.duration) || fallbackEstDur).toFixed(3));
  const wordTimings = normalizeWordTimings(synthesis.wordTimings, narration, durationSec);

  return {
    audioPath,
    audioFilename,
    durationSec,
    wordTimings,
  };
};

/**
 * Generates MP3 voiceovers and word-boundary timestamps for every scene using free Edge Neural TTS.
 * @param {object} params
 * @param {Array<object>} params.scenes
 * @param {string} [params.voiceName='hi-IN-MadhurNeural']
 * @param {string} [params.voiceStyle='energetic']
 * @param {string} params.workDir
 * @param {function} [params.onLog]
 * @returns {Promise<Array<{ audioPath: string, audioFilename: string, durationSec: number, wordTimings: Array<object> }>>}
 */
export const generateAllScenesVoiceover = async ({
  scenes,
  voiceName = 'hi-IN-MadhurNeural',
  voiceStyle = 'energetic',
  workDir,
  onLog,
}) => {
  const rate = resolveEffectiveRate(voiceName, voiceStyle);
  const results = [];

  for (let idx = 0; idx < scenes.length; idx++) {
    const res = await synthesizeSingleScene({
      narration: scenes[idx].narration,
      voiceName,
      rate,
      workDir,
      sceneNumber: idx + 1,
    });
    if (onLog) {
      onLog(
        `Voiceover scene ${idx + 1}/${scenes.length}: ${res.durationSec.toFixed(1)}s · ${res.wordTimings.length} synced words (${voiceName})`
      );
    }
    results.push(res);

    // Polite pacing prevents Edge TTS WebSocket 429 burst throttling on multi-scene reels
    if (idx < scenes.length - 1) {
      await new Promise((r) => setTimeout(r, 350));
    }
  }

  return results;
};
