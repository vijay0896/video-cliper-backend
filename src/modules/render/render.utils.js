import fs from 'fs';
import path from 'path';
import { execa } from 'execa';
import { logger } from '../../config/logger.js';
import { generateHookSvgMarkup } from './render.html.js';

/**
 * Rendering utilities for video encoding, filters, and overlay generation.
 */

/**
 * Resolves rsvg-convert binary location.
 * @returns {string}
 */
export const getRsvgBinary = () => {
  if (fs.existsSync('/opt/homebrew/bin/rsvg-convert')) {
    return '/opt/homebrew/bin/rsvg-convert';
  }
  return 'rsvg-convert';
};

/**
 * Rasterize SVG to transparent PNG with true alpha transparency using rsvg-convert.
 * @param {string} svgPath
 * @param {number} [width=1080]
 * @param {number} [height=1920]
 * @returns {Promise<string|null>} Path to PNG or null if rasterization failed
 */
export const rasterizeSvgToPng = async (svgPath, width = 1080, height = 1920) => {
  try {
    const pngPath = `${svgPath}.png`;
    const rsvgBin = getRsvgBinary();

    await execa(rsvgBin, ['-w', String(width), '-h', String(height), svgPath, '-o', pngPath]);
    if (fs.existsSync(pngPath)) {
      return pngPath;
    }
  } catch (e) {
    logger.warn(`[RenderUtils] Could not rasterize hook SVG via rsvg-convert: ${e.message}`);
  }
  return null;
};

/**
 * Creates SVG and transparent PNG overlay files for a given hook text.
 * @param {object} params
 * @param {string} params.hookText
 * @param {string} params.outputDir
 * @param {string} params.clipId
 * @param {number} [params.videoTop=656]
 * @returns {Promise<{ svgPath: string|null, pngPath: string|null }>}
 */
export const createHookOverlayFile = async ({
  hookText,
  outputDir,
  clipId,
  videoTop = 656,
}) => {
  if (!hookText || typeof hookText !== 'string' || !hookText.trim()) {
    return { svgPath: null, pngPath: null };
  }

  try {
    const svgPath = path.join(outputDir, `hook_${clipId}.svg`);
    const svgContent = generateHookSvgMarkup(hookText.trim(), videoTop);
    fs.writeFileSync(svgPath, svgContent, 'utf-8');

    const pngPath = await rasterizeSvgToPng(svgPath, 1080, 1920);
    return { svgPath, pngPath };
  } catch (err) {
    logger.warn(`[RenderUtils] Hook overlay generation skipped: ${err.message}`);
    return { svgPath: null, pngPath: null };
  }
};

/**
 * Returns hardware-accelerated video encoder arguments depending on OS platform.
 * @returns {string[]}
 */
export const getVideoEncoderArgs = () => {
  if (process.platform === 'darwin') {
    return ['-c:v', 'h264_videotoolbox', '-b:v', '4500k'];
  }
  return ['-c:v', 'libx264', '-preset', 'fast', '-crf', '22'];
};

/**
 * Detects any baked-in letterbox black bars in a video (e.g. 2.39:1 movie aspect ratio encoded in 16:9).
 * Runs ultra-fast 0.5s check (takes ~50ms).
 * @param {string} videoPath
 * @returns {Promise<{ hasBlackBars: boolean, activeHeight: number, topOffset: number }>}
 */
export const detectBakedBlackBars = async (videoPath) => {
  if (!videoPath || !fs.existsSync(videoPath)) {
    return { hasBlackBars: false, activeHeight: 0, topOffset: 0 };
  }
  try {
    const { stderr } = await execa('ffmpeg', [
      '-ss', '00:00:15',
      '-i', videoPath,
      '-t', '0.5',
      '-vf', 'cropdetect=24:16:0',
      '-f', 'null',
      '-',
    ]);
    const matches = [...stderr.matchAll(/crop=([0-9]+):([0-9]+):([0-9]+):([0-9]+)/g)];
    if (matches.length > 0) {
      const last = matches[matches.length - 1];
      const activeHeight = parseInt(last[2], 10);
      const topOffset = parseInt(last[4], 10);
      if (topOffset >= 8 && activeHeight > 100) {
        return { hasBlackBars: true, activeHeight, topOffset };
      }
    }
  } catch (_) {
    // If detection fails, proceed without letterbox cropping
  }
  return { hasBlackBars: false, activeHeight: 0, topOffset: 0 };
};

/**
 * Builds high-performance FFmpeg filter graph for 9:16 vertical solid black letterbox (CarryMinati / Shorts style)
 * with optional viral hook overlay.
 * For landscape videos, strips any baked-in black bars and scales to 960px height (cropped sides to 1080),
 * perfectly filling half the vertical reel screen with clean solid black canvas for title and captions.
 * @param {object} params
 * @param {boolean} [params.hasHookOverlay=false]
 * @param {object} [params.cropInfo] - Baked-in black bar crop info
 * @returns {string}
 */
export const buildVerticalFilterGraph = ({ hasHookOverlay = false, cropInfo = null }) => {
  const cropFilter = (cropInfo && cropInfo.hasBlackBars)
    ? `crop=iw:${cropInfo.activeHeight}:0:${cropInfo.topOffset},`
    : '';

  const videoBase = [
    `[0:v]${cropFilter}scale='if(gt(iw,ih),-2,1080)': 'if(gt(iw,ih),960,-2)'`,
    `crop=1080:960:(in_w-1080)/2:0`,
    `setsar=1`,
    `pad=1080:1920:(ow-iw)/2:(oh-ih)/2:black`,
  ].join(',');

  if (hasHookOverlay) {
    return [
      `${videoBase}[base]`,
      `[base][1:v]overlay=0:0[outv]`,
    ].join(';');
  }

  return `${videoBase}[outv]`;
};

/**
 * Assembles the full array of FFmpeg arguments for rendering.
 * @param {object} params
 * @param {string} params.sourceVideoPath
 * @param {number} params.startSec
 * @param {number} params.duration
 * @param {string} params.outputPath
 * @param {string} params.filterGraph
 * @param {string[]} params.encoderArgs
 * @param {string|null} [params.hookPngPath]
 * @returns {string[]}
 */
export const buildFfmpegRenderArgs = ({
  sourceVideoPath,
  startSec,
  duration,
  outputPath,
  filterGraph,
  encoderArgs,
  hookPngPath = null,
}) => {
  const args = [
    '-y',
    '-ss', String(startSec),
    '-t', String(duration),
    '-threads', '4',
    '-i', sourceVideoPath,
  ];

  if (hookPngPath && fs.existsSync(hookPngPath)) {
    args.push('-i', hookPngPath);
  }

  args.push(
    '-filter_complex', filterGraph,
    '-map', '[outv]',
    '-map', '0:a?',
    ...encoderArgs,
    '-c:a', 'aac',
    '-b:a', '192k',
    '-movflags', '+faststart',
    outputPath
  );

  return args;
};

/**
 * Safely removes a list of temporary files if they exist.
 * @param {Array<string|null|undefined>} filePaths
 */
export const cleanupFiles = (filePaths = []) => {
  for (const filePath of filePaths) {
    if (filePath && fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch (_) {
        // Silently ignore cleanup errors
      }
    }
  }
};

