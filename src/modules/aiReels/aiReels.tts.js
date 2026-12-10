import fs from 'fs';
import path from 'path';
import { randomBytes } from 'crypto';
import { execa } from 'execa';
import WebSocket from 'ws';
import { IsomorphicDRM } from 'edge-tts-universal';
import { logger } from '../../config/logger.js';
import { AppError } from '../../core/utils/appError.js';
import { MediaService } from '../media/media.service.js';
import { cleanupFiles } from '../render/render.utils.js';
import {
  AI_REELS_MODELS,
  VOICE_PRESETS,
  VOICE_STYLE_DIRECTIVES,
  VOICE_STYLE_RATE_DELTA,
} from './aiReels.constants.js';

const EDGE_V2_WSS_BASE =
  'wss://api.msedgeservices.com/tts/cognitiveservices/websocket/v1';
const EDGE_TRUSTED_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
const EDGE_GEC_VERSION = '1-143.0.3650.75';

const CLOSE_MIC_MASTER_FILTER =
  'silenceremove=start_periods=1:start_silence=0.04:start_threshold=-42dB:stop_periods=-1:stop_duration=0.16:stop_threshold=-42dB,highpass=f=80,equalizer=f=160:t=q:w=1.2:g=3,equalizer=f=3500:t=q:w=1.5:g=2.5,acompressor=threshold=-18dB:ratio=3:attack=5:release=60,loudnorm=I=-16:TP=-1.5:LRA=11,apad=pad_dur=0.45';

const FALLBACK_MASTER_FILTER =
  'highpass=f=80,equalizer=f=160:t=q:w=1.2:g=3,equalizer=f=3500:t=q:w=1.5:g=2.5,acompressor=threshold=-18dB:ratio=3:attack=5:release=60,loudnorm=I=-16:TP=-1.5:LRA=11,apad=pad_dur=0.45';

const findPreset = (voiceName) =>
  VOICE_PRESETS.find((v) => v.id === voiceName || v.edgeFallback === voiceName) ||
  VOICE_PRESETS[0];

const resolveEdgeRate = (baseRate, voiceStyle) => {
  const match = String(baseRate || '+14%').match(/^([+-]?\d+)%$/);
  const basePct = match ? Number(match[1]) : 14;
  const deltaPct = VOICE_STYLE_RATE_DELTA[voiceStyle] ?? 0;
  const finalPct = Math.max(-20, Math.min(40, basePct + deltaPct));
  return `${finalPct >= 0 ? '+' : ''}${finalPct}%`;
};

const supportsDevanagariScript = (edgeVoice) => !/^en-IN-/i.test(String(edgeVoice || ''));

const sanitizeTtsText = (rawText) =>
  String(rawText || '')
    .replace(/@?traced\.system/gi, 'traced system')
    .replace(/@([a-z0-9_]+)\.([a-z0-9_]+)/gi, '$1 $2')
    .replace(/@([a-z0-9_]+)/gi, '$1')
    .replace(/[<>&]/g, ' ')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const resolveSceneSpeechTarget = (scene, edgeVoice) => {
  const captionSource = String(scene?.narration || scene?.ttsText || '').trim();
  const preferredRaw = supportsDevanagariScript(edgeVoice)
    ? scene?.ttsText || scene?.narration || ''
    : scene?.narration || scene?.ttsText || '';
  const speechText =
    sanitizeTtsText(preferredRaw) || sanitizeTtsText(captionSource) || 'Tech architecture explanation.';
  const fallbackSpeechText = sanitizeTtsText(captionSource);
  return { captionSource, speechText, fallbackSpeechText };
};

const extractInteractionMedia = (interaction, targetType = 'audio') => {
  if (targetType === 'audio' && interaction?.output_audio) {
    const { data, uri, mime_type } = interaction.output_audio;
    if (data || uri) return { data, uri, mime_type };
  }
  const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
  for (let s = steps.length - 1; s >= 0; s -= 1) {
    const step = steps[s];
    if (step?.type !== 'model_output' || !Array.isArray(step.content)) continue;
    for (const part of step.content) {
      if (part?.type === targetType && (part.data || part.uri)) {
        return part;
      }
    }
  }
  return null;
};

const formatXmlText = (text) =>
  String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const parseBinaryWssMessage = (buffer) => {
  const marker = Buffer.from('Path:audio\r\n');
  const idx = buffer.indexOf(marker);
  if (idx === -1) return null;
  return buffer.subarray(idx + marker.length);
};

const synthesizeViaEdgeV2 = async ({ text, voice, rate, pitch }) => {
  const connectionId = randomBytes(16).toString('hex');
  const secMsGec =
    typeof IsomorphicDRM?.generateSecMsGec === 'function'
      ? await IsomorphicDRM.generateSecMsGec()
      : '';
  const params = new URLSearchParams({
    'Ocp-Apim-Subscription-Key': EDGE_TRUSTED_TOKEN,
    ConnectionId: connectionId,
    ...(secMsGec ? { 'Sec-MS-GEC': secMsGec, 'Sec-MS-GEC-Version': EDGE_GEC_VERSION } : {}),
  });

  const baseHeaders = {
    Origin: 'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold',
    'User-Agent':
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0',
  };
  const headers =
    typeof IsomorphicDRM?.headersWithMuid === 'function'
      ? IsomorphicDRM.headersWithMuid(baseHeaders)
      : baseHeaders;

  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`${EDGE_V2_WSS_BASE}?${params.toString()}`, { headers });

    const audioChunks = [];
    const boundaries = [];
    let settled = false;

    const fail = (err) => {
      if (settled) return;
      settled = true;
      try {
        ws.terminate();
      } catch {
        // Ignore terminate errors
      }
      reject(err instanceof Error ? err : new Error(String(err)));
    };

    const timer = setTimeout(() => {
      fail(new Error('Edge TTS V2 WebSocket timed out'));
    }, 25000);

    ws.on('unexpected-response', (req, response) => {
      clearTimeout(timer);
      try {
        req.destroy();
      } catch {
        // Ignore request destroy errors
      }
      fail(new Error(`Edge TTS V2 HTTP ${response?.statusCode || 'error'}`));
    });

    ws.on('error', (err) => {
      clearTimeout(timer);
      fail(err);
    });

    ws.on('open', () => {
      const requestTimestamp = new Date().toISOString();
      const speechConfig =
        `X-Timestamp:${requestTimestamp}\r\n` +
        `Content-Type:application/json; charset=utf-8\r\n` +
        `Path:speech.config\r\n\r\n` +
        JSON.stringify({
          context: {
            synthesis: {
              audio: {
                metadataoptions: {
                  sentenceBoundaryEnabled: false,
                  wordBoundaryEnabled: true,
                },
                outputFormat: 'audio-24khz-48kbitrate-mono-mp3',
              },
            },
          },
        });

      const ssml =
        `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='en-US'>` +
        `<voice name='${voice}'>` +
        `<prosody pitch='${pitch || '+0Hz'}' rate='${rate || '+0%'}'>${formatXmlText(text)}</prosody>` +
        `</voice></speak>`;

      const ssmlFrame =
        `X-RequestId:${connectionId}\r\n` +
        `Content-Type:application/ssml+xml\r\n` +
        `X-Timestamp:${requestTimestamp}\r\n` +
        `Path:ssml\r\n\r\n` +
        ssml;

      ws.send(speechConfig);
      ws.send(ssmlFrame);
    });

    ws.on('message', (data, isBinary) => {
      if (isBinary) {
        const audioSlice = parseBinaryWssMessage(Buffer.from(data));
        if (audioSlice?.length) audioChunks.push(audioSlice);
        return;
      }

      const rawText = data.toString('utf8');
      if (rawText.includes('Path:audio.metadata')) {
        const bodyIdx = rawText.indexOf('\r\n\r\n');
        if (bodyIdx !== -1) {
          try {
            const parsed = JSON.parse(rawText.slice(bodyIdx + 4));
            const items = Array.isArray(parsed?.Metadata) ? parsed.Metadata : [];
            for (const item of items) {
              if (item?.Type === 'WordBoundary' && item?.Data) {
                boundaries.push({
                  text: item.Data?.text?.Text || '',
                  offsetSec: Number(item.Data.Offset || 0) / 10_000_000,
                  durationSec: Number(item.Data.Duration || 0) / 10_000_000,
                });
              }
            }
          } catch {
            // Ignore malformed metadata chunk
          }
        }
      }

      if (rawText.includes('Path:turn.end')) {
        clearTimeout(timer);
        if (settled) return;
        settled = true;
        ws.close();
        const audioBuffer = Buffer.concat(audioChunks);
        if (!audioBuffer.length) {
          reject(new Error('Edge TTS V2 WebSocket returned zero audio bytes'));
          return;
        }
        resolve({ audioBuffer, boundaries });
      }
    });

    ws.on('close', () => {
      clearTimeout(timer);
      if (!settled) {
        settled = true;
        const audioBuffer = Buffer.concat(audioChunks);
        if (audioBuffer.length > 0) {
          resolve({ audioBuffer, boundaries });
        } else {
          reject(new Error('Edge TTS V2 WebSocket closed before audio finished'));
        }
      }
    });
  });
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const buildEdgeVoiceChain = (primaryEdgeVoice) => {
  const isFemale = /Ava|Swara|Neerja/i.test(String(primaryEdgeVoice || ''));
  const secondaryHindiVoice = isFemale ? 'hi-IN-SwaraNeural' : 'hi-IN-MadhurNeural';
  const secondaryEnglishVoice = isFemale ? 'en-IN-NeerjaNeural' : 'en-IN-PrabhatNeural';
  return [...new Set([primaryEdgeVoice, secondaryHindiVoice, secondaryEnglishVoice].filter(Boolean))];
};

const synthesizeEdgeClipWithRetry = async ({ scene, edgeVoice, rate, pitch, rawMp3Path }) => {
  const candidates = buildEdgeVoiceChain(edgeVoice);
  let lastError = null;

  for (const candidateVoice of candidates) {
    const { captionSource, speechText, fallbackSpeechText } = resolveSceneSpeechTarget(
      scene,
      candidateVoice
    );

    const attempts = [speechText];
    if (fallbackSpeechText && fallbackSpeechText !== speechText) {
      attempts.push(fallbackSpeechText);
    }

    for (let a = 0; a < attempts.length; a += 1) {
      const targetText = attempts[a];
      try {
        const result = await synthesizeViaEdgeV2({
          text: targetText,
          voice: candidateVoice,
          rate,
          pitch,
        });
        fs.writeFileSync(rawMp3Path, result.audioBuffer);
        return {
          captionSource: captionSource || targetText,
          boundaries: result.boundaries,
          usedEdgeVoice: candidateVoice,
        };
      } catch (err) {
        lastError = err;
        const msg = String(err?.message || '');
        if (/429/.test(msg)) {
          await sleep(450);
          try {
            const retryResult = await synthesizeViaEdgeV2({
              text: targetText,
              voice: candidateVoice,
              rate,
              pitch,
            });
            fs.writeFileSync(rawMp3Path, retryResult.audioBuffer);
            return {
              captionSource: captionSource || targetText,
              boundaries: retryResult.boundaries,
              usedEdgeVoice: candidateVoice,
            };
          } catch (retryErr) {
            lastError = retryErr;
            logger.warn(`[AiReelsTTS] Edge V2 throttled for ${candidateVoice}: ${retryErr.message}`);
            break;
          }
        }
        if (/zero audio bytes/i.test(msg) && a + 1 < attempts.length) {
          logger.warn(`[AiReelsTTS] Retrying Edge TTS with Roman script for ${candidateVoice}`);
          continue;
        }
        logger.warn(`[AiReelsTTS] Edge V2 failed for ${candidateVoice}: ${msg}`);
        break;
      }
    }
  }

  throw lastError || new Error('All Edge Neural TTS voices failed');
};

const parseSilenceCuts = (stderrText, scenes, totalDurationSec) => {
  const neededCuts = Math.max(0, scenes.length - 1);
  if (neededCuts === 0) return [];

  const silences = [];
  let pendingStart = null;
  for (const line of String(stderrText || '').split('\n')) {
    const startMatch = line.match(/silence_start:\s*([\d.]+)/);
    if (startMatch) {
      pendingStart = Number(startMatch[1]);
      continue;
    }
    const endMatch = line.match(/silence_end:\s*([\d.]+)\s*\|\s*silence_duration:\s*([\d.]+)/);
    if (endMatch && pendingStart !== null) {
      const endSec = Number(endMatch[1]);
      const durSec = Number(endMatch[2]);
      const midSec = (pendingStart + endSec) / 2;
      if (midSec > 0.8 && midSec < totalDurationSec - 0.8) {
        silences.push({ mid: midSec, duration: durSec });
      }
      pendingStart = null;
    }
  }

  // Compute expected cumulative cut timestamps by spoken word count (uniform across Roman & Devanagari)
  const weights = scenes.map((s) =>
    Math.max(3, String(s.narration || s.ttsText || '').trim().split(/\s+/).filter(Boolean).length)
  );
  const totalWeight = weights.reduce((acc, w) => acc + w, 0);
  const expectedCuts = [];
  let runningWeight = 0;
  for (let i = 0; i < neededCuts; i += 1) {
    runningWeight += weights[i];
    expectedCuts.push(Number(((runningWeight / totalWeight) * totalDurationSec).toFixed(3)));
  }

  // Tight drift bound (+/- 5%, max 3.8s) prevents long scenes from absorbing adjacent scenes
  const maxDriftSec = Math.max(1.2, Math.min(3.8, totalDurationSec * 0.05));
  const resolvedCuts = [];
  for (let i = 0; i < neededCuts; i += 1) {
    const expected = expectedCuts[i];
    const minBound = (i > 0 ? resolvedCuts[i - 1] : 0) + 1.0;
    const maxBound = totalDurationSec - (neededCuts - i) * 1.0;

    const candidates = silences.filter(
      (s) =>
        s.mid >= minBound &&
        s.mid <= maxBound &&
        Math.abs(s.mid - expected) <= maxDriftSec
    );

    if (candidates.length > 0) {
      candidates.sort(
        (a, b) =>
          b.duration - Math.abs(b.mid - expected) * 0.18 -
          (a.duration - Math.abs(a.mid - expected) * 0.18)
      );
      resolvedCuts.push(Number(candidates[0].mid.toFixed(3)));
    } else {
      const clampedFallback = Math.max(minBound, Math.min(maxBound, expected));
      resolvedCuts.push(Number(clampedFallback.toFixed(3)));
    }
  }

  return resolvedCuts;
};

const synthesizeGeminiBatchScenes = async (
  aiBeta,
  { scenes, geminiVoice, voiceStyle, workDir, onLog }
) => {
  if (!aiBeta) {
    throw new Error('Gemini API client not configured');
  }

  const styleDirective =
    VOICE_STYLE_DIRECTIVES[voiceStyle] || VOICE_STYLE_DIRECTIVES.founder_explainer;
  const combinedScript = scenes
    .map((s) => sanitizeTtsText(s.ttsText || s.narration || ''))
    .filter(Boolean)
    .join(' <long pause> ');

  const modelsToTry = [AI_REELS_MODELS.TTS_PRIMARY, AI_REELS_MODELS.TTS_FALLBACK];
  let lastError = null;
  let audioPart = null;
  let usedModel = AI_REELS_MODELS.TTS_PRIMARY;

  for (const model of modelsToTry) {
    try {
      const interaction = await aiBeta.interactions.create({
        api_version: 'v1beta',
        model,
        input: [
          {
            type: 'user_input',
            content: [
              {
                type: 'text',
                text: combinedScript,
                annotations: [{ type: 'speech_metadata', style: styleDirective }],
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [{ voice: geminiVoice }],
        },
      });

      const found = extractInteractionMedia(interaction, 'audio');
      if (found?.data) {
        audioPart = found;
        usedModel = model;
        break;
      }
      throw new Error(`Gemini TTS model ${model} returned empty audio payload`);
    } catch (err) {
      lastError = err;
      logger.warn(`[AiReelsTTS] Gemini batch TTS failed on ${model}: ${err.message}`);
    }
  }

  if (!audioPart?.data) {
    throw lastError || new Error('Gemini batch TTS failed');
  }

  const rawBufferPath = path.join(workDir, `tts_master_raw_${Date.now()}.bin`);
  const masterWavPath = path.join(workDir, `tts_master_${Date.now()}.wav`);
  const normalizedMasterPath = path.join(workDir, `tts_master_norm_${Date.now()}.wav`);
  const tempFiles = [rawBufferPath, masterWavPath, normalizedMasterPath];

  try {
    const rawBuffer = Buffer.from(audioPart.data, 'base64');
    if (rawBuffer.length < 256) {
      throw new Error('Gemini TTS audio buffer too small');
    }

    const mimeType = String(audioPart.mime_type || '').toLowerCase();
    fs.writeFileSync(rawBufferPath, rawBuffer);

    if (mimeType.includes('l16') || mimeType.includes('pcm')) {
      await execa('ffmpeg', [
        '-y',
        '-f',
        's16le',
        '-ar',
        '24000',
        '-ac',
        '1',
        '-i',
        rawBufferPath,
        masterWavPath,
      ]);
    } else {
      await execa('ffmpeg', ['-y', '-i', rawBufferPath, '-ar', '24000', '-ac', '1', masterWavPath]);
    }

    // Single normalized mastering pass on the full batch audio so timbre/pitch stay 100% uniform
    try {
      await execa('ffmpeg', [
        '-y',
        '-i',
        masterWavPath,
        '-af',
        FALLBACK_MASTER_FILTER.replace(',apad=pad_dur=0.45', ''),
        '-ar',
        '24000',
        '-ac',
        '1',
        normalizedMasterPath,
      ]);
    } catch {
      fs.copyFileSync(masterWavPath, normalizedMasterPath);
    }

    const masterProbe = await MediaService.probeVideo(normalizedMasterPath);
    const totalDurationSec = Math.max(
      scenes.length * 1.5,
      Number(masterProbe?.duration) || scenes.length * 4
    );

    const silenceProbe = await execa('ffmpeg', [
      '-i',
      normalizedMasterPath,
      '-af',
      'silencedetect=noise=-32dB:d=0.28',
      '-f',
      'null',
      '-',
    ]);

    const cuts = parseSilenceCuts(silenceProbe.stderr, scenes, totalDurationSec);
    const points = [0, ...cuts, totalDurationSec];
    const mp3Slices = [];

    for (let i = 0; i < scenes.length; i += 1) {
      const startSec = Math.max(0, points[i] - (i === 0 ? 0 : 0.03));
      const endSec = Math.min(totalDurationSec, points[i + 1] + (i === scenes.length - 1 ? 0 : 0.03));
      const clipDur = Math.max(0.5, endSec - startSec);
      const outMp3Path = path.join(workDir, `tts_${i + 1}.mp3`);

      const sliceArgs = [
        '-y',
        '-ss',
        startSec.toFixed(3),
        ...(i < scenes.length - 1 ? ['-t', clipDur.toFixed(3)] : []),
        '-i',
        normalizedMasterPath,
        ...(i === scenes.length - 1 ? ['-af', 'apad=pad_dur=0.35'] : []),
        '-c:a',
        'libmp3lame',
        '-b:a',
        '192k',
        '-ar',
        '44100',
        '-ac',
        '2',
        outMp3Path,
      ];

      await execa('ffmpeg', sliceArgs);
      const probe = await MediaService.probeVideo(outMp3Path);
      mp3Slices.push({
        audioPath: outMp3Path,
        audioFilename: `tts_${i + 1}.mp3`,
        durationSec: Number(Math.max(1.5, Number(probe?.duration) || clipDur).toFixed(2)),
      });
    }

    onLog?.(`Voiceover synthesized in 1 Gemini batch call (${usedModel}) with single normalized audio pass`);
    return { model: usedModel, mp3Slices };
  } finally {
    await cleanupFiles(tempFiles);
  }
};

const masterAudioClip = async ({ rawPath, outMp3Path }) => {
  try {
    await execa('ffmpeg', [
      '-y',
      '-i',
      rawPath,
      '-af',
      CLOSE_MIC_MASTER_FILTER,
      '-c:a',
      'libmp3lame',
      '-b:a',
      '192k',
      '-ar',
      '44100',
      '-ac',
      '2',
      outMp3Path,
    ]);
    const probe = await MediaService.probeVideo(outMp3Path);
    if (Number(probe?.duration) >= 0.45) {
      return Number(probe.duration);
    }
  } catch (err) {
    logger.warn(`[AiReelsTTS] Full mastering filter retry on ${path.basename(rawPath)}: ${err.message}`);
  }

  await execa('ffmpeg', [
    '-y',
    '-i',
    rawPath,
    '-af',
    FALLBACK_MASTER_FILTER,
    '-c:a',
    'libmp3lame',
    '-b:a',
    '192k',
    '-ar',
    '44100',
    '-ac',
    '2',
    outMp3Path,
  ]);
  const fallbackProbe = await MediaService.probeVideo(outMp3Path);
  return Math.max(1.8, Number(fallbackProbe?.duration) || 3);
};

const alignNarrationWordTimings = (narrationText, boundaries, durationSec, trailingPadSec = 0.45) => {
  const words = String(narrationText || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) return [];

  // Keep spoken word highlights inside the active speech span before any trailing audio pad
  const pad = Math.max(0, Math.min(durationSec * 0.35, Number(trailingPadSec) || 0));
  const activeWindowSec = Math.max(0.5, durationSec - pad - 0.04);

  if (Array.isArray(boundaries) && boundaries.length >= Math.max(2, Math.floor(words.length * 0.45))) {
    const firstOffset = boundaries[0].offsetSec;
    const lastBoundary = boundaries[boundaries.length - 1];
    const spokenSpan = Math.max(0.25, lastBoundary.offsetSec + lastBoundary.durationSec - firstOffset);
    const scale = activeWindowSec / spokenSpan;

    return words.map((word, idx) => {
      const bIdx = Math.min(
        boundaries.length - 1,
        Math.floor((idx / words.length) * boundaries.length)
      );
      const b = boundaries[bIdx];
      const nextB = boundaries[Math.min(boundaries.length - 1, bIdx + 1)];
      const relStart = (b.offsetSec - firstOffset) * scale + 0.04;
      const rawStep = nextB && nextB !== b ? (nextB.offsetSec - b.offsetSec) * scale : b.durationSec * scale;
      const startSec = Number(Math.max(0, Math.min(activeWindowSec - 0.1, relStart)).toFixed(3));
      const endSec = Number(
        Math.min(durationSec, startSec + Math.max(0.14, rawStep || 0.25)).toFixed(3)
      );
      return { word, startSec, endSec };
    });
  }

  // Proportional alignment weighted by Unicode word/digit length (+ punctuation pause weight)
  const weights = words.map((w) => {
    const cleanLen = Math.max(2, w.replace(/[^\p{L}\p{N}]/gu, '').length);
    const tailPause = /[,.;!?—]$/.test(w) ? 1.5 : 0;
    return cleanLen + tailPause;
  });
  const totalWeight = weights.reduce((acc, w) => acc + w, 0);
  let cursorSec = 0.04;

  return words.map((word, idx) => {
    const sliceDur = (weights[idx] / totalWeight) * activeWindowSec;
    const startSec = Number(cursorSec.toFixed(3));
    cursorSec = Math.min(durationSec, cursorSec + sliceDur);
    const endSec = Number(cursorSec.toFixed(3));
    return { word, startSec, endSec };
  });
};

/**
 * Generates broadcast-mastered scene voiceovers for AI Reels.
 * Primary: Single-batch Gemini Studio TTS (1 API call split across scenes via silence detection).
 * Fallback: Free Edge Neural TTS with automatic Devanagari/Roman retry protection.
 * Every clip is processed through an FFmpeg studio close-mic mastering chain before probing exact duration.
 *
 * @param {object} aiBeta - Gemini v1beta client
 * @param {object} options
 * @returns {Promise<Array<{audioPath: string, audioFilename: string, durationSec: number, wordTimings: Array, engine: string}>>}
 */
export const generateAllScenesVoiceover = async (
  aiBeta,
  { scenes = [], voiceName = 'Charon', voiceStyle = 'founder_explainer', workDir, onLog }
) => {
  if (!Array.isArray(scenes) || scenes.length === 0) {
    throw new AppError('At least one storyboard scene is required for voiceover synthesis', 400);
  }

  const preset = findPreset(voiceName || 'Charon');
  const edgeVoice = /Neural$/i.test(String(voiceName || '')) ? voiceName : preset.edgeFallback;
  const edgeRate = '+0%';
  const pitch = '+0Hz';

  const voiceovers = [];
  const rawTempFiles = [];

  try {
    let usedEngine = '';
    let batchSlices = null;

    if (!/Neural$/i.test(String(voiceName || '')) && aiBeta) {
      try {
        const batchResult = await synthesizeGeminiBatchScenes(aiBeta, {
          scenes,
          geminiVoice: preset.id,
          voiceStyle,
          workDir,
          onLog,
        });
        batchSlices = batchResult.mp3Slices;
        usedEngine = batchResult.model;
      } catch (geminiErr) {
        const shortReason = String(geminiErr?.message || 'error').slice(0, 90);
        logger.warn(`[AiReelsTTS] Gemini batch TTS unavailable (${shortReason}), falling back to Edge TTS`);
        onLog?.(
          `Gemini TTS unavailable (${shortReason}) — seamlessly switching to Edge Neural TTS fallback`
        );
      }
    }

    if (batchSlices) {
      for (let i = 0; i < scenes.length; i += 1) {
        const scene = scenes[i];
        const slice = batchSlices[i];
        const trailingPadSec = i === scenes.length - 1 ? 0.35 : 0.04;
        const wordTimings = alignNarrationWordTimings(
          scene.narration,
          null,
          slice.durationSec,
          trailingPadSec
        );
        voiceovers.push({
          audioPath: slice.audioPath,
          audioFilename: slice.audioFilename,
          durationSec: slice.durationSec,
          wordTimings,
          engine: usedEngine,
        });
      }
      onLog?.(`Single normalized audio pass applied uniformly across ${voiceovers.length} scenes`);
      return voiceovers;
    }

    let lockedEdgeVoice = edgeVoice;
    for (let i = 0; i < scenes.length; i += 1) {
      const scene = scenes[i];
      const rawMp3Path = path.join(workDir, `raw_edge_${i + 1}.mp3`);
      const audioFilename = `tts_${i + 1}.mp3`;
      const audioPath = path.join(workDir, audioFilename);
      rawTempFiles.push(rawMp3Path);

      const { captionSource, boundaries, usedEdgeVoice } = await synthesizeEdgeClipWithRetry({
        scene,
        edgeVoice: lockedEdgeVoice,
        rate: edgeRate,
        pitch,
        rawMp3Path,
      });
      lockedEdgeVoice = usedEdgeVoice;

      const rawDurationSec = await masterAudioClip({
        rawPath: rawMp3Path,
        outMp3Path: audioPath,
      });
      const durationSec = Number(Math.max(1.8, rawDurationSec).toFixed(2));
      const wordTimings = alignNarrationWordTimings(
        captionSource,
        boundaries,
        durationSec
      );

      voiceovers.push({
        audioPath,
        audioFilename,
        durationSec,
        wordTimings,
        engine: `edge-tts (${usedEdgeVoice})`,
      });

      onLog?.(
        `Voiceover scene ${i + 1}/${scenes.length}: ${durationSec}s (Edge fallback ${usedEdgeVoice} + studio master)`
      );
    }

    return voiceovers;
  } finally {
    await cleanupFiles(rawTempFiles);
  }
};
