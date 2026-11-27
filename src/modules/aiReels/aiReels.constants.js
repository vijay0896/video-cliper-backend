/**
 * @file src/modules/aiReels/aiReels.constants.js
 * @description Configuration presets, Gemini models, visual styles, and voice options for AI Script-to-Reels generation.
 */

export const AI_REELS_MODELS = {
  TEXT: 'gemini-4-hydrogen',
  IMAGE_PRIMARY: 'gemini-nano-banana-2.1',
  IMAGE_FALLBACK: 'gemini-3.1-flash-lite-image',
  TTS_PRIMARY: 'gemini-3.8-flash-tts',
  TTS_FALLBACK: 'gemini-3.8-flash-lite-tts',
  VIDEO_OMNI: 'gemini-omni-1.2-flash',
  VIDEO_OMNI_FALLBACK: 'gemini-omni-1.1-flash',
};

export const AI_REELS_MODES = {
  SKETCH: 'sketch',
  STORYBOARD: 'storyboard',
  HYBRID: 'hybrid',
  VIDEO: 'video',
};

export const VISUAL_STYLES = {
  whiteboard: 'Clean warm sketchbook paper whiteboard, hand-drawn charcoal ink outlines, marker highlights',
  blueprint: 'Dark tech blueprint chalkboard, glowing cyan and amber chalk lines, grid background',
  cinematic: 'Cinematic photorealistic 35mm film, dramatic volumetric lighting, shallow depth of field, rich color grading',
  realistic: 'Ultra-realistic candid photography, natural daylight, sharp textures, authentic real-world setting',
  anime: 'High-budget Japanese anime aesthetic, vibrant cel-shading, expressive lighting, Makoto Shinkai atmosphere',
  dark_doc: 'Moody dark documentary style, noir chiaroscuro shadows, atmospheric fog, intense dramatic contrast',
  pixar_3d: 'Stylized 3D animated cinema look, soft global illumination, expressive characters, vibrant colors',
  cyberpunk: 'Futuristic cyberpunk neon cityscape, glowing reflections, rain-slicked surfaces, high-contrast teal and orange',
};

export const VOICE_PRESETS = [
  { id: 'Puck', label: 'Puck · Upbeat & Energetic' },
  { id: 'Kore', label: 'Kore · Firm & Clear' },
  { id: 'Fenrir', label: 'Fenrir · Excitable & Bold' },
  { id: 'Charon', label: 'Charon · Deep & Informative' },
  { id: 'Zephyr', label: 'Zephyr · Bright & Crisp' },
  { id: 'Aoede', label: 'Aoede · Smooth & Conversational' },
  { id: 'Sulafat', label: 'Sulafat · Warm Storytelling' },
  { id: 'Gacrux', label: 'Gacrux · Mature & Authoritative' },
];

export const VOICE_STYLE_DIRECTIVES = {
  energetic: 'energetic, fast-paced, punchy viral reel narration with dynamic emphasis',
  storytelling: 'warm, engaging, cinematic storytelling pace with natural pauses',
  suspense: 'intense, dramatic, mysterious documentary narration with suspenseful pacing',
  calm: 'calm, confident, crisp explanatory tone',
};

export const AI_REELS_PROGRESS = {
  INITIAL: 0,
  STORYBOARD_DONE: 15,
  VOICEOVER_DONE: 35,
  VISUALS_DONE: 75,
  RENDERING: 85,
  COMPLETE: 100,
};

export const AI_REELS_CONCURRENCY = 2;
