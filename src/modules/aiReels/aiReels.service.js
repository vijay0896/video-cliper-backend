import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../../core/utils/appError.js';
import { parseLlmJson } from '../../core/utils/jsonParser.js';
import { executeWithModelFallback } from '../clips/clips.utils.js';
import { MediaService } from '../media/media.service.js';
import { cleanupFiles } from '../render/render.utils.js';
import {
  AI_REELS_MODES,
  AI_REELS_PROGRESS,
  DEFAULT_BRAND_HANDLE,
  DEFAULT_VISUAL_STYLE,
} from './aiReels.constants.js';
import {
  buildCodeChallengeStoryboardPrompt,
  buildIsometricStoryboardPrompt,
  buildScriptWriterPrompt,
  buildStoryboardPrompt,
} from './aiReels.prompts.js';
import {
  createAiReelsClients,
  isCodeChallengeRequest,
  normalizeIsometricStoryboard,
  normalizeStoryboardScenes,
} from './aiReels.utils.js';
import { generateAllScenesVoiceover } from './aiReels.tts.js';
import { renderExplainerReel } from './remotion.renderer.js';

/**
 * @file aiReels.service.js
 * @description Free-Tier MVP workflow service for generating 1080x1920 30fps Tech Explainer Reels
 * using Gemini Text, Edge Neural TTS, and Remotion.
 */

const aiReelsJobs = new Map();

export class AiReelsService {
  /**
   * Step 1 Helper: Writes a duration-calibrated Tech Explainer script from a topic using Gemini Text.
   * @param {object} params
   * @param {string} [customApiKey]
   * @returns {Promise<{ script: string, durationSeconds: number, language: string, tone: string }>}
   */
  static async generateScript(
    {
      topic,
      durationSeconds = 45,
      language = 'hinglish',
      tone = 'founder_explainer',
      mode = AI_REELS_MODES.TECH_EXPLAINER,
      animationStyle = '',
      brandHandle = env.AI_REELS_BRAND_HANDLE || DEFAULT_BRAND_HANDLE,
    },
    customApiKey
  ) {
    const { ai } = createAiReelsClients(customApiKey);
    const isChallenge = isCodeChallengeRequest({ mode, animationStyle, topic });
    const effectiveMode = isChallenge ? AI_REELS_MODES.CODE_CHALLENGE : mode;
    const effectiveDur = isChallenge ? Math.min(20, Math.max(15, durationSeconds || 18)) : durationSeconds;
    const prompt = buildScriptWriterPrompt({
      topic,
      durationSeconds: effectiveDur,
      language,
      tone,
      mode: effectiveMode,
      animationStyle: isChallenge ? AI_REELS_MODES.CODE_CHALLENGE : animationStyle,
      brandHandle,
    });

    const scriptText = await executeWithModelFallback(
      ai,
      [{ role: 'user', parts: [{ text: prompt }] }],
      'AiReelsScriptWriter'
    );

    return {
      script: scriptText.trim(),
      durationSeconds,
      language,
      tone,
    };
  }

  /**
   * Step 2 Helper: Breaks a script into an editable scene-by-scene storyboard with Remotion motionPlans.
   * @param {object} params
   * @param {string} [customApiKey]
   * @returns {Promise<{ title: string, hookText: string, scenes: Array<object> }>}
   */
  static async createStoryboard(
    {
      script,
      durationSeconds = 45,
      mode = AI_REELS_MODES.TECH_EXPLAINER,
      animationStyle = '',
      visualStyle = DEFAULT_VISUAL_STYLE,
      dioramaEnvironment = 'midnight_city',
      language = 'hinglish',
      brandHandle = env.AI_REELS_BRAND_HANDLE || DEFAULT_BRAND_HANDLE,
    },
    customApiKey
  ) {
    const { ai } = createAiReelsClients(customApiKey);
    const is3D = mode === AI_REELS_MODES.ISOMETRIC_3D;
    const isCodeChallenge =
      !is3D && isCodeChallengeRequest({ mode, animationStyle, visualStyle, script });
    const effectiveMode = isCodeChallenge ? AI_REELS_MODES.CODE_CHALLENGE : mode;
    const prompt = is3D
      ? buildIsometricStoryboardPrompt({
          script,
          durationSeconds,
          dioramaEnvironment,
          language,
        })
      : isCodeChallenge
        ? buildCodeChallengeStoryboardPrompt({
            script,
            durationSeconds: Math.min(22, Math.max(15, durationSeconds || 18)),
            language,
            brandHandle,
          })
        : buildStoryboardPrompt({ script, durationSeconds, visualStyle, language, brandHandle });

    const raw = await executeWithModelFallback(
      ai,
      [{ role: 'user', parts: [{ text: prompt }] }],
      is3D
        ? 'AiReelsIsometricStoryboard'
        : isCodeChallenge
          ? 'AiReelsCodeChallengeStoryboard'
          : 'AiReelsStoryboard'
    );

    const parsed = parseLlmJson(raw, null);
    const rawScenes = Array.isArray(parsed) ? parsed : parsed?.scenes;
    const parsedTitle = !Array.isArray(parsed) ? parsed?.title : '';
    const parsedHook = !Array.isArray(parsed) ? parsed?.hookText : '';

    if (!Array.isArray(rawScenes) || rawScenes.length === 0) {
      throw new AppError(
        'Gemini could not structure the script into storyboard scenes. Please refine your script.',
        502,
        'STORYBOARD_PARSE_ERROR'
      );
    }

    if (is3D) {
      const normalized = normalizeIsometricStoryboard({
        rawScenes,
        worldEntities: parsed?.worldEntities,
        paths: parsed?.paths,
        durationSeconds,
      });

      if (normalized.scenes.length === 0) {
        throw new AppError('Generated 3D storyboard contained no valid scenes', 502, 'STORYBOARD_EMPTY');
      }

      return {
        title: String(parsedTitle || '3D Isometric System Reel').trim(),
        hookText: String(parsedHook || parsedTitle || '').trim(),
        mode,
        dioramaEnvironment,
        worldMap: normalized.worldMap,
        scenes: normalized.scenes,
      };
    }

    const scenes = normalizeStoryboardScenes(rawScenes, durationSeconds, brandHandle);
    if (scenes.length === 0) {
      throw new AppError('Generated storyboard contained no valid scenes', 502, 'STORYBOARD_EMPTY');
    }

    return {
      title: String(parsedTitle || (isCodeChallenge ? 'Code Output Challenge' : 'Tech Explainer Reel')).trim(),
      hookText: String(parsedHook || parsedTitle || '').trim(),
      mode: effectiveMode,
      visualStyle,
      ...(isCodeChallenge
        ? {
            codeChallenge: {
              hookText: String(parsed?.codeChallenge?.hookText || parsedHook || '95% of you will fail here').trim(),
              language: String(parsed?.codeChallenge?.language || 'python').trim(),
              codeLines: Array.isArray(parsed?.codeChallenge?.codeLines) && parsed.codeChallenge.codeLines.length > 0
                ? parsed.codeChallenge.codeLines.slice(0, 8).map((l) => String(l))
                : ["a = '5'", 'b = 3', 'print(a * b)'],
              options: Array.isArray(parsed?.codeChallenge?.options) && parsed.codeChallenge.options.length > 0
                ? parsed.codeChallenge.options.slice(0, 4).map((o) => String(o))
                : ['A. 15', 'B. 555', 'C. 5555', 'D. Error'],
              ctaText: String(parsed?.codeChallenge?.ctaText || 'COMMENT A, B, C OR D').trim(),
              revealAnswer: false,
            },
          }
        : {}),
      scenes,
    };
  }

  /**
   * Submits an asynchronous AI Tech Explainer Reel job and returns immediately for polling.
   * @param {object} payload
   * @param {string} [customApiKey]
   * @returns {Promise<object>} Created job object
   */
  static async submitReelJob(payload, customApiKey) {
    const jobId = uuidv4();
    const jobDir = path.join(env.OUTPUT_DIR, `aireel_${jobId}`);
    fs.mkdirSync(jobDir, { recursive: true });

    const brandHandle =
      String(payload.brandHandle || '').trim() || env.AI_REELS_BRAND_HANDLE || DEFAULT_BRAND_HANDLE;

    const job = {
      id: jobId,
      status: 'pending',
      progress: AI_REELS_PROGRESS.INITIAL,
      title: payload.title || 'Tech Explainer Reel',
      mode: payload.mode || AI_REELS_MODES.TECH_EXPLAINER,
      visualStyle: payload.visualStyle || DEFAULT_VISUAL_STYLE,
      brandHandle,
      logs: ['AI Reel job queued for generation'],
      scenes: payload.scenes || [],
      result: null,
      error: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    aiReelsJobs.set(jobId, job);

    this.executeReelPipeline(jobId, payload, jobDir, customApiKey).catch((err) => {
      logger.error(`[AiReelsService] Job ${jobId} failed: ${err.message}`);
      this.updateJob(jobId, { status: 'failed', error: err.message });
      this.addLog(jobId, `Error: ${err.message}`);
    });

    return job;
  }

  /**
   * Retrieves an existing AI Reel job by ID.
   * @param {string} jobId
   * @returns {object}
   */
  static getJobById(jobId) {
    const job = aiReelsJobs.get(jobId);
    if (!job) {
      throw new AppError(`AI Reel job '${jobId}' not found`, 404, 'JOB_NOT_FOUND');
    }
    return job;
  }

  /**
   * Updates fields on a stored job record.
   * @param {string} jobId
   * @param {object} partial
   * @returns {object|null}
   */
  static updateJob(jobId, partial) {
    const existing = aiReelsJobs.get(jobId);
    if (!existing) return null;
    const updated = { ...existing, ...partial, updatedAt: new Date().toISOString() };
    aiReelsJobs.set(jobId, updated);
    return updated;
  }

  /**
   * Appends a timestamped status message to a job's execution log.
   * @param {string} jobId
   * @param {string} message
   */
  static addLog(jobId, message) {
    const existing = aiReelsJobs.get(jobId);
    if (!existing) return;
    existing.logs.push(`[${new Date().toLocaleTimeString()}] ${message}`);
    existing.updatedAt = new Date().toISOString();
  }

  /**
   * Executes lean Free-Tier pipeline:
   * 1. Plan Storyboard JSON via Gemini Text (15%)
   * 2. Synthesize Edge Neural TTS MP3s + wordTimings (40%)
   * 3. Render 1080x1920 30fps MP4 via Remotion (40% -> 98%)
   * 4. Clean temp TTS files and mark completed (100%)
   * @param {string} jobId
   * @param {object} payload
   * @param {string} jobDir
   * @param {string} [customApiKey]
   */
  static async executeReelPipeline(jobId, payload, jobDir, customApiKey) {
    const {
      script,
      scenes: providedScenes,
      worldMap: providedWorldMap,
      codeChallenge: providedCodeChallenge,
      title: providedTitle,
      hookText: providedHook,
      durationSeconds = 45,
      language = 'hinglish',
      mode = AI_REELS_MODES.TECH_EXPLAINER,
      animationStyle = '',
      visualStyle = DEFAULT_VISUAL_STYLE,
      dioramaEnvironment = 'midnight_city',
      voiceName = 'Charon',
      voiceStyle = 'founder_explainer',
      brandHandle: rawBrandHandle,
      captions = true,
      showProgressBar = true,
    } = payload;
    const brandHandle =
      String(rawBrandHandle || '').trim() || env.AI_REELS_BRAND_HANDLE || DEFAULT_BRAND_HANDLE;

    const tempFilesToClean = [];
    const is3D = mode === AI_REELS_MODES.ISOMETRIC_3D;
    const isChallenge =
      !is3D &&
      isCodeChallengeRequest({
        mode,
        animationStyle,
        visualStyle,
        script: script || (Array.isArray(providedScenes) ? providedScenes.map((s) => s.narration).join(' ') : ''),
        codeChallenge: providedCodeChallenge,
      });
    const effectiveMode = isChallenge ? AI_REELS_MODES.CODE_CHALLENGE : mode;

    try {
      this.updateJob(jobId, { status: 'processing', progress: 5 });

      // 1. Plan Storyboard JSON via Gemini Text (if user did not supply pre-edited scenes)
      let scenes = [];
      let worldMap = providedWorldMap || null;
      let codeChallenge = providedCodeChallenge ? { ...providedCodeChallenge, revealAnswer: false } : null;
      let reelTitle = providedTitle || (is3D ? '3D Isometric Explainer Reel' : isChallenge ? 'Code Output Challenge' : 'Tech Explainer Reel');
      let hookText = providedHook || '';

      if (Array.isArray(providedScenes) && providedScenes.length > 0 && (!isChallenge || Boolean(codeChallenge))) {
        if (is3D) {
          const normalized3D = normalizeIsometricStoryboard({
            rawScenes: providedScenes,
            worldEntities: providedWorldMap?.worldEntities,
            paths: providedWorldMap?.paths,
            durationSeconds,
          });
          scenes = normalized3D.scenes;
          worldMap = normalized3D.worldMap;
        } else {
          scenes = normalizeStoryboardScenes(providedScenes, durationSeconds, brandHandle);
        }
      } else {
        const challengeScript =
          script ||
          (Array.isArray(providedScenes) ? providedScenes.map((s) => s.narration).join(' ') : '');
        this.addLog(
          jobId,
          is3D
            ? 'Planning 3D Isometric World Map & camera diorama with Gemini...'
            : isChallenge
              ? 'Planning single-screen Code Challenge Quiz with Gemini...'
              : 'Planning scenes & animated diagrams with Gemini...'
        );
        const planned = await this.createStoryboard(
          {
            script: challengeScript,
            durationSeconds,
            mode: effectiveMode,
            animationStyle,
            visualStyle,
            dioramaEnvironment,
            language,
            brandHandle,
          },
          customApiKey
        );
        scenes = planned.scenes;
        worldMap = planned.worldMap || null;
        codeChallenge = codeChallenge || planned.codeChallenge || null;
        reelTitle = providedTitle || planned.title;
        hookText = providedHook || planned.hookText;
      }

      this.updateJob(jobId, {
        title: reelTitle,
        scenes,
        ...(worldMap ? { worldMap } : {}),
        progress: AI_REELS_PROGRESS.STORYBOARD_DONE,
      });
      this.addLog(
        jobId,
        is3D
          ? `3D Diorama ready: ${scenes.length} scenes · ${worldMap?.worldEntities?.length || 0} props (${dioramaEnvironment})`
          : `Storyboard ready: ${scenes.length} animated scenes (${visualStyle})`
      );

      // 2. Synthesize Hybrid Voiceover (Gemini Studio Batch Primary -> Edge Neural TTS Fallback)
      let aiBeta = null;
      try {
        ({ aiBeta } = createAiReelsClients(customApiKey));
      } catch {
        aiBeta = null;
      }

      const effectiveVoiceName =
        isChallenge || animationStyle === 'code_challenge' ? 'Charon' : voiceName;
      const effectiveVoiceStyle =
        isChallenge || animationStyle === 'code_challenge' ? 'founder_explainer' : voiceStyle;

      this.addLog(jobId, `Synthesizing voiceover (${effectiveVoiceName} · ${effectiveVoiceStyle})...`);
      const voiceovers = await generateAllScenesVoiceover(aiBeta, {
        scenes,
        voiceName: effectiveVoiceName,
        voiceStyle: effectiveVoiceStyle,
        workDir: jobDir,
        onLog: (msg) => this.addLog(jobId, msg),
      });
      voiceovers.forEach((v) => tempFilesToClean.push(v.audioPath));

      // Align every scene and wordTimings strictly against measured MP3 audio duration (zero dead-silence tail buffer)
      let cumulativeSec = 0;
      const hydratedScenes = [];
      for (let idx = 0; idx < scenes.length; idx += 1) {
        const scene = scenes[idx];
        const vo = voiceovers[idx];
        const probed = await MediaService.probeVideo(vo.audioPath).catch(() => null);
        const measuredDur =
          Number(probed?.duration) > 0
            ? Number(Number(probed.duration).toFixed(3))
            : Number(vo.durationSec) || 5;
        const reportedDur = Number(vo.durationSec) || measuredDur;
        const rawTimings = Array.isArray(vo.wordTimings) ? vo.wordTimings : [];
        const scale = reportedDur > 0 && Math.abs(measuredDur - reportedDur) > 0.02
          ? measuredDur / reportedDur
          : 1;
        const alignedWordTimings = rawTimings.map((w) => ({
          ...w,
          startSec: Number(Math.min(measuredDur, (Number(w.startSec) || 0) * scale).toFixed(3)),
          endSec: Number(Math.min(measuredDur, (Number(w.endSec) || Number(w.startSec) || 0) * scale).toFixed(3)),
        }));

        const narrationSegment = {
          startSec: Number(cumulativeSec.toFixed(3)),
          endSec: Number((cumulativeSec + measuredDur).toFixed(3)),
          text: scene.narration,
        };
        cumulativeSec += measuredDur;
        hydratedScenes.push({
          ...scene,
          audioFilename: vo.audioFilename,
          durationSec: measuredDur,
          wordTimings: alignedWordTimings,
          narrationSegment,
        });
      }
      const actualAudioDuration = Number(cumulativeSec.toFixed(3));

      this.updateJob(jobId, {
        scenes: hydratedScenes,
        progress: AI_REELS_PROGRESS.VOICEOVER_DONE,
      });

      // 3. Render final 1080x1920 30fps MP4 via Remotion
      const finalFilename = `ai_reel_${jobId}.mp4`;
      const finalPath = path.join(jobDir, finalFilename);

      await renderExplainerReel({
        jobId,
        title: reelTitle,
        mode: effectiveMode,
        scenes: hydratedScenes,
        visualStyle,
        dioramaEnvironment,
        worldMap,
        codeChallenge,
        actualAudioDuration,
        brandHandle,
        captions,
        showProgressBar,
        outputPath: finalPath,
        onProgress: (pct) => this.updateJob(jobId, { progress: pct }),
        onLog: (msg) => this.addLog(jobId, msg),
      });

      const totalDuration = hydratedScenes.reduce((sum, s) => sum + s.durationSec, 0);
      const videoUrl = `/videos/aireel_${jobId}/${finalFilename}`;

      this.addLog(jobId, `AI Reel complete! Duration: ${totalDuration.toFixed(1)}s`);
      this.updateJob(jobId, {
        status: 'completed',
        progress: AI_REELS_PROGRESS.COMPLETE,
        result: {
          title: reelTitle,
          hookText,
          duration: Number(totalDuration.toFixed(1)),
          mode,
          visualStyle,
          dioramaEnvironment,
          worldMap,
          brandHandle,
          voiceName: effectiveVoiceName,
          voiceStyle: effectiveVoiceStyle,
          voiceEngine: voiceovers[0]?.engine || 'unknown',
          video_url: videoUrl,
          filename: finalFilename,
          sceneCount: hydratedScenes.length,
          scenes: hydratedScenes,
        },
      });
    } finally {
      cleanupFiles(tempFilesToClean);
    }
  }
}
