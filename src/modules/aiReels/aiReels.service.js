import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../../core/utils/appError.js';
import { parseLlmJson } from '../../core/utils/jsonParser.js';
import { executeWithModelFallback } from '../clips/clips.utils.js';
import { runConcurrentPool } from '../jobs/jobs.utils.js';
import { cleanupFiles } from '../render/render.utils.js';
import {
  AI_REELS_CONCURRENCY,
  AI_REELS_MODES,
  AI_REELS_PROGRESS,
} from './aiReels.constants.js';
import {
  buildScriptWriterPrompt,
  buildStoryboardPrompt,
} from './aiReels.prompts.js';
import {
  createAiReelsClients,
  generateSceneVoiceover,
  generateSceneImage,
  generateSceneVideo,
  createSceneCaptionOverlays,
  createHookTitlePng,
  renderImageSceneClip,
  renderVideoSceneClip,
  concatSceneClips,
  parseStructuredShotScript,
} from './aiReels.utils.js';
import {
  normalizeSketchPlan,
  renderSketchSceneClip,
} from './aiReels.sketch.js';

/**
 * In-memory job store for AI Script-to-Reels generation tasks.
 */
const aiReelsJobs = new Map();

export class AiReelsService {
  /**
   * Step 1 Helper: Writes a duration-calibrated Reels script from a short topic using Gemini.
   */
  static async generateScript({ topic, durationSeconds = 45, language = 'hinglish', tone = 'energetic' }, customApiKey) {
    const { ai } = createAiReelsClients(customApiKey);
    const prompt = buildScriptWriterPrompt({ topic, durationSeconds, language, tone });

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
   * Step 2 Helper: Breaks a script into an editable scene-by-scene storyboard using Gemini.
   */
  static async createStoryboard({ script, durationSeconds = 45, visualStyle = 'cinematic' }, customApiKey) {
    const { ai } = createAiReelsClients(customApiKey);
    const prompt = buildStoryboardPrompt({ script, durationSeconds, visualStyle });

    const raw = await executeWithModelFallback(
      ai,
      [{ role: 'user', parts: [{ text: prompt }] }],
      'AiReelsStoryboard'
    );

    const parsed = parseLlmJson(raw, null);
    let rawScenes = Array.isArray(parsed) ? parsed : parsed?.scenes;
    let parsedTitle = !Array.isArray(parsed) ? parsed?.title : '';
    let parsedHook = !Array.isArray(parsed) ? parsed?.hookText : '';

    if (!Array.isArray(rawScenes) || rawScenes.length === 0) {
      const shotFallback = parseStructuredShotScript(script, durationSeconds);
      if (shotFallback) {
        logger.warn('[AiReelsService] Using deterministic structured Shot/Scene fallback parser');
        rawScenes = shotFallback.scenes;
        parsedTitle = parsedTitle || shotFallback.title;
        parsedHook = parsedHook || shotFallback.hookText;
      } else {
        throw new AppError('Gemini could not structure the script into storyboard scenes. Please refine your script.', 502, 'STORYBOARD_PARSE_ERROR');
      }
    }

    const scenes = rawScenes.map((scene, idx) => ({
      index: idx + 1,
      narration: String(scene.narration || '').trim(),
      visualPrompt: String(scene.visualPrompt || '').trim(),
      motion: ['zoom_in', 'zoom_out', 'pan_up', 'pan_down'].includes(scene.motion) ? scene.motion : 'zoom_in',
      targetSeconds: Math.min(15, Math.max(3, Math.round(Number(scene.targetSeconds) || durationSeconds / rawScenes.length))),
      sketchPlan: normalizeSketchPlan(scene, idx),
    })).filter((s) => s.narration && s.visualPrompt);

    if (scenes.length === 0) {
      throw new AppError('Generated storyboard contained no valid scenes', 502, 'STORYBOARD_EMPTY');
    }

    return {
      title: String(parsedTitle || 'AI Generated Reel').trim(),
      hookText: String(parsedHook || parsedTitle || '').trim(),
      scenes,
    };
  }

  /**
   * Submits an asynchronous AI Reel generation job and returns immediately for polling.
   */
  static async submitReelJob(payload, customApiKey) {
    const jobId = uuidv4();
    const jobDir = path.join(env.OUTPUT_DIR, `aireel_${jobId}`);
    fs.mkdirSync(jobDir, { recursive: true });

    const job = {
      id: jobId,
      status: 'pending',
      progress: AI_REELS_PROGRESS.INITIAL,
      title: payload.title || 'AI Generated Reel',
      mode: payload.mode || AI_REELS_MODES.STORYBOARD,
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

  static getJobById(jobId) {
    const job = aiReelsJobs.get(jobId);
    if (!job) {
      throw new AppError(`AI Reel job '${jobId}' not found`, 404, 'JOB_NOT_FOUND');
    }
    return job;
  }

  static updateJob(jobId, partial) {
    const existing = aiReelsJobs.get(jobId);
    if (!existing) return null;
    const updated = { ...existing, ...partial, updatedAt: new Date().toISOString() };
    aiReelsJobs.set(jobId, updated);
    return updated;
  }

  static addLog(jobId, message) {
    const existing = aiReelsJobs.get(jobId);
    if (!existing) return;
    existing.logs.push(`[${new Date().toLocaleTimeString()}] ${message}`);
    existing.updatedAt = new Date().toISOString();
  }

  /**
   * Executes full Script -> Storyboard -> TTS -> Visuals -> FFmpeg Reel assembly pipeline.
   */
  static async executeReelPipeline(jobId, payload, jobDir, customApiKey) {
    const {
      script,
      scenes: providedScenes,
      title: providedTitle,
      hookText: providedHook,
      durationSeconds = 45,
      mode = AI_REELS_MODES.SKETCH,
      visualStyle = 'whiteboard',
      voiceName = 'Puck',
      voiceStyle = 'energetic',
      captions = true,
      showHookTitle = true,
    } = payload;

    const { ai, aiBeta } = createAiReelsClients(customApiKey);
    const tempFilesToClean = [];

    this.updateJob(jobId, { status: 'processing', progress: 5 });

    // 1. Plan Storyboard (if user didn't pass pre-edited scenes)
    let scenes = providedScenes;
    let reelTitle = providedTitle || 'AI Generated Reel';
    let hookText = providedHook || '';

    if (!Array.isArray(scenes) || scenes.length === 0) {
      this.addLog(jobId, 'Planning scenes & visual prompts with Gemini 4...');
      const planned = await this.createStoryboard({ script, durationSeconds, visualStyle }, customApiKey);
      scenes = planned.scenes;
      reelTitle = providedTitle || planned.title;
      hookText = providedHook || planned.hookText;
    }

    this.updateJob(jobId, {
      title: reelTitle,
      scenes,
      progress: AI_REELS_PROGRESS.STORYBOARD_DONE,
    });
    this.addLog(jobId, `Storyboard ready: ${scenes.length} scene(s) (${mode} mode)`);

    // 2. Generate Voiceover per scene in parallel + measure exact audio durations
    this.addLog(jobId, `Synthesizing AI voiceover (${voiceName} · ${voiceStyle})...`);
    const sceneVoiceovers = await runConcurrentPool(scenes, AI_REELS_CONCURRENCY, async (scene, idx) => {
      const audioPath = path.join(jobDir, `tts_${idx + 1}.wav`);
      const res = await generateSceneVoiceover(aiBeta, {
        text: scene.narration,
        voiceName,
        voiceStyle,
        outputPath: audioPath,
      });
      tempFilesToClean.push(audioPath);
      this.addLog(jobId, `Voiceover scene ${idx + 1}/${scenes.length}: ${res.durationSec.toFixed(1)}s`);
      return res;
    });

    this.updateJob(jobId, { progress: AI_REELS_PROGRESS.VOICEOVER_DONE });

    // 3. Generate Visuals per scene (Sketch Animated, Image Motion, or Omni Video depending on mode)
    const hookPngPath = mode !== AI_REELS_MODES.SKETCH && showHookTitle && hookText
      ? await createHookTitlePng({ hookText, workDir: jobDir })
      : null;
    if (hookPngPath) tempFilesToClean.push(hookPngPath);

    let completedVisuals = 0;
    const sceneRenderedClips = await runConcurrentPool(scenes, AI_REELS_CONCURRENCY, async (scene, idx) => {
      const voiceData = sceneVoiceovers[idx];
      const sceneDuration = voiceData.durationSec;
      const useOmniVideo =
        mode === AI_REELS_MODES.VIDEO ||
        (mode === AI_REELS_MODES.HYBRID && idx === 0);

      const captionOverlays = captions
        ? await createSceneCaptionOverlays({
            narration: scene.narration,
            durationSec: sceneDuration,
            workDir: jobDir,
            sceneIndex: idx + 1,
          })
        : [];
      captionOverlays.forEach((c) => tempFilesToClean.push(c.pngPath));

      const sceneClipPath = path.join(jobDir, `scene_clip_${idx + 1}.mp4`);
      tempFilesToClean.push(sceneClipPath);

      if (mode === AI_REELS_MODES.SKETCH) {
        this.addLog(jobId, `Drawing animated sketch diagram for scene ${idx + 1}/${scenes.length}...`);
        await renderSketchSceneClip({
          scene,
          sceneIndex: idx,
          totalScenes: scenes.length,
          audioPath: voiceData.audioPath,
          durationSec: sceneDuration,
          visualStyle,
          captionOverlays,
          hookPngPath: null,
          workDir: jobDir,
          outputPath: sceneClipPath,
        });
      } else {
        let renderedViaOmni = false;
        if (useOmniVideo) {
          this.addLog(jobId, `Generating 9:16 AI video for scene ${idx + 1}/${scenes.length} (Gemini Omni 1.2 Flash · v1beta)...`);
          const rawVideoPath = path.join(jobDir, `raw_omni_${idx + 1}.mp4`);
          try {
            await generateSceneVideo(aiBeta, {
              prompt: scene.visualPrompt,
              visualStyle,
              durationSec: Math.min(15, Math.max(3, Math.ceil(sceneDuration))),
              outputPath: rawVideoPath,
            });
            tempFilesToClean.push(rawVideoPath);

            await renderVideoSceneClip({
              videoPath: rawVideoPath,
              audioPath: voiceData.audioPath,
              durationSec: sceneDuration,
              captionOverlays,
              hookPngPath: idx === 0 ? hookPngPath : null,
              outputPath: sceneClipPath,
            });
            renderedViaOmni = true;
          } catch (omniErr) {
            if (mode === AI_REELS_MODES.HYBRID) {
              this.addLog(
                jobId,
                `⚠️ Omni video unavailable on this key (${omniErr.message.slice(0, 90)}) — falling back to Nano Banana 2.1 motion for scene ${idx + 1}`
              );
            } else {
              throw omniErr;
            }
          }
        }

        if (!renderedViaOmni) {
          this.addLog(jobId, `Generating 9:16 artwork for scene ${idx + 1}/${scenes.length} (Nano Banana 2.1)...`);
          const rawImagePath = path.join(jobDir, `raw_img_${idx + 1}.png`);
          await generateSceneImage(aiBeta, {
            prompt: scene.visualPrompt,
            visualStyle,
            outputPath: rawImagePath,
          });
          tempFilesToClean.push(rawImagePath);

          await renderImageSceneClip({
            imagePath: rawImagePath,
            audioPath: voiceData.audioPath,
            durationSec: sceneDuration,
            motion: scene.motion,
            captionOverlays,
            hookPngPath: idx === 0 ? hookPngPath : null,
            outputPath: sceneClipPath,
          });
        }
      }

      completedVisuals++;
      const progressStep = AI_REELS_PROGRESS.VOICEOVER_DONE +
        Math.round((completedVisuals / scenes.length) * (AI_REELS_PROGRESS.VISUALS_DONE - AI_REELS_PROGRESS.VOICEOVER_DONE));
      this.updateJob(jobId, { progress: progressStep });
      return sceneClipPath;
    });

    // 4. Stitch all rendered scene clips into final 9:16 MP4
    this.updateJob(jobId, { progress: AI_REELS_PROGRESS.RENDERING });
    this.addLog(jobId, `Stitching ${sceneRenderedClips.length} scenes into final 1080x1920 AI Reel...`);

    const finalFilename = `ai_reel_${jobId}.mp4`;
    const finalPath = path.join(jobDir, finalFilename);
    await concatSceneClips({
      scenePaths: sceneRenderedClips,
      workDir: jobDir,
      outputPath: finalPath,
    });

    cleanupFiles(tempFilesToClean);

    const totalDuration = sceneVoiceovers.reduce((sum, v) => sum + v.durationSec, 0);
    const videoUrl = `/videos/aireel_${jobId}/${finalFilename}`;

    this.addLog(jobId, `AI Reel complete! Total duration: ${totalDuration.toFixed(1)}s`);
    this.updateJob(jobId, {
      status: 'completed',
      progress: AI_REELS_PROGRESS.COMPLETE,
      result: {
        title: reelTitle,
        hookText,
        duration: Number(totalDuration.toFixed(1)),
        mode,
        visualStyle,
        voiceName,
        video_url: videoUrl,
        filename: finalFilename,
        sceneCount: scenes.length,
        scenes,
      },
    });
  }
}
