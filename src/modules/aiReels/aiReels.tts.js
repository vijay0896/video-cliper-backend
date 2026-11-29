import fs from 'fs';
import path from 'path';
import { randomBytes } from 'crypto';
import { execa } from 'execa';
import WebSocket from 'ws';
import { IsomorphicDRM, IsomorphicEdgeTTS } from 'edge-tts-universal';
import { logger } from '../../config/logger.js';
import { AppError } from '../../core/utils/appError.js';
import { MediaService } from '../media/media.service.js';
import { cleanupFiles } from '../render/render.utils.js';
import { VOICE_PRESETS, VOICE_STYLE_RATE_DELTA } from './aiReels.constants.js';

/**
 * @file aiReels.tts.js
 * @description Free Edge Neural TTS synthesizer supporting dual-track Devanagari `ttsText`,
 * FFmpeg silence trimming + EBU R128 loudnorm, and Roman caption word-timing alignment.
 */

const EDGE_V2_WSS_BASE = 'wss://api.msedgeservices.com/tts/cognitiveservices/websocket/v1';
const EDGE_TRUSTED_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
const EDGE_CHROMIUM_VERSION = '143.0.3650.75';
const EDGE_GEC_VERSION = `1-${EDGE_CHROMIUM_VERSION}`;
const EDGE_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0';

const SILENCE_AND_LOUDNORM_FILTER =
  'silenceremove=start_periods=1:start_threshold=-42dB:stop_periods=-1:stop_duration=0.18:stop_threshold=-42dB,loudnorm=I=-16:TP=-1.5:LRA=11';

const DEVANAGARI_RE = /[\u0900-\u097F]/;

/**
 * Checks whether an Edge voice ID natively synthesizes Devanagari script (hi-IN or MultilingualNeural).
 * Single-locale English voices (e.g., en-IN-PrabhatNeural) return 0 audio bytes on Devanagari input.
 * @param {string} voiceId
 * @returns {boolean}
 */
const supportsDevanagariScript = (voiceId = '') =>
  /^hi-IN-/i.test(voiceId) || /MultilingualNeural$/i.test(voiceId);

/**
 * Normalizes punctuation/symbols that can stall TTS synthesizers without altering spoken words.
 * @param {string} text
 * @returns {string}
 */
const sanitizeTtsText = (text = '') =>
  String(text)
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[—–]/g, ', ')
    .replace(/…/g, '...')
    .replace(/₹\s*(\d+)/g, '$1 rupees ')
    .replace(/\s+/g, ' ')
    .trim();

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
 * Converts a short Edge voice ID to SSML full voice format + matching xml:lang locale.
 * @param {string} voiceId
 * @returns {{ fullVoice: string, locale: string }}
 */
const formatSsmlVoiceInfo = (voiceId = 'en-US-AndrewMultilingualNeural') => {
  if (voiceId.startsWith('Microsoft Server Speech')) {
    const locMatch = /\(([a-z]{2,}-[A-Z]{2,}),/.exec(voiceId);
    return { fullVoice: voiceId, locale: locMatch ? locMatch[1] : 'en-US' };
  }
  const match = /^([a-z]{2,})-([A-Z]{2,})-(.+Neural)$/.exec(voiceId.trim());
  if (!match) {
    return {
      fullVoice: 'Microsoft Server Speech Text to Speech Voice (en-US, AndrewMultilingualNeural)',
      locale: 'en-US',
    };
  }
  const [, lang, region, name] = match;
  return {
    fullVoice: `Microsoft Server Speech Text to Speech Voice (${lang}-${region}, ${name})`,
    locale: `${lang}-${region}`,
  };
};

const formatSsmlVoiceName = (voiceId) => formatSsmlVoiceInfo(voiceId).fullVoice;

/**
 * Computes prosody `{ rate, pitch }` from preset metadata + delivery style.
 * Guarantees snappy `+16%..+20%` Reels pacing when `voiceStyle === 'energetic'`.
 * @param {string} voiceName
 * @param {string} voiceStyle
 * @returns {{ rate: string, pitch: string }}
 */
export const resolveEffectiveProsody = (
  voiceName = 'en-US-AndrewMultilingualNeural',
  voiceStyle = 'energetic'
) => {
  const preset = VOICE_PRESETS.find((v) => v.id === voiceName) || VOICE_PRESETS[0];
  const basePct = parseInt(preset?.rate || '+14%', 10) || 14;
  const deltaPct = VOICE_STYLE_RATE_DELTA[voiceStyle] ?? 4;

  let combined = basePct + deltaPct;
  if (voiceStyle === 'energetic') {
    combined = Math.max(16, Math.min(20, combined));
  } else {
    combined = Math.max(-10, Math.min(18, combined));
  }

  return {
    rate: `${combined >= 0 ? '+' : ''}${combined}%`,
    pitch: preset?.pitch || '+1Hz',
  };
};

/**
 * Backward-compatible rate resolver export.
 */
export const resolveEffectiveRate = (voiceName, voiceStyle) =>
  resolveEffectiveProsody(voiceName, voiceStyle).rate;

/**
 * Estimates spoken weight for Roman Hinglish / English words (giving higher weight to acronyms, numbers & pauses).
 * @param {string} word
 * @returns {number}
 */
const estimateSpokenWordWeight = (word = '') => {
  const stripped = word.replace(/[^\p{L}\p{N}]/gu, '');
  const isAcronym = /^[A-Z]{2,6}$/.test(stripped);
  const hasDigits = /\d/.test(stripped);

  let base = Math.max(2.5, stripped.length);
  if (isAcronym) base = Math.max(base * 2.3, 7.5);
  if (hasDigits) base = Math.max(base * 1.9, 6.5);
  const pauseBonus = /[,.!?।]$/.test(word) ? 2.8 : 0;
  return base + pauseBonus;
};

/**
 * Aligns Roman `narration` words to post-trim audio duration, guided by Edge TTS WordBoundary timestamps.
 * Ensures captions stay strictly locked after leading/trailing silence removal even when `ttsText` is Devanagari.
 * @param {Array<{ word: string, startSec: number, endSec: number }>} boundaries
 * @param {string} narration
 * @param {number} trimmedDurationSec
 * @returns {Array<{ word: string, startSec: number, endSec: number }>}
 */
export const alignNarrationWordTimings = (boundaries = [], narration = '', trimmedDurationSec = 4) => {
  const narrationWords = String(narration).trim().split(/\s+/).filter(Boolean);
  if (narrationWords.length === 0) return [];

  const validBoundaries = boundaries
    .map((b) => ({
      word: String(b.word || '').trim(),
      startSec: Math.max(0, Number(b.startSec) || 0),
      endSec: Math.max(0, Number(b.endSec) || 0),
    }))
    .filter((b) => b.word.length > 0 && b.endSec >= b.startSec);

  // When spoken text words align 1:1 with narration words, map directly across trimmed duration
  if (validBoundaries.length === narrationWords.length && validBoundaries.length > 0) {
    const firstStart = validBoundaries[0].startSec;
    const rawSpan = Math.max(0.25, validBoundaries[validBoundaries.length - 1].endSec - firstStart);
    const scale = trimmedDurationSec / rawSpan;

    return narrationWords.map((word, idx) => {
      const b = validBoundaries[idx];
      const nextB = validBoundaries[idx + 1];
      const startSec = Math.max(0, (b.startSec - firstStart) * scale);
      const rawEnd = nextB ? (nextB.startSec - firstStart) * scale : trimmedDurationSec;
      const endSec = Math.min(trimmedDurationSec, Math.max(startSec + 0.08, rawEnd));
      return {
        word,
        startSec: Number(startSec.toFixed(3)),
        endSec: Number(endSec.toFixed(3)),
      };
    });
  }

  // Dual-track alignment: map cumulative spoken weights onto Edge WordBoundary speech progression curve
  const weights = narrationWords.map(estimateSpokenWordWeight);
  const totalWeight = weights.reduce((a, b) => a + b, 0) || narrationWords.length;

  const hasCurve = validBoundaries.length >= 2;
  const curveStart = hasCurve ? validBoundaries[0].startSec : 0;
  const curveSpan = hasCurve
    ? Math.max(0.25, validBoundaries[validBoundaries.length - 1].endSec - curveStart)
    : trimmedDurationSec;

  const projectFractionToSec = (frac) => {
    const clamped = Math.max(0, Math.min(1, frac));
    if (!hasCurve) return clamped * trimmedDurationSec;

    const floatIdx = clamped * (validBoundaries.length - 1);
    const lo = Math.floor(floatIdx);
    const hi = Math.min(validBoundaries.length - 1, lo + 1);
    const t = floatIdx - lo;
    const rawTime =
      validBoundaries[lo].startSec +
      t * (validBoundaries[hi].endSec - validBoundaries[lo].startSec);
    return Math.max(0, Math.min(trimmedDurationSec, ((rawTime - curveStart) / curveSpan) * trimmedDurationSec));
  };

  let accWeight = 0;
  return narrationWords.map((word, idx) => {
    const startFrac = accWeight / totalWeight;
    accWeight += weights[idx];
    const endFrac = accWeight / totalWeight;

    const startSec = idx === 0 ? 0 : projectFractionToSec(startFrac);
    const endSec = idx === narrationWords.length - 1
      ? trimmedDurationSec
      : Math.max(startSec + 0.08, projectFractionToSec(endFrac));

    return {
      word,
      startSec: Number(startSec.toFixed(3)),
      endSec: Number(Math.min(trimmedDurationSec, endSec).toFixed(3)),
    };
  });
};

/**
 * Backward-compatible helper alias.
 */
export const buildCharWeightedWordTimings = (text, durationSec) =>
  alignNarrationWordTimings([], text, durationSec);

/**
 * Synthesizes MP3 + WordBoundary events over Edge Read Aloud V2 WebSocket.
 * @param {object} params
 * @param {string} params.text
 * @param {string} params.voice
 * @param {string} params.rate
 * @param {string} params.pitch
 * @returns {Promise<{ audioBuffer: Buffer, wordTimings: Array<{ word: string, startSec: number, endSec: number }> }>}
 */
const synthesizeViaEdgeV2WebSocket = async ({ text, voice, rate, pitch }) => {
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

      const { fullVoice, locale } = formatSsmlVoiceInfo(voice);
      const ssml =
        `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='${locale}'>` +
        `<voice name='${fullVoice}'>` +
        `<prosody pitch='${pitch}' rate='${rate}' volume='+0%'>${escapeXml(text)}</prosody>` +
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
          if (payload.length > 0) audioChunks.push(payload);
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
              wordTimings.push({
                word: meta.Data.text?.Text || '',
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
      if (!settled) finishSuccess();
    });
  });
};

/**
 * Fallback wrapper calling `edge-tts-universal`'s IsomorphicEdgeTTS directly with a strict timeout.
 */
const synthesizeViaUniversalFallback = async ({ text, voice, rate, pitch }) => {
  const tts = new IsomorphicEdgeTTS(text, formatSsmlVoiceName(voice), { rate, pitch });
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
 * Trims dead leading/trailing silence and normalizes loudness via FFmpeg so scene transitions feel tight & punchy.
 * @param {string} rawPath
 * @param {string} processedPath
 * @returns {Promise<number>} Exact post-trim probed duration in seconds
 */
const polishSceneAudioWithFfmpeg = async (rawPath, processedPath) => {
  try {
    await execa('ffmpeg', [
      '-y',
      '-i', rawPath,
      '-af', SILENCE_AND_LOUDNORM_FILTER,
      '-ar', '44100',
      '-ac', '1',
      '-c:a', 'libmp3lame',
      '-b:a', '128k',
      processedPath,
    ]);
    const trimmedProbe = await MediaService.probeVideo(processedPath);
    if (Number(trimmedProbe?.duration) >= 0.5) {
      return Number(Number(trimmedProbe.duration).toFixed(3));
    }
  } catch (err) {
    logger.warn(`[AiReelsTTS] FFmpeg silence trim fallback (${err.message})`);
  }

  // Fallback: normalize loudness only without silence trim if audio was unusually short
  await execa('ffmpeg', [
    '-y',
    '-i', rawPath,
    '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11',
    '-ar', '44100',
    '-ac', '1',
    '-c:a', 'libmp3lame',
    '-b:a', '128k',
    processedPath,
  ]);
  const probe = await MediaService.probeVideo(processedPath);
  return Number(Math.max(1.0, Number(probe?.duration) || 2.5).toFixed(3));
};

const resolveSceneSpeechTarget = ({ voiceName, narration, ttsText }) => {
  const preferredText = sanitizeTtsText((ttsText && ttsText.trim()) || narration);
  const romanFallback = sanitizeTtsText(narration);

  if (supportsDevanagariScript(voiceName) || !DEVANAGARI_RE.test(preferredText)) {
    return { effectiveVoice: voiceName, spokenInput: preferredText };
  }

  // Single-locale English voices (like en-IN-PrabhatNeural) return 0 audio bytes on Devanagari script:
  // use clean Roman narration when available, otherwise fall back to Hindi Neural voice.
  if (romanFallback && !DEVANAGARI_RE.test(romanFallback)) {
    return { effectiveVoice: voiceName, spokenInput: romanFallback };
  }

  return { effectiveVoice: 'hi-IN-MadhurNeural', spokenInput: preferredText };
};

/**
 * Synthesizes TTS audio from compatible `ttsText`/`narration`, polishes via FFmpeg, re-probes duration,
 * and aligns word timings cleanly to Roman `narration`.
 * @param {object} params
 * @param {string} params.narration
 * @param {string} [params.ttsText]
 * @param {string} params.voiceName
 * @param {{ rate: string, pitch: string }} params.prosody
 * @param {string} params.voiceStyle
 * @param {string} params.workDir
 * @param {number} params.sceneNumber
 * @returns {Promise<{ audioPath: string, audioFilename: string, durationSec: number, wordTimings: Array<object> }>}
 */
const synthesizeSingleScene = async ({
  narration,
  ttsText,
  voiceName,
  prosody,
  voiceStyle,
  workDir,
  sceneNumber,
}) => {
  const { effectiveVoice, spokenInput } = resolveSceneSpeechTarget({ voiceName, narration, ttsText });
  const effectiveProsody =
    effectiveVoice === voiceName ? prosody : resolveEffectiveProsody(effectiveVoice, voiceStyle);

  const rawPath = path.join(workDir, `raw_tts_${sceneNumber}.mp3`);
  const audioFilename = `tts_${sceneNumber}.mp3`;
  const audioPath = path.join(workDir, audioFilename);

  let synthesis = null;
  let lastError = null;
  let currentVoice = effectiveVoice;
  let currentText = spokenInput;
  let currentProsody = effectiveProsody;

  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      synthesis = await synthesizeViaEdgeV2WebSocket({
        text: currentText,
        voice: currentVoice,
        rate: currentProsody.rate,
        pitch: currentProsody.pitch,
      });
      break;
    } catch (err) {
      lastError = err;
      logger.warn(`[AiReelsTTS] Scene ${sceneNumber} V2 attempt ${attempt} (${currentVoice}) failed: ${err.message}`);

      if (/zero audio bytes/i.test(err.message)) {
        const cleanRoman = sanitizeTtsText(narration);
        if (cleanRoman && cleanRoman !== currentText && supportsDevanagariScript(currentVoice) === false) {
          currentText = cleanRoman;
        } else {
          currentVoice = DEVANAGARI_RE.test(currentText)
            ? 'en-US-AndrewMultilingualNeural'
            : 'hi-IN-MadhurNeural';
          currentProsody = resolveEffectiveProsody(currentVoice, voiceStyle);
        }
      }

      if (attempt < 4) {
        const isTransient = /429|503|timeout/i.test(err.message);
        await new Promise((r) => setTimeout(r, isTransient ? attempt * 1800 : 700));
      }
    }
  }

  if (!synthesis) {
    try {
      synthesis = await synthesizeViaUniversalFallback({
        text: currentText,
        voice: currentVoice,
        rate: currentProsody.rate,
        pitch: currentProsody.pitch,
      });
    } catch (fallbackErr) {
      throw new AppError(
        `Edge TTS synthesis failed for scene ${sceneNumber}: ${lastError?.message || fallbackErr.message}`,
        502,
        'AI_REELS_TTS_ERROR'
      );
    }
  }

  fs.writeFileSync(rawPath, synthesis.audioBuffer);

  try {
    const durationSec = await polishSceneAudioWithFfmpeg(rawPath, audioPath);
    const wordTimings = alignNarrationWordTimings(synthesis.wordTimings, narration, durationSec);

    return {
      audioPath,
      audioFilename,
      durationSec,
      wordTimings,
    };
  } finally {
    cleanupFiles([rawPath]);
  }
};

/**
 * Generates polished, tight-paced MP3 voiceovers and Roman caption word-timings for all scenes.
 * @param {object} params
 * @param {Array<object>} params.scenes
 * @param {string} [params.voiceName='en-US-AndrewMultilingualNeural']
 * @param {string} [params.voiceStyle='energetic']
 * @param {string} params.workDir
 * @param {function} [params.onLog]
 * @returns {Promise<Array<{ audioPath: string, audioFilename: string, durationSec: number, wordTimings: Array<object> }>>}
 */
export const generateAllScenesVoiceover = async ({
  scenes,
  voiceName = 'en-US-AndrewMultilingualNeural',
  voiceStyle = 'energetic',
  workDir,
  onLog,
}) => {
  const prosody = resolveEffectiveProsody(voiceName, voiceStyle);
  const results = [];

  for (let idx = 0; idx < scenes.length; idx++) {
    const scene = scenes[idx];
    const res = await synthesizeSingleScene({
      narration: scene.narration,
      ttsText: scene.ttsText,
      voiceName,
      prosody,
      voiceStyle,
      workDir,
      sceneNumber: idx + 1,
    });
    if (onLog) {
      onLog(
        `Voiceover scene ${idx + 1}/${scenes.length}: ${res.durationSec.toFixed(2)}s trimmed · ${res.wordTimings.length} synced captions (${voiceName} @ ${prosody.rate})`
      );
    }
    results.push(res);

    if (idx < scenes.length - 1) {
      await new Promise((r) => setTimeout(r, 450));
    }
  }

  return results;
};
