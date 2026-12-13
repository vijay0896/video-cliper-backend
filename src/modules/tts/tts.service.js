/**
 * @file src/modules/tts/tts.service.js
 * @description Business logic for Voice Analysis, Gemini Voice Design/Replication, and Studio TTS Synthesis.
 */
import fs from 'fs';
import path from 'path';
import { execa } from 'execa';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../../core/utils/appError.js';
import { parseLlmJson } from '../../core/utils/jsonParser.js';
import { createAiReelsClients } from '../aiReels/aiReels.utils.js';
import { MediaService } from '../media/media.service.js';
import { cleanupFiles } from '../render/render.utils.js';
import {
  ASHTAVAKRA_VOICE_PRESET,
  CURATED_STUDIO_VOICES,
  DELIVERY_STYLE_PRESETS,
  INLINE_VOCAL_TAGS,
  TTS_CONSENT_PHRASES,
  TTS_MODELS,
  VOICE_MASTER_FILTER,
} from './tts.constants.js';
import { VOICE_STYLE_DIRECTIVES } from '../aiReels/aiReels.constants.js';
import { TTS_DIR, ttsRepository } from './tts.repository.js';

const PREVIEWS_DIR = path.join(TTS_DIR, 'previews');
const GENERATED_DIR = path.join(TTS_DIR, 'generated');

const ensureOutputDirs = () => {
  [TTS_DIR, PREVIEWS_DIR, GENERATED_DIR, env.TEMP_DIR].forEach((dir) => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  });
};

const extractAudioPart = (interaction) => {
  if (interaction?.output_audio?.data) {
    return interaction.output_audio;
  }
  const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
  for (let i = steps.length - 1; i >= 0; i -= 1) {
    const step = steps[i];
    if (step?.type !== 'model_output' || !Array.isArray(step.content)) continue;
    for (const part of step.content) {
      if (part?.type === 'audio' && part.data) {
        return part;
      }
    }
  }
  return null;
};

/**
 * Splits long TTS transcripts into sentence-aligned chunks <= maxChars
 * so multi-paragraph stories synthesize smoothly without truncation.
 * @param {string} text
 * @param {number} [maxChars=1500]
 * @returns {string[]}
 */
const splitTextIntoChunks = (text, maxChars = 1500) => {
  const normalized = String(text || '').replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxChars) return [normalized];

  const sentences = normalized.split(/(?<=[।.!?])\s+/);
  const chunks = [];
  let current = '';

  for (const sentence of sentences) {
    if (!sentence) continue;
    if ((current + ' ' + sentence).trim().length <= maxChars) {
      current = (current + ' ' + sentence).trim();
    } else {
      if (current) chunks.push(current);
      if (sentence.length <= maxChars) {
        current = sentence;
      } else {
        // Hard word split only for oversized single sentences
        const words = sentence.split(' ');
        let buf = '';
        for (const w of words) {
          if ((buf + ' ' + w).trim().length > maxChars) {
            if (buf) chunks.push(buf);
            buf = w;
          } else {
            buf = (buf + ' ' + w).trim();
          }
        }
        current = buf;
      }
    }
  }
  if (current) chunks.push(current);
  return chunks.length > 0 ? chunks : [normalized];
};

const savePreviewAudio = (voiceId, sampleAudio) => {
  if (!sampleAudio?.data) return null;
  ensureOutputDirs();
  const safeId = String(voiceId || 'voice').replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `${safeId}.wav`;
  const outPath = path.join(PREVIEWS_DIR, filename);
  fs.writeFileSync(outPath, Buffer.from(sampleAudio.data, 'base64'));
  return `/output/tts/previews/${filename}`;
};

const convertTo24kMonoWav = async (inputPath, outputPath, maxSeconds = 28) => {
  await execa('ffmpeg', [
    '-y',
    '-ss',
    '0',
    ...(maxSeconds ? ['-t', String(maxSeconds)] : []),
    '-i',
    inputPath,
    '-ar',
    '24000',
    '-ac',
    '1',
    '-c:a',
    'pcm_s16le',
    outputPath,
  ]);
};

export class TtsService {
  /**
   * Lists custom stored voices (from Gemini Voices API + local metadata),
   * curated studio voices, inline vocal tags, and consent phrase guidance.
   * @param {string} [customApiKey]
   * @returns {Promise<object>}
   */
  static async listVoices(customApiKey) {
    ensureOutputDirs();
    const localSaved = ttsRepository.getSavedVoices();
    const localMap = new Map(localSaved.map((v) => [v.id, v]));
    let remoteCustomVoices = [];

    try {
      const { aiBeta } = createAiReelsClients(customApiKey);
      const res = await aiBeta.voices.list({ page_size: 100 });
      const allRemote = Array.isArray(res?.voices) ? res.voices : [];
      remoteCustomVoices = allRemote
        .filter((v) => v.type === 'prompted' || v.type === 'replicated')
        .map((v) => {
          const meta = localMap.get(v.id);
          const displayName = meta?.displayName || v.display_name || v.id;
          const isTechVoice = /tech|founder|coding|developer/i.test(displayName);
          return {
            id: v.id,
            displayName,
            type: v.type,
            category: meta?.category || (isTechVoice ? 'tech' : 'storytelling'),
            recommendedAmbient:
              typeof meta?.recommendedAmbient === 'boolean' ? meta.recommendedAmbient : !isTechVoice,
            gender: meta?.gender || v.gender || 'male',
            languageCode: meta?.languageCode || v.language_code || 'hi-IN',
            description:
              meta?.description ||
              v.prompted?.input ||
              v.description ||
              'Custom Gemini TTS Voice',
            speechStyleDirective:
              meta?.speechStyleDirective ||
              (isTechVoice
                ? VOICE_STYLE_DIRECTIVES.founder_explainer
                : 'Natural expressive narration with clear enunciation and steady pacing.'),
            musicMood: meta?.musicMood || '',
            previewUrl: meta?.previewUrl || null,
            presetKey: meta?.presetKey || null,
            sourceFilename: meta?.sourceFilename || null,
            createdAt: meta?.createdAt || null,
          };
        });
    } catch (err) {
      logger.warn(`[TtsService] Could not fetch remote voices list: ${err.message}`);
      remoteCustomVoices = localSaved;
    }

    const ashtavakraVoice =
      remoteCustomVoices.find((v) => v.presetKey === ASHTAVAKRA_VOICE_PRESET.key) || null;

    return {
      customVoices: remoteCustomVoices,
      curatedVoices: CURATED_STUDIO_VOICES,
      ashtavakraPreset: {
        ...ASHTAVAKRA_VOICE_PRESET,
        readyVoiceId: ashtavakraVoice?.id || null,
        previewUrl: ashtavakraVoice?.previewUrl || null,
      },
      inlineTags: INLINE_VOCAL_TAGS,
      stylePresets: DELIVERY_STYLE_PRESETS,
      consentPhrases: TTS_CONSENT_PHRASES,
      models: [
        { id: TTS_MODELS.PRIMARY, label: 'Gemini 3.8 Flash TTS (Studio)' },
        { id: TTS_MODELS.LITE, label: 'Gemini 3.8 Flash-Lite TTS (Fast)' },
      ],
    };
  }

  /**
   * Analyzes an uploaded audio clip via Gemini 4 Hydrogen to extract vocal timbre,
   * pitch, accent, pacing, and turn-level delivery style for voice matching.
   * @param {object} params
   * @param {string} params.audioPath
   * @param {string} [params.customApiKey]
   * @returns {Promise<object>}
   */
  static async analyzeReferenceAudio({ audioPath, customApiKey }) {
    if (!audioPath || !fs.existsSync(audioPath)) {
      throw new AppError('Reference audio file is required', 400, 'AUDIO_REQUIRED');
    }

    ensureOutputDirs();
    const { aiBeta } = createAiReelsClients(customApiKey);
    const sampleWavPath = path.join(env.TEMP_DIR, `tts_ref_${uuidv4()}.wav`);

    try {
      await convertTo24kMonoWav(audioPath, sampleWavPath, 28);
      const audioB64 = fs.readFileSync(sampleWavPath).toString('base64');

      const interaction = await aiBeta.interactions.create({
        model: TTS_MODELS.ANALYZER,
        input: [
          {
            type: 'user_input',
            content: [
              { type: 'audio', mime_type: 'audio/wav', data: audioB64 },
              {
                type: 'text',
                text: [
                  'Analyze this reference voice sample strictly for recreating a matching Gemini Voice Design persona.',
                  'Return valid JSON ONLY with keys:',
                  '{',
                  '  "displayName": "short descriptive 2-4 word voice name",',
                  '  "gender": "male" | "female" | "neutral",',
                  '  "languageCode": "hi-IN" | "en-IN" | "en-US" (BCP-47 of primary language spoken),',
                  '  "voicePersonaPrompt": "rich English vocal description covering age range, vocal timbre, chest/head resonance, pitch, regional Indian/Hindi or English accent, diction, warmth, dramatic pause cadence, and storytelling persona",',
                  '  "speechStyleDirective": "turn-level speech_metadata delivery instruction capturing pace, tone, emotional arc, and pause rhythm",',
                  '  "hasBackgroundMusic": boolean,',
                  '  "musicMood": "brief description of background music/ambience if present, else empty string"',
                  '}',
                ].join('\n'),
              },
            ],
          },
        ],
        response_format: { type: 'text', mime_type: 'application/json' },
      });

      const parsed = parseLlmJson(interaction.output_text || '{}');
      return {
        displayName: String(parsed.displayName || 'Custom Matched Voice').slice(0, 80),
        gender: ['male', 'female', 'neutral'].includes(parsed.gender) ? parsed.gender : 'male',
        languageCode: String(parsed.languageCode || 'hi-IN').slice(0, 16),
        voicePersonaPrompt: String(
          parsed.voicePersonaPrompt ||
            'Warm, resonant adult narrator with clear diction and expressive storytelling pauses.'
        ).slice(0, 1500),
        speechStyleDirective: String(
          parsed.speechStyleDirective ||
            'Engaging, calm storytelling style with crisp enunciation and deliberate pauses.'
        ).slice(0, 500),
        hasBackgroundMusic: Boolean(parsed.hasBackgroundMusic),
        musicMood: String(parsed.musicMood || '').slice(0, 200),
      };
    } finally {
      await cleanupFiles([sampleWavPath]);
    }
  }

  /**
   * Creates and stores a persistent Gemini Voice Design persona (`type: "prompted"`)
   * from an analyzed reference audio clip (works even when the clip includes BGM).
   * @param {object} params
   * @returns {Promise<object>}
   */
  static async createVoiceFromReference({
    audioPath,
    originalFilename = '',
    displayName,
    gender,
    languageCode,
    voicePersonaPrompt,
    speechStyleDirective,
    customApiKey,
  }) {
    const analysis =
      voicePersonaPrompt && voicePersonaPrompt.length >= 15
        ? {
            displayName: displayName || 'Custom Matched Voice',
            gender: gender || 'male',
            languageCode: languageCode || 'hi-IN',
            voicePersonaPrompt,
            speechStyleDirective:
              speechStyleDirective ||
              'Natural expressive storytelling style with clear enunciation and steady pacing.',
            hasBackgroundMusic: false,
            musicMood: '',
          }
        : await this.analyzeReferenceAudio({ audioPath, customApiKey });

    const finalDisplayName = String(displayName || analysis.displayName).trim();
    const created = await this.createVoiceFromPrompt({
      displayName: finalDisplayName,
      gender: gender || analysis.gender,
      languageCode: languageCode || analysis.languageCode,
      prompt: voicePersonaPrompt || analysis.voicePersonaPrompt,
      speechStyleDirective: speechStyleDirective || analysis.speechStyleDirective,
      musicMood: analysis.musicMood,
      sourceFilename: originalFilename,
      customApiKey,
    });

    return {
      ...created,
      analysis,
    };
  }

  /**
   * Creates a persistent custom voice via Gemini Voice Design (`POST /v1beta/voices`, `type: "prompted"`).
   * @param {object} params
   * @returns {Promise<object>}
   */
  static async createVoiceFromPrompt({
    displayName,
    gender = 'male',
    languageCode = 'hi-IN',
    prompt,
    speechStyleDirective = '',
    musicMood = '',
    presetKey = null,
    sourceFilename = null,
    customApiKey,
  }) {
    const { aiBeta } = createAiReelsClients(customApiKey);
    const createdVoice = await aiBeta.voices.create({
      store: true,
      voice: {
        model: TTS_MODELS.PRIMARY,
        type: 'prompted',
        display_name: displayName,
        gender,
        language_code: languageCode,
        prompted: {
          input: prompt,
        },
      },
    });

    if (!createdVoice?.id) {
      throw new AppError('Gemini Voice Design did not return a voice ID', 502, 'VOICE_CREATE_FAILED');
    }

    const previewUrl = savePreviewAudio(createdVoice.id, createdVoice.sample_audio);
    const saved = ttsRepository.saveVoice({
      id: createdVoice.id,
      displayName,
      type: 'prompted',
      gender,
      languageCode,
      description: prompt,
      speechStyleDirective:
        speechStyleDirective ||
        'Natural expressive narration with clear enunciation and purposeful pauses.',
      musicMood,
      presetKey,
      sourceFilename,
      previewUrl,
    });

    return { voice: saved, previewUrl };
  }

  /**
   * Creates or returns the pre-analyzed Ashtavakra Storyteller (Hindi) Voice Design voice
   * modeled after `/Users/vijaychoudhary/Downloads/ashtavakra_audio_mix.wav`.
   * @param {string} [customApiKey]
   * @returns {Promise<object>}
   */
  static async ensureAshtavakraPresetVoice(customApiKey) {
    const existingLocal = ttsRepository.findVoice(ASHTAVAKRA_VOICE_PRESET.key);
    if (existingLocal?.id) {
      try {
        const { aiBeta } = createAiReelsClients(customApiKey);
        await aiBeta.voices.get(existingLocal.id);
        return { voice: existingLocal, previewUrl: existingLocal.previewUrl, reused: true };
      } catch {
        // Remote voice expired or belongs to another key — recreate cleanly
      }
    }

    const created = await this.createVoiceFromPrompt({
      displayName: ASHTAVAKRA_VOICE_PRESET.displayName,
      gender: ASHTAVAKRA_VOICE_PRESET.gender,
      languageCode: ASHTAVAKRA_VOICE_PRESET.languageCode,
      prompt: ASHTAVAKRA_VOICE_PRESET.voicePersonaPrompt,
      speechStyleDirective: ASHTAVAKRA_VOICE_PRESET.speechStyleDirective,
      musicMood: ASHTAVAKRA_VOICE_PRESET.musicMood,
      presetKey: ASHTAVAKRA_VOICE_PRESET.key,
      sourceFilename: 'ashtavakra_audio_mix.wav',
      customApiKey,
    });

    return { ...created, reused: false };
  }

  /**
   * Creates an exact Gemini Voice Replication profile (`type: "replicated"`)
   * from a clean 10-30s speaker sample and a matching consent statement recording.
   * @param {object} params
   * @returns {Promise<object>}
   */
  static async createReplicatedVoice({
    sourceAudioPath,
    consentAudioPath,
    displayName = 'Custom Replicated Voice',
    languageCode = 'hi-IN',
    speechStyleDirective = '',
    customApiKey,
  }) {
    if (!sourceAudioPath || !consentAudioPath) {
      throw new AppError(
        'Both reference speech audio and consent statement audio are required for exact Voice Replication.',
        400,
        'CONSENT_AUDIO_REQUIRED'
      );
    }

    ensureOutputDirs();
    const { aiBeta } = createAiReelsClients(customApiKey);
    const cleanSourceWav = path.join(env.TEMP_DIR, `rep_src_${uuidv4()}.wav`);
    const cleanConsentWav = path.join(env.TEMP_DIR, `rep_con_${uuidv4()}.wav`);

    try {
      await convertTo24kMonoWav(sourceAudioPath, cleanSourceWav, 30);
      await convertTo24kMonoWav(consentAudioPath, cleanConsentWav, 25);

      const srcProbe = await MediaService.probeVideo(cleanSourceWav).catch(() => null);
      if (srcProbe?.duration && srcProbe.duration < 8) {
        throw new AppError(
          'Reference speech audio should be at least 10 seconds of clean speech for Voice Replication.',
          400,
          'SOURCE_AUDIO_TOO_SHORT'
        );
      }

      const sourceB64 = fs.readFileSync(cleanSourceWav).toString('base64');
      const consentB64 = fs.readFileSync(cleanConsentWav).toString('base64');

      let replicatedVoice;
      try {
        replicatedVoice = await aiBeta.voices.create({
          store: true,
          voice: {
            model: TTS_MODELS.PRIMARY,
            type: 'replicated',
            display_name: displayName,
            replicated: {
              source_audio: {
                mime_type: 'audio/wav',
                data: sourceB64,
              },
              consent_audio: {
                mime_type: 'audio/wav',
                data: consentB64,
              },
            },
          },
        });
      } catch (err) {
        throw new AppError(
          `Gemini Voice Replication rejected the sample: ${err.message}. Note: Voice Replication requires a Paid Tier Gemini key, clean human speech without background music/watermarks, and matching speaker consent audio.`,
          400,
          'VOICE_REPLICATION_FAILED'
        );
      }

      if (!replicatedVoice?.id) {
        throw new AppError('Voice Replication returned no voice ID', 502, 'VOICE_REPLICATION_FAILED');
      }

      const saved = ttsRepository.saveVoice({
        id: replicatedVoice.id,
        displayName,
        type: 'replicated',
        gender: replicatedVoice.gender || 'neutral',
        languageCode,
        description: 'Exact Voice Replication profile verified with speaker consent.',
        speechStyleDirective:
          speechStyleDirective ||
          'Natural, faithful delivery matching the original speaker.',
      });

      return { voice: saved };
    } finally {
      await cleanupFiles([cleanSourceWav, cleanConsentWav]);
    }
  }

  /**
   * Deletes a custom stored Gemini voice profile.
   * @param {string} voiceId
   * @param {string} [customApiKey]
   */
  static async deleteVoice(voiceId, customApiKey) {
    if (!voiceId) {
      throw new AppError('Voice ID is required', 400, 'VOICE_ID_REQUIRED');
    }
    const { aiBeta } = createAiReelsClients(customApiKey);
    try {
      await aiBeta.voices.delete(voiceId);
    } catch (err) {
      logger.warn(`[TtsService] Remote voice delete warning (${voiceId}): ${err.message}`);
    }
    ttsRepository.removeVoice(voiceId);
    return { deletedId: voiceId };
  }

  /**
   * Synthesizes speech using Gemini 3.8 Flash TTS with multi-chunk stitching,
   * optional studio close-mic mastering, and optional cinematic ambient underscore.
   * @param {object} params
   * @returns {Promise<object>}
   */
  static async synthesizeSpeech({
    text,
    voiceId,
    speechStyle = '',
    model = TTS_MODELS.PRIMARY,
    format = 'mp3',
    addAmbientBed = false,
    studioMaster = true,
    customApiKey,
  }) {
    ensureOutputDirs();
    const { aiBeta } = createAiReelsClients(customApiKey);
    const savedVoice = ttsRepository.findVoice(voiceId);
    const curatedVoice = CURATED_STUDIO_VOICES.find((v) => v.id === voiceId);

    const effectiveStyle =
      String(speechStyle || '').trim() ||
      savedVoice?.speechStyleDirective ||
      curatedVoice?.defaultStyle ||
      'Warm, expressive storytelling delivery with crisp pronunciation and natural dramatic pauses.';

    const chunks = splitTextIntoChunks(text, 1500);
    const jobId = uuidv4();
    const tempFiles = [];
    const chunkWavPaths = [];

    try {
      for (let i = 0; i < chunks.length; i += 1) {
        const chunkText = chunks[i];
        const interaction = await aiBeta.interactions.create({
          model,
          input: [
            {
              type: 'user_input',
              content: [
                {
                  type: 'text',
                  text: chunkText,
                  annotations: [{ type: 'speech_metadata', style: effectiveStyle }],
                },
              ],
            },
          ],
          response_format: { type: 'audio' },
          generation_config: {
            speech_config: [{ voice: voiceId }],
          },
        });

        const audioPart = extractAudioPart(interaction);
        if (!audioPart?.data) {
          throw new AppError(
            `Gemini TTS (${model}) returned empty audio for chunk ${i + 1}`,
            502,
            'TTS_EMPTY_AUDIO'
          );
        }

        const rawPath = path.join(env.TEMP_DIR, `tts_raw_${jobId}_${i}.bin`);
        const wavPath = path.join(env.TEMP_DIR, `tts_chunk_${jobId}_${i}.wav`);
        tempFiles.push(rawPath, wavPath);
        fs.writeFileSync(rawPath, Buffer.from(audioPart.data, 'base64'));

        const mime = String(audioPart.mime_type || '').toLowerCase();
        if (mime.includes('l16') || mime.includes('pcm')) {
          await execa('ffmpeg', [
            '-y',
            '-f',
            's16le',
            '-ar',
            '24000',
            '-ac',
            '1',
            '-i',
            rawPath,
            '-ar',
            '44100',
            '-ac',
            '2',
            wavPath,
          ]);
        } else {
          await execa('ffmpeg', [
            '-y',
            '-i',
            rawPath,
            '-ar',
            '44100',
            '-ac',
            '2',
            '-c:a',
            'pcm_s16le',
            wavPath,
          ]);
        }
        chunkWavPaths.push(wavPath);
      }

      let combinedWavPath = chunkWavPaths[0];
      if (chunkWavPaths.length > 1) {
        const concatListPath = path.join(env.TEMP_DIR, `tts_concat_${jobId}.txt`);
        const mergedWavPath = path.join(env.TEMP_DIR, `tts_merged_${jobId}.wav`);
        tempFiles.push(concatListPath, mergedWavPath);
        fs.writeFileSync(
          concatListPath,
          chunkWavPaths.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n'),
          'utf-8'
        );
        await execa('ffmpeg', [
          '-y',
          '-f',
          'concat',
          '-safe',
          '0',
          '-i',
          concatListPath,
          '-c',
          'copy',
          mergedWavPath,
        ]);
        combinedWavPath = mergedWavPath;
      }

      const probedVoice = await MediaService.probeVideo(combinedWavPath).catch(() => null);
      const voiceDurSec = Math.max(1, Number(probedVoice?.duration) || 3);

      const ext = format === 'wav' ? 'wav' : 'mp3';
      const outFilename = `tts_${jobId}.${ext}`;
      const outPath = path.join(GENERATED_DIR, outFilename);

      const codecArgs =
        ext === 'wav'
          ? ['-c:a', 'pcm_s16le', '-ar', '44100', '-ac', '2']
          : ['-c:a', 'libmp3lame', '-b:a', '192k', '-ar', '44100', '-ac', '2'];

      if (addAmbientBed) {
        // Subtle warm mythological/cinematic low tanpura-like drone bed softly ducked under voice
        const fadeOutStart = Math.max(0.2, voiceDurSec - 0.8).toFixed(2);
        const voiceChain = studioMaster ? `[0:a]${VOICE_MASTER_FILTER}[v];` : '[0:a]anull[v];';
        const filterComplex = [
          voiceChain,
          `aevalsrc=0.14*sin(2*PI*110*t)+0.10*sin(2*PI*165*t)+0.06*sin(2*PI*220*t)+0.03*sin(2*PI*55*t):s=44100:d=${voiceDurSec.toFixed(2)},lowpass=f=420,volume=0.09,afade=t=in:d=0.6,afade=t=out:st=${fadeOutStart}:d=0.8[bg];`,
          '[v][bg]amix=inputs=2:duration=first:dropout_transition=1:normalize=0[out]',
        ].join('');

        await execa('ffmpeg', [
          '-y',
          '-i',
          combinedWavPath,
          '-filter_complex',
          filterComplex,
          '-map',
          '[out]',
          ...codecArgs,
          outPath,
        ]);
      } else {
        await execa('ffmpeg', [
          '-y',
          '-i',
          combinedWavPath,
          ...(studioMaster ? ['-af', VOICE_MASTER_FILTER] : []),
          ...codecArgs,
          outPath,
        ]);
      }

      const finalProbe = await MediaService.probeVideo(outPath).catch(() => null);
      const durationSec = Number((Number(finalProbe?.duration) || voiceDurSec).toFixed(2));
      const audioUrl = `/output/tts/generated/${outFilename}`;

      const record = ttsRepository.addHistoryItem({
        id: jobId,
        audioUrl,
        filename: outFilename,
        format: ext,
        durationSec,
        voiceId,
        voiceName: savedVoice?.displayName || curatedVoice?.displayName || voiceId,
        model,
        speechStyle: effectiveStyle,
        addAmbientBed: Boolean(addAmbientBed),
        textPreview: String(text).trim().slice(0, 140),
      });

      return record;
    } finally {
      await cleanupFiles(tempFiles);
    }
  }

  /**
   * Returns recent TTS synthesis history.
   * @returns {Array<object>}
   */
  static getHistory() {
    return ttsRepository.getHistory();
  }
}
