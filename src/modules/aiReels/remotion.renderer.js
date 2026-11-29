import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { bundle } from '@remotion/bundler';
import { ensureBrowser, renderMedia, selectComposition } from '@remotion/renderer';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../../core/utils/appError.js';
import { AI_REELS_PROGRESS, VISUAL_STYLES } from './aiReels.constants.js';

/**
 * @file remotion.renderer.js
 * @description Bundles the Remotion TechExplainer composition once in memory and renders 1080x1920 30fps MP4 videos.
 */

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REMOTION_ENTRY = path.resolve(__dirname, 'remotion', 'index.js');
const PUBLIC_AUDIO_DIR = path.resolve(__dirname, '..', '..', '..', 'public', 'audio');

/**
 * Resolves optional local HTTP URLs for ambient BGM and scene transition SFX if files exist in public/audio/.
 */
const resolveOptionalAudioAssets = () => {
  const bgmExists = fs.existsSync(path.join(PUBLIC_AUDIO_DIR, 'bgm.mp3'));
  const whooshExists = fs.existsSync(path.join(PUBLIC_AUDIO_DIR, 'whoosh.mp3'));
  const popExists = fs.existsSync(path.join(PUBLIC_AUDIO_DIR, 'pop.mp3'));
  const sfxFilename = whooshExists ? 'whoosh.mp3' : popExists ? 'pop.mp3' : null;
  return {
    bgmUrl: bgmExists ? `http://127.0.0.1:${env.PORT}/audio/bgm.mp3` : null,
    sfxUrl: sfxFilename ? `http://127.0.0.1:${env.PORT}/audio/${sfxFilename}` : null,
  };
};

let cachedBundlePath = null;
let pendingBundlePromise = null;

/**
 * Ensures Headless Chromium and returns the cached Webpack bundle path for the Remotion composition.
 * @param {function} [onLog]
 * @returns {Promise<string>}
 */
export const getOrCreateRemotionBundle = async (onLog) => {
  if (cachedBundlePath && fs.existsSync(cachedBundlePath)) {
    return cachedBundlePath;
  }

  if (!pendingBundlePromise) {
    pendingBundlePromise = (async () => {
      try {
        logger.info(`[RemotionRenderer] Preparing headless browser & bundling composition: ${REMOTION_ENTRY}`);
        if (onLog) onLog('Preparing Remotion 30fps engine & bundling visual templates...');

        await ensureBrowser();
        const serveUrl = await bundle({
          entryPoint: REMOTION_ENTRY,
          onProgress: (pct) => {
            if (pct === 100) {
              logger.info('[RemotionRenderer] Remotion bundle complete and cached in memory');
            }
          },
        });

        cachedBundlePath = serveUrl;
        return serveUrl;
      } catch (err) {
        cachedBundlePath = null;
        throw err;
      } finally {
        pendingBundlePromise = null;
      }
    })();
  }

  return pendingBundlePromise;
};

/**
 * Renders an AI Tech Explainer Reel to a 1080x1920 H.264 MP4 file via Remotion.
 * Streams real frame-rendering progress from 40% to 98%.
 * @param {object} params
 * @param {string} params.jobId
 * @param {string} params.title
 * @param {Array<object>} params.scenes
 * @param {string} [params.visualStyle='dark_tech']
 * @param {boolean} [params.captions=true]
 * @param {boolean} [params.showProgressBar=true]
 * @param {string} params.outputPath
 * @param {function} [params.onProgress]
 * @param {function} [params.onLog]
 * @returns {Promise<string>} Rendered MP4 path
 */
export const renderExplainerReel = async ({
  jobId,
  title,
  scenes,
  visualStyle = 'dark_tech',
  captions = true,
  showProgressBar = true,
  outputPath,
  onProgress,
  onLog,
}) => {
  try {
    const serveUrl = await getOrCreateRemotionBundle(onLog);
    const theme = VISUAL_STYLES[visualStyle] || VISUAL_STYLES.dark_tech;

    const remotionScenes = scenes.map((scene) => ({
      index: scene.index,
      narration: scene.narration,
      durationSec: scene.durationSec,
      audioUrl:
        scene.audioUrl ||
        `http://127.0.0.1:${env.PORT}/videos/aireel_${jobId}/${scene.audioFilename}`,
      wordTimings: scene.wordTimings || [],
      motionPlan: scene.motionPlan,
    }));

    const { bgmUrl, sfxUrl } = resolveOptionalAudioAssets();

    const inputProps = {
      title: title || 'Tech Explainer Reel',
      theme,
      captions: Boolean(captions),
      showProgressBar: Boolean(showProgressBar),
      bgmUrl,
      sfxUrl,
      scenes: remotionScenes,
    };

    const composition = await selectComposition({
      serveUrl,
      id: 'TechExplainer',
      inputProps,
    });

    if (onLog) {
      onLog(`Rendering ${composition.durationInFrames} frames (1080×1920 @ 30fps) via Remotion...`);
    }

    let lastReportedPct = AI_REELS_PROGRESS.RENDER_START;
    let lastMilestoneLogged = 0;

    await renderMedia({
      composition,
      serveUrl,
      codec: 'h264',
      outputLocation: outputPath,
      inputProps,
      onProgress: ({ progress }) => {
        const mapped =
          AI_REELS_PROGRESS.RENDER_START +
          Math.round(
            Math.max(0, Math.min(1, progress)) *
              (AI_REELS_PROGRESS.RENDER_END - AI_REELS_PROGRESS.RENDER_START)
          );

        if (mapped > lastReportedPct) {
          lastReportedPct = mapped;
          if (onProgress) onProgress(mapped);
        }

        const pct100 = Math.round(progress * 100);
        if (onLog && pct100 >= lastMilestoneLogged + 25 && pct100 < 100) {
          lastMilestoneLogged = pct100;
          onLog(`Remotion encoding video... ${pct100}%`);
        }
      },
    });

    return outputPath;
  } catch (err) {
    logger.error(`[RemotionRenderer] Render failed for job ${jobId}: ${err.message}`);
    throw new AppError(
      `Remotion rendering failed: ${err.message}`,
      500,
      'REMOTION_RENDER_ERROR'
    );
  }
};
