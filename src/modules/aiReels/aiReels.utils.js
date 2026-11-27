import fs from 'fs';
import path from 'path';
import { execa } from 'execa';
import { GoogleGenAI } from '@google/genai';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../../core/utils/appError.js';
import { MediaService } from '../media/media.service.js';
import { escapeHtml, wrapTextLines } from '../render/render.html.js';
import { rasterizeSvgToPng, getVideoEncoderArgs, cleanupFiles } from '../render/render.utils.js';
import { AI_REELS_MODELS, VISUAL_STYLES, VOICE_STYLE_DIRECTIVES } from './aiReels.constants.js';

/**
 * Utilities for Gemini media generation (TTS, Images, Omni Video) and FFmpeg Reels assembly.
 */

/**
 * Creates both v1 (default) and v1beta Gemini SDK clients for the request.
 * @param {string} [customApiKey]
 * @returns {{ ai: GoogleGenAI, aiBeta: GoogleGenAI }}
 */
export const createAiReelsClients = (customApiKey) => {
  const apiKey = customApiKey || env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new AppError('Google Gemini API Key is required for AI Reels generation', 400, 'GEMINI_KEY_MISSING');
  }
  return {
    ai: new GoogleGenAI({ apiKey }),
    aiBeta: new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: { apiVersion: 'v1beta' },
    }),
  };
};

/**
 * Extracts media content (base64 data or URI) from an Interaction response,
 * supporting convenience helpers and fallback traversal over interaction.steps.
 * @param {object} interaction
 * @param {'image'|'audio'|'video'} mediaType
 * @returns {{ data?: string, uri?: string, mimeType?: string }|null}
 */
export const extractInteractionMedia = (interaction, mediaType) => {
  if (!interaction) return null;
  const helperMap = {
    image: interaction.output_image,
    audio: interaction.output_audio,
    video: interaction.output_video,
  };
  const helperVal = helperMap[mediaType];
  if (helperVal && (helperVal.data || helperVal.uri)) {
    return helperVal;
  }

  const steps = Array.isArray(interaction.steps) ? interaction.steps : [];
  for (let i = steps.length - 1; i >= 0; i--) {
    const step = steps[i];
    if (step?.type === 'model_output' && Array.isArray(step.content)) {
      for (let j = step.content.length - 1; j >= 0; j--) {
        const part = step.content[j];
        if (part?.type === mediaType && (part.data || part.uri)) {
          return part;
        }
      }
    }
  }
  return null;
};

/**
 * Generates expressive WAV voiceover for a scene using Gemini 3.8 TTS.
 * Probes exact audio duration via ffprobe so visuals align frame-accurately.
 */
export const generateSceneVoiceover = async (aiBeta, { text, voiceName = 'Puck', voiceStyle = 'energetic', outputPath }) => {
  const styleDirective = VOICE_STYLE_DIRECTIVES[voiceStyle] || VOICE_STYLE_DIRECTIVES.energetic;
  const candidates = [AI_REELS_MODELS.TTS_PRIMARY, AI_REELS_MODELS.TTS_FALLBACK];
  let lastErr = null;

  for (const model of candidates) {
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
                text,
                annotations: [{ type: 'speech_metadata', style: styleDirective }],
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [{ voice: voiceName || 'Puck' }],
        },
      });

      const audio = extractInteractionMedia(interaction, 'audio');
      if (!audio?.data) {
        throw new Error(`Model ${model} returned no audio payload`);
      }

      fs.writeFileSync(outputPath, Buffer.from(audio.data, 'base64'));
      const probe = await MediaService.probeVideo(outputPath);
      const durationSec = Math.max(2.5, Number(probe?.duration) || Math.max(3, text.split(/\s+/).length / 2.3));
      return { audioPath: outputPath, durationSec, model };
    } catch (err) {
      lastErr = err;
      logger.warn(`[AiReelsUtils:TTS] ${model} failed: ${err.message}`);
    }
  }

  throw new AppError(
    `Voiceover generation failed: ${lastErr?.message || 'Unknown TTS error'}`,
    502,
    'AI_REELS_TTS_ERROR'
  );
};

/**
 * Generates a vertical 9:16 scene image using Gemini Nano Banana 2.1 (with Flash Lite fallback) on v1beta.
 */
export const generateSceneImage = async (aiBeta, { prompt, visualStyle = 'cinematic', outputPath }) => {
  const styleDesc = VISUAL_STYLES[visualStyle] || VISUAL_STYLES.cinematic;
  const fullPrompt = `${prompt}. Visual style: ${styleDesc}. Vertical 9:16 composition, no text, no watermarks, no captions.`;
  const candidates = [AI_REELS_MODELS.IMAGE_PRIMARY, AI_REELS_MODELS.IMAGE_FALLBACK];
  let lastErr = null;

  for (const model of candidates) {
    try {
      const interaction = await aiBeta.interactions.create({
        api_version: 'v1beta',
        model,
        input: fullPrompt,
        response_format: {
          type: 'image',
          aspect_ratio: '9:16',
          image_size: '1K',
        },
      });

      const image = extractInteractionMedia(interaction, 'image');
      if (!image?.data) {
        throw new Error(`Model ${model} returned no image data`);
      }

      fs.writeFileSync(outputPath, Buffer.from(image.data, 'base64'));
      return { imagePath: outputPath, model };
    } catch (err) {
      lastErr = err;
      logger.warn(`[AiReelsUtils:Image] ${model} failed: ${err.message}`);
    }
  }

  throw new AppError(
    `Scene image generation failed: ${lastErr?.message || 'Unknown Image API error'}`,
    502,
    'AI_REELS_IMAGE_ERROR'
  );
};

/**
 * Generates a vertical 9:16 AI video clip (3s-15s) using Gemini Omni 1.2 Flash on v1beta.
 * Supports model fallback, URI delivery polling, and inline base64 fallback.
 */
export const generateSceneVideo = async (aiBeta, { prompt, visualStyle = 'cinematic', durationSec = 10, outputPath }) => {
  const styleDesc = VISUAL_STYLES[visualStyle] || VISUAL_STYLES.cinematic;
  const clampedSec = Math.min(15, Math.max(3, Math.round(durationSec)));
  const fullPrompt = `${prompt}. Visual style: ${styleDesc}. Smooth cinematic camera motion, vertical 9:16 framing, no on-screen text or subtitles.`;
  const candidates = [AI_REELS_MODELS.VIDEO_OMNI, AI_REELS_MODELS.VIDEO_OMNI_FALLBACK];
  let lastErr = null;

  for (const model of candidates) {
    try {
      const interaction = await aiBeta.interactions.create({
        api_version: 'v1beta',
        model,
        input: fullPrompt,
        response_format: {
          type: 'video',
          aspect_ratio: '9:16',
          duration: `${clampedSec}s`,
          delivery: 'uri',
        },
      });

      const video = extractInteractionMedia(interaction, 'video');
      if (video?.data) {
        fs.writeFileSync(outputPath, Buffer.from(video.data, 'base64'));
        return { videoPath: outputPath, model };
      }

      if (video?.uri) {
        const match = video.uri.match(/files\/([a-zA-Z0-9_-]+)/);
        const fileName = match ? `files/${match[1]}` : video.uri;
        const maxWaitMs = 5 * 60 * 1000;
        const startedAt = Date.now();

        while (Date.now() - startedAt < maxWaitMs) {
          const fileInfo = await aiBeta.files.get({ name: fileName });
          if (fileInfo.state === 'ACTIVE') {
            await aiBeta.files.download({ file: fileName, downloadPath: outputPath });
            return { videoPath: outputPath, model };
          }
          if (fileInfo.state === 'FAILED') {
            throw new Error('Gemini Omni video processing entered FAILED state');
          }
          await new Promise((r) => setTimeout(r, 4000));
        }
        throw new Error('Timed out waiting for Gemini Omni video download');
      }

      throw new Error(`${model} returned neither video URI nor base64 payload`);
    } catch (err) {
      lastErr = err;
      logger.warn(`[AiReelsUtils:Video] ${model} failed: ${err.message}`);
    }
  }

  const msg = lastErr?.message || 'Unknown Omni error';
  const paidHint = /paid|tier|billing|403|404|not found|PERMISSION_DENIED/i.test(msg)
    ? ' (Note: gemini-omni-1.2-flash requires a Paid Tier Gemini API key; Storyboard Motion mode works without Omni video access.)'
    : '';
  throw new AppError(
    `AI video generation failed: ${msg}${paidHint}`,
    502,
    'AI_REELS_VIDEO_ERROR'
  );
};

/**
 * Deterministic fallback parser for user-provided Shot/Scene scripts (e.g. "Shot 1: ... Image Prompt: ... Video + Audio Prompt: ...").
 */
export const parseStructuredShotScript = (script = '', fallbackDuration = 45) => {
  const shotBlocks = script.split(/(?=^(?:Shot|Scene)\s*\d+\s*:)/im).map((b) => b.trim()).filter((b) => /^(?:Shot|Scene)\s*\d+\s*:/i.test(b));
  if (shotBlocks.length === 0) return null;

  const scenes = shotBlocks.map((block, idx) => {
    const headerMatch = block.match(/^(?:Shot|Scene)\s*\d+\s*:\s*([^\n(]+)(?:\((\d+)\s*[-–—to]+\s*(\d+)\s*(?:s|sec|seconds?)?\))?/i);
    const shotTitle = headerMatch ? headerMatch[1].trim() : `Scene ${idx + 1}`;
    const startSec = headerMatch && headerMatch[2] ? parseInt(headerMatch[2], 10) : null;
    const endSec = headerMatch && headerMatch[3] ? parseInt(headerMatch[3], 10) : null;
    const targetSeconds = (startSec !== null && endSec !== null && endSec > startSec)
      ? Math.min(15, Math.max(3, endSec - startSec))
      : Math.min(15, Math.max(4, Math.round(fallbackDuration / shotBlocks.length)));

    const imageMatch = block.match(/Image\s*Prompt\s*:\s*([\s\S]*?)(?=(?:Video(?:\s*\+\s*Audio)?\s*Prompt\s*:|$))/i);
    const videoMatch = block.match(/Video(?:\s*\+\s*Audio)?\s*Prompt\s*:\s*([\s\S]*)$/i);

    const visualBase = [
      imageMatch ? imageMatch[1].trim() : '',
      videoMatch ? videoMatch[1].replace(/Audio\s*:[\s\S]*$/i, '').trim() : '',
    ].filter(Boolean).join(' ');

    // Extract quoted spoken dialogue lines (e.g. "Yaar, Gotham ke shor se door...")
    const quotedLines = [...block.matchAll(/"([^"]{3,})"/g)].map((m) => m[1].trim());
    const narration = quotedLines.length > 0 ? quotedLines.join(' ') : shotTitle;

    return {
      index: idx + 1,
      narration,
      visualPrompt: visualBase || shotTitle,
      motion: idx % 2 === 0 ? 'zoom_in' : 'pan_up',
      targetSeconds,
    };
  });

  const firstTitle = shotBlocks[0].match(/^(?:Shot|Scene)\s*\d+\s*:\s*([^\n(]+)/i)?.[1]?.trim() || 'AI Action Reel';
  return {
    title: firstTitle,
    hookText: firstTitle.split(/\s+/).slice(0, 6).join(' '),
    scenes,
  };
};

/**
 * Splits narration text into readable 3-5 word caption phrases timed across scene duration.
 */
export const splitCaptionChunks = (narration = '', durationSec = 6) => {
  const words = narration.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const chunks = [];
  const wordsPerChunk = 4;
  for (let i = 0; i < words.length; i += wordsPerChunk) {
    chunks.push(words.slice(i, i + wordsPerChunk).join(' '));
  }

  // Merge a lone trailing single word into previous chunk so captions never flash awkward 1-word fragments
  if (chunks.length >= 2 && chunks[chunks.length - 1].split(/\s+/).length === 1) {
    const orphan = chunks.pop();
    chunks[chunks.length - 1] = `${chunks[chunks.length - 1]} ${orphan}`;
  }

  const chunkDuration = durationSec / chunks.length;
  return chunks.map((text, idx) => ({
    text,
    start: Number((idx * chunkDuration).toFixed(2)),
    end: Number(Math.min(durationSec, (idx + 1) * chunkDuration).toFixed(2)),
  }));
};

/**
 * Creates transparent 1080x1920 PNG subtitle overlays for a scene using rsvg-convert.
 */
export const createSceneCaptionOverlays = async ({ narration, durationSec, workDir, sceneIndex }) => {
  const chunks = splitCaptionChunks(narration, durationSec);
  const overlays = [];

  for (let idx = 0; idx < chunks.length; idx++) {
    const chunk = chunks[idx];
    const clean = escapeHtml(chunk.text.toUpperCase());
    const lines = wrapTextLines(clean, 20);
    const fontSize = 54;
    const lineHeight = 68;
    const startY = 1430 - Math.round(((lines.length - 1) * lineHeight) / 2);
    const boxHeight = lines.length * lineHeight + 36;
    const boxY = startY - fontSize - 6;
    const maxLineChars = Math.max(...lines.map((l) => l.length));
    const boxWidth = Math.min(980, Math.max(320, maxLineChars * 34 + 80));
    const boxX = Math.round((1080 - boxWidth) / 2);

    const svgMarkup = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1080" height="1920" viewBox="0 0 1080 1920" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <filter id="capShadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="6" stdDeviation="10" flood-color="#000000" flood-opacity="0.9"/>
    </filter>
  </defs>
  <rect x="${boxX}" y="${boxY}" width="${boxWidth}" height="${boxHeight}" rx="24" ry="24" fill="rgba(10, 10, 14, 0.72)" stroke="rgba(255, 255, 255, 0.16)" stroke-width="2" filter="url(#capShadow)" />
  <text x="540" y="${startY}" font-family="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-weight="900" font-size="${fontSize}" fill="#FFE066" text-anchor="middle" letter-spacing="1">
    ${lines.map((line, lIdx) => `<tspan x="540" dy="${lIdx === 0 ? 0 : lineHeight}">${line}</tspan>`).join('\n    ')}
  </text>
</svg>`;

    const svgPath = path.join(workDir, `cap_s${sceneIndex}_${idx}.svg`);
    fs.writeFileSync(svgPath, svgMarkup, 'utf-8');
    const pngPath = await rasterizeSvgToPng(svgPath, 1080, 1920);
    cleanupFiles([svgPath]);

    if (pngPath) {
      overlays.push({ pngPath, start: chunk.start, end: chunk.end });
    }
  }

  return overlays;
};

/**
 * Creates a top hook headline PNG overlay for Scene 1.
 */
export const createHookTitlePng = async ({ hookText, workDir }) => {
  if (!hookText || !hookText.trim()) return null;
  const clean = escapeHtml(hookText.trim());
  const lines = wrapTextLines(clean, 24);
  const fontSize = lines.length > 2 ? 48 : 54;
  const lineHeight = 68;
  const startY = 230;

  const svgMarkup = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1080" height="1920" viewBox="0 0 1080 1920" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <filter id="hookShadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="5" stdDeviation="10" flood-color="#000000" flood-opacity="0.95"/>
    </filter>
  </defs>
  <text x="540" y="${startY}" font-family="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-weight="900" font-size="${fontSize}" fill="#FFFFFF" stroke="#000000" stroke-width="2" paint-order="stroke" text-anchor="middle" letter-spacing="0.5" filter="url(#hookShadow)">
    ${lines.map((line, idx) => `<tspan x="540" dy="${idx === 0 ? 0 : lineHeight}">${line}</tspan>`).join('\n    ')}
  </text>
</svg>`;

  const svgPath = path.join(workDir, 'reel_hook.svg');
  fs.writeFileSync(svgPath, svgMarkup, 'utf-8');
  const pngPath = await rasterizeSvgToPng(svgPath, 1080, 1920);
  cleanupFiles([svgPath]);
  return pngPath;
};

/**
 * Builds smooth Ken Burns zoompan expression for still images.
 */
export const buildMotionFilter = (motion = 'zoom_in', totalFrames = 240) => {
  const safeFrames = Math.max(30, totalFrames);
  const base = 'scale=1620:2880:force_original_aspect_ratio=increase,crop=1620:2880,setsar=1';

  switch (motion) {
    case 'zoom_out':
      return `${base},zoompan=z='if(lte(on,1),1.20,max(1.0,zoom-0.0012))':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${safeFrames}:s=1080x1920:fps=30`;
    case 'pan_up':
      return `${base},zoompan=z='1.14':x='iw/2-(iw/zoom/2)':y='max(0,(ih-ih/zoom)*(1-on/${safeFrames}))':d=${safeFrames}:s=1080x1920:fps=30`;
    case 'pan_down':
      return `${base},zoompan=z='1.14':x='iw/2-(iw/zoom/2)':y='min(ih-ih/zoom,(ih-ih/zoom)*(on/${safeFrames}))':d=${safeFrames}:s=1080x1920:fps=30`;
    case 'zoom_in':
    default:
      return `${base},zoompan=z='min(zoom+0.0012,1.20)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${safeFrames}:s=1080x1920:fps=30`;
  }
};

/**
 * Assembles overlay chain for hook title + timed captions in FFmpeg filter_complex.
 */
const appendOverlayChain = ({ initialLabel, startInputIndex, hookPngPath, captionOverlays, filterParts }) => {
  let currentLabel = initialLabel;
  let inputIdx = startInputIndex;
  const extraInputs = [];

  if (hookPngPath && fs.existsSync(hookPngPath)) {
    extraInputs.push('-i', hookPngPath);
    const nextLabel = `[vhook]`;
    filterParts.push(`${currentLabel}[${inputIdx}:v]overlay=0:0${nextLabel}`);
    currentLabel = nextLabel;
    inputIdx++;
  }

  for (let i = 0; i < captionOverlays.length; i++) {
    const cap = captionOverlays[i];
    if (cap.pngPath && fs.existsSync(cap.pngPath)) {
      extraInputs.push('-i', cap.pngPath);
      const nextLabel = `[vcap${i}]`;
      filterParts.push(
        `${currentLabel}[${inputIdx}:v]overlay=0:0:enable='between(t,${cap.start},${cap.end})'${nextLabel}`
      );
      currentLabel = nextLabel;
      inputIdx++;
    }
  }

  return { finalLabel: currentLabel, extraInputs };
};

/**
 * Renders an animated 9:16 scene MP4 from a generated image + TTS audio + optional overlays.
 */
export const renderImageSceneClip = async ({
  imagePath,
  audioPath,
  durationSec,
  motion = 'zoom_in',
  captionOverlays = [],
  hookPngPath = null,
  outputPath,
}) => {
  const frames = Math.max(90, Math.ceil(durationSec * 30));
  const motionExpr = buildMotionFilter(motion, frames);
  const filterParts = [`[0:v]${motionExpr},format=yuv420p[vbase]`];

  const { finalLabel, extraInputs } = appendOverlayChain({
    initialLabel: '[vbase]',
    startInputIndex: 2,
    hookPngPath,
    captionOverlays,
    filterParts,
  });

  const args = [
    '-y',
    '-i', imagePath,
    '-i', audioPath,
    ...extraInputs,
    '-filter_complex', filterParts.join(';'),
    '-map', finalLabel,
    '-map', '1:a',
    ...getVideoEncoderArgs(),
    '-r', '30',
    '-c:a', 'aac',
    '-b:a', '192k',
    '-ar', '44100',
    '-ac', '2',
    '-t', String(durationSec.toFixed(3)),
    outputPath,
  ];

  await execa('ffmpeg', args);
  return outputPath;
};

/**
 * Renders a normalized 9:16 scene MP4 from an Omni AI video clip + TTS audio + optional overlays.
 */
export const renderVideoSceneClip = async ({
  videoPath,
  audioPath,
  durationSec,
  captionOverlays = [],
  hookPngPath = null,
  outputPath,
}) => {
  const filterParts = [
    `[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,fps=30,format=yuv420p[vbase]`,
  ];

  const { finalLabel, extraInputs } = appendOverlayChain({
    initialLabel: '[vbase]',
    startInputIndex: 2,
    hookPngPath,
    captionOverlays,
    filterParts,
  });

  const args = [
    '-y',
    '-stream_loop', '-1',
    '-i', videoPath,
    '-i', audioPath,
    ...extraInputs,
    '-filter_complex', filterParts.join(';'),
    '-map', finalLabel,
    '-map', '1:a',
    ...getVideoEncoderArgs(),
    '-r', '30',
    '-c:a', 'aac',
    '-b:a', '192k',
    '-ar', '44100',
    '-ac', '2',
    '-t', String(durationSec.toFixed(3)),
    outputPath,
  ];

  await execa('ffmpeg', args);
  return outputPath;
};

/**
 * Concatenates normalized scene MP4s cleanly into the final vertical Reel MP4.
 */
export const concatSceneClips = async ({ scenePaths, workDir, outputPath }) => {
  if (scenePaths.length === 1) {
    fs.copyFileSync(scenePaths[0], outputPath);
    return outputPath;
  }

  const listPath = path.join(workDir, 'concat_scenes.txt');
  const content = scenePaths.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n');
  fs.writeFileSync(listPath, content, 'utf-8');

  await execa('ffmpeg', [
    '-y',
    '-f', 'concat',
    '-safe', '0',
    '-i', listPath,
    '-c', 'copy',
    '-movflags', '+faststart',
    outputPath,
  ]);

  cleanupFiles([listPath]);
  return outputPath;
};
