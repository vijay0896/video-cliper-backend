import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { execa } from 'execa';
import { bundle } from '@remotion/bundler';
import { ensureBrowser, renderMedia, selectComposition } from '@remotion/renderer';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../../core/utils/appError.js';
import {
  AI_REELS_MODES,
  AI_REELS_PROGRESS,
  DEFAULT_BRAND_HANDLE,
  DEFAULT_VISUAL_STYLE,
  DIORAMA_ENVIRONMENTS,
  VISUAL_STYLES,
} from './aiReels.constants.js';

/**
 * @file remotion.renderer.js
 * @description Bundles 2D TechExplainer and 3D IsometricExplainer compositions separately in memory, provisions default micro-SFX, and renders 1080x1920 30fps MP4 videos.
 */

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REMOTION_2D_ENTRY = path.resolve(__dirname, 'remotion', 'index.js');
const REMOTION_3D_ENTRY = path.resolve(__dirname, 'remotion', 'isometric.index.js');
const PUBLIC_AUDIO_DIR = path.resolve(__dirname, '..', '..', '..', 'public', 'audio');

const REQUIRED_3D_PACKAGES = ['three', '@react-three/fiber', '@remotion/three'];

/**
 * Verifies 3D WebGL dependencies are installed before invoking Remotion Webpack bundler.
 */
const assert3DDependenciesInstalled = () => {
  const missing = REQUIRED_3D_PACKAGES.filter((pkg) => {
    try {
      require.resolve(pkg);
      return false;
    } catch {
      return true;
    }
  });

  if (missing.length > 0) {
    throw new AppError(
      `3D Isometric mode requires missing packages (${missing.join(', ')}). Run inside OPENSHORTS-BACKEND: npm install three "@react-three/fiber@^8" @remotion/three@4.0.544`,
      503,
      'MISSING_3D_DEPENDENCIES'
    );
  }
};

let pendingSfxPromise = null;

/**
 * Ensures subtle tactile transition SFX files (`whoosh.mp3` & `pop.mp3`) exist inside `public/audio/`.
 * If missing, synthesizes clean, soft bandpassed pink-noise swoosh and sine pluck via FFmpeg.
 * @returns {Promise<{ whooshPath: string, popPath: string }>}
 */
export const ensureDefaultSfxFiles = async () => {
  const whooshPath = path.join(PUBLIC_AUDIO_DIR, 'whoosh.mp3');
  const popPath = path.join(PUBLIC_AUDIO_DIR, 'pop.mp3');

  const isHealthy = (filePath) => {
    try {
      return fs.existsSync(filePath) && fs.statSync(filePath).size > 256;
    } catch {
      return false;
    }
  };

  if (isHealthy(whooshPath) && isHealthy(popPath)) {
    return { whooshPath, popPath };
  }

  if (!pendingSfxPromise) {
    pendingSfxPromise = (async () => {
      try {
        fs.mkdirSync(PUBLIC_AUDIO_DIR, { recursive: true });

        if (!isHealthy(whooshPath)) {
          await execa('ffmpeg', [
            '-y',
            '-f',
            'lavfi',
            '-i',
            'anoisesrc=d=0.35:color=pink:amplitude=0.35',
            '-af',
            'bandpass=f=900:t=h:w=700,afade=t=in:st=0:d=0.14,afade=t=out:st=0.14:d=0.21,volume=0.55',
            '-c:a',
            'libmp3lame',
            '-b:a',
            '192k',
            '-ar',
            '44100',
            '-ac',
            '2',
            whooshPath,
          ]);
          logger.info('[RemotionRenderer] Generated default public/audio/whoosh.mp3');
        }

        if (!isHealthy(popPath)) {
          await execa('ffmpeg', [
            '-y',
            '-f',
            'lavfi',
            '-i',
            'sine=f=580:duration=0.12',
            '-af',
            'lowpass=f=1800,afade=t=in:st=0:d=0.01,afade=t=out:st=0.025:d=0.095,volume=0.45',
            '-c:a',
            'libmp3lame',
            '-b:a',
            '192k',
            '-ar',
            '44100',
            '-ac',
            '2',
            popPath,
          ]);
          logger.info('[RemotionRenderer] Generated default public/audio/pop.mp3');
        }

        return { whooshPath, popPath };
      } finally {
        pendingSfxPromise = null;
      }
    })();
  }

  return pendingSfxPromise;
};

// Warm up subtle UI transition SFX on backend boot without blocking server startup
void ensureDefaultSfxFiles().catch((err) => {
  logger.warn(`[RemotionRenderer] Failed to pre-generate default SFX: ${err.message}`);
});

/**
 * Resolves local HTTP URLs for optional BGM (`bgm.mp3`) and synthesized transition SFX (`whoosh.mp3`, `pop.mp3`).
 * @returns {Promise<{ bgmUrl: string|null, whooshUrl: string|null, popUrl: string|null }>}
 */
const resolveOptionalAudioAssets = async () => {
  try {
    await ensureDefaultSfxFiles();
  } catch (err) {
    logger.warn(`[RemotionRenderer] SFX asset preparation warning: ${err.message}`);
  }

  const bgmExists = fs.existsSync(path.join(PUBLIC_AUDIO_DIR, 'bgm.mp3'));
  const whooshExists = fs.existsSync(path.join(PUBLIC_AUDIO_DIR, 'whoosh.mp3'));
  const popExists = fs.existsSync(path.join(PUBLIC_AUDIO_DIR, 'pop.mp3'));

  return {
    bgmUrl: bgmExists ? `http://127.0.0.1:${env.PORT}/audio/bgm.mp3` : null,
    whooshUrl: whooshExists ? `http://127.0.0.1:${env.PORT}/audio/whoosh.mp3` : null,
    popUrl: popExists ? `http://127.0.0.1:${env.PORT}/audio/pop.mp3` : null,
  };
};

const bundleCache = new Map();
const pendingBundles = new Map();

/**
 * Ensures Headless Chromium and returns the cached Webpack bundle path for the requested mode entry (`tech_explainer` or `isometric_3d`).
 * Isolates 2D and 3D bundles so 2D renders never load Three.js and 3D failures never poison 2D caching.
 * @param {string} [mode=AI_REELS_MODES.TECH_EXPLAINER]
 * @param {function} [onLog]
 * @returns {Promise<string>}
 */
export const getOrCreateRemotionBundle = async (mode = AI_REELS_MODES.TECH_EXPLAINER, onLog) => {
  const is3D = mode === AI_REELS_MODES.ISOMETRIC_3D;
  if (is3D) {
    assert3DDependenciesInstalled();
  }

  const cacheKey = is3D ? AI_REELS_MODES.ISOMETRIC_3D : AI_REELS_MODES.TECH_EXPLAINER;
  const entryPoint = is3D ? REMOTION_3D_ENTRY : REMOTION_2D_ENTRY;

  const existingPath = bundleCache.get(cacheKey);
  if (existingPath && fs.existsSync(existingPath)) {
    return existingPath;
  }

  if (!pendingBundles.has(cacheKey)) {
    const bundlePromise = (async () => {
      try {
        logger.info(`[RemotionRenderer] Preparing headless browser & bundling (${cacheKey}): ${entryPoint}`);
        if (onLog) {
          onLog(`Preparing Remotion 30fps engine & bundling ${is3D ? '3D Isometric' : '2D'} templates...`);
        }

        await ensureBrowser();
        const serveUrl = await bundle({
          entryPoint,
          onProgress: (pct) => {
            if (pct === 100) {
              logger.info(`[RemotionRenderer] Remotion bundle (${cacheKey}) complete and cached in memory`);
            }
          },
        });

        bundleCache.set(cacheKey, serveUrl);
        return serveUrl;
      } catch (err) {
        bundleCache.delete(cacheKey);
        throw err;
      } finally {
        pendingBundles.delete(cacheKey);
      }
    })();

    pendingBundles.set(cacheKey, bundlePromise);
  }

  return pendingBundles.get(cacheKey);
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
  mode = AI_REELS_MODES.TECH_EXPLAINER,
  scenes,
  visualStyle = DEFAULT_VISUAL_STYLE,
  dioramaEnvironment = 'midnight_city',
  worldMap = null,
  codeChallenge = null,
  actualAudioDuration = 0,
  brandHandle = env.AI_REELS_BRAND_HANDLE || DEFAULT_BRAND_HANDLE,
  captions = true,
  showProgressBar = true,
  outputPath,
  onProgress,
  onLog,
}) => {
  const is3D = mode === AI_REELS_MODES.ISOMETRIC_3D;
  const isCodeChallenge =
    !is3D && (mode === AI_REELS_MODES.CODE_CHALLENGE || Boolean(codeChallenge));
  const cacheKey = is3D ? AI_REELS_MODES.ISOMETRIC_3D : AI_REELS_MODES.TECH_EXPLAINER;
  try {
    const serveUrl = await getOrCreateRemotionBundle(mode, onLog);
    const compositionId = is3D
      ? 'IsometricExplainer'
      : isCodeChallenge
        ? 'CodeChallenge'
        : 'TechExplainer';
    const theme = VISUAL_STYLES[visualStyle] || VISUAL_STYLES[DEFAULT_VISUAL_STYLE];
    const environment =
      DIORAMA_ENVIRONMENTS[dioramaEnvironment] || DIORAMA_ENVIRONMENTS.midnight_city;
    const safeBrandHandle =
      String(brandHandle || '').trim() || env.AI_REELS_BRAND_HANDLE || DEFAULT_BRAND_HANDLE;

    const remotionScenes = scenes.map((scene) => ({
      index: scene.index,
      narration: scene.narration,
      durationSec: scene.durationSec,
      ...(scene.narrationSegment ? { narrationSegment: scene.narrationSegment } : {}),
      audioUrl:
        scene.audioUrl ||
        `http://127.0.0.1:${env.PORT}/videos/aireel_${jobId}/${scene.audioFilename}`,
      wordTimings: scene.wordTimings || [],
      ...(scene.motionPlan ? { motionPlan: scene.motionPlan } : {}),
      ...(scene.dioramaPlan ? { dioramaPlan: scene.dioramaPlan } : {}),
    }));

    const { bgmUrl, whooshUrl, popUrl } = await resolveOptionalAudioAssets();

    const inputProps = is3D
      ? {
          title: title || '3D Isometric Diorama',
          environment,
          worldMap: worldMap || { worldEntities: [], paths: [] },
          brandHandle: safeBrandHandle,
          captions: Boolean(captions),
          showProgressBar: Boolean(showProgressBar),
          bgmUrl,
          whooshUrl,
          scenes: remotionScenes,
        }
      : isCodeChallenge
        ? {
            codeChallenge: {
              ...(codeChallenge || {}),
              revealAnswer: false,
            },
            actualAudioDuration,
            captions: Boolean(captions),
            bgmUrl,
            wordTimings: remotionScenes.flatMap((sc) => {
              const offset = Number(sc.narrationSegment?.startSec) || 0;
              return (sc.wordTimings || []).map((w) => ({
                ...w,
                startSec: Number(((Number(w.startSec) || 0) + offset).toFixed(3)),
                endSec: Number(((Number(w.endSec) || Number(w.startSec) || 0) + offset).toFixed(3)),
              }));
            }),
            scenes: remotionScenes,
          }
        : {
            title: title || 'Tech Explainer Reel',
            mode,
            theme,
            brandHandle: safeBrandHandle,
            captions: Boolean(captions),
            showProgressBar: Boolean(showProgressBar),
            bgmUrl,
            whooshUrl,
            popUrl,
            scenes: remotionScenes,
          };

    const composition = await selectComposition({
      serveUrl,
      id: compositionId,
      inputProps,
    });

    if (onLog) {
      onLog(
        `Rendering ${composition.durationInFrames} frames (1080×1920 @ 30fps · ${
          is3D ? '3D Isometric WebGL' : isCodeChallenge ? 'Code Challenge Quiz' : '2D Card Engine'
        }) via Remotion...`
      );
    }

    let lastReportedPct = AI_REELS_PROGRESS.RENDER_START;
    let lastMilestoneLogged = 0;

    await renderMedia({
      composition,
      serveUrl,
      codec: 'h264',
      outputLocation: outputPath,
      inputProps,
      ...(is3D
        ? {
            chromiumOptions: {
              gl: process.platform === 'darwin' ? 'angle' : 'swangle',
            },
          }
        : {}),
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
    bundleCache.delete(cacheKey);
    if (err instanceof AppError) throw err;
    logger.error(`[RemotionRenderer] Render failed for job ${jobId}: ${err.message}`);
    throw new AppError(
      `Remotion rendering failed: ${err.message}`,
      500,
      'REMOTION_RENDER_ERROR'
    );
  }
};
