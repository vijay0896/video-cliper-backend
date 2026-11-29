/**
 * @file src/modules/aiReels/aiReels.constants.js
 * @description Hybrid Option 2 presets (Gemini 3.8 TTS + Edge TTS fallback), Remotion visual themes, and pipeline constants.
 */

export const AI_REELS_MODELS = {
  TEXT: 'gemini-4-hydrogen',
  TTS_PRIMARY: 'gemini-3.8-flash-tts',
  TTS_FALLBACK: 'gemini-3.8-flash-lite-tts',
};

export const AI_REELS_MODES = {
  TECH_EXPLAINER: 'tech_explainer',
};

export const VISUAL_STYLES = {
  dark_tech: {
    id: 'dark_tech',
    label: 'Dark Tech',
    subtitle: 'Deep Slate · Cyan & Amber',
    isLight: false,
    swatches: ['#090D16', '#38BDF8', '#F59E0B'],
    bg: '#090D16',
    gridColor: 'rgba(30, 41, 59, 0.42)',
    ambientGlow: 'rgba(56, 189, 248, 0.16)',
    cardBg: '#111827',
    cardBorder: '#1E293B',
    border: '#1E293B',
    cardShadow: '0 16px 38px rgba(0, 0, 0, 0.48)',
    accentPrimary: '#38BDF8',
    accentSecondary: '#F59E0B',
    textPrimary: '#F8FAFC',
    textMuted: '#94A3B8',
    pillBg: 'rgba(56, 189, 248, 0.12)',
    pillText: '#38BDF8',
    captionPillBg: 'rgba(8, 12, 22, 0.90)',
    captionText: '#F8FAFC',
    captionHighlight: '#F59E0B',
  },
  midnight_emerald: {
    id: 'midnight_emerald',
    label: 'Midnight Emerald',
    subtitle: 'Obsidian · Emerald & Lime',
    isLight: false,
    swatches: ['#07110E', '#10B981', '#A3E635'],
    bg: '#07110E',
    gridColor: 'rgba(22, 53, 44, 0.45)',
    ambientGlow: 'rgba(16, 185, 129, 0.16)',
    cardBg: '#0D1F1A',
    cardBorder: '#16352C',
    border: '#16352C',
    cardShadow: '0 16px 38px rgba(0, 0, 0, 0.48)',
    accentPrimary: '#10B981',
    accentSecondary: '#A3E635',
    textPrimary: '#F0FDF4',
    textMuted: '#8EAFA4',
    pillBg: 'rgba(16, 185, 129, 0.14)',
    pillText: '#10B981',
    captionPillBg: 'rgba(7, 17, 14, 0.90)',
    captionText: '#F0FDF4',
    captionHighlight: '#A3E635',
  },
  cyber_violet: {
    id: 'cyber_violet',
    label: 'Cyber Violet',
    subtitle: 'Midnight · Violet & Pink',
    isLight: false,
    swatches: ['#0D091A', '#A855F7', '#EC4899'],
    bg: '#0D091A',
    gridColor: 'rgba(42, 31, 77, 0.45)',
    ambientGlow: 'rgba(168, 85, 247, 0.16)',
    cardBg: '#16102B',
    cardBorder: '#2A1F4D',
    border: '#2A1F4D',
    cardShadow: '0 16px 38px rgba(0, 0, 0, 0.48)',
    accentPrimary: '#A855F7',
    accentSecondary: '#EC4899',
    textPrimary: '#FAF5FF',
    textMuted: '#A79EC2',
    pillBg: 'rgba(168, 85, 247, 0.14)',
    pillText: '#C084FC',
    captionPillBg: 'rgba(13, 9, 26, 0.90)',
    captionText: '#FAF5FF',
    captionHighlight: '#EC4899',
  },
  clean_white: {
    id: 'clean_white',
    label: 'Clean White',
    subtitle: 'Paper White · Royal Blue & Orange',
    isLight: true,
    swatches: ['#F8FAFC', '#2563EB', '#EA580C'],
    bg: '#F8FAFC',
    gridColor: 'rgba(15, 23, 42, 0.06)',
    ambientGlow: 'rgba(37, 99, 235, 0.08)',
    cardBg: '#FFFFFF',
    cardBorder: '#E2E8F0',
    border: '#E2E8F0',
    cardShadow: '0 12px 32px rgba(15, 23, 42, 0.08)',
    accentPrimary: '#2563EB',
    accentSecondary: '#EA580C',
    textPrimary: '#0F172A',
    textMuted: '#475569',
    pillBg: 'rgba(37, 99, 235, 0.10)',
    pillText: '#1D4ED8',
    captionPillBg: 'rgba(15, 23, 42, 0.92)',
    captionText: '#F8FAFC',
    captionHighlight: '#FACC15',
  },
};

export const VOICE_PRESETS = [
  {
    id: 'Charon',
    label: 'Charon · Warm Founder Male (Recommended)',
    edgeFallback: 'en-US-AndrewMultilingualNeural',
    rate: '+14%',
    pitch: '+1Hz',
  },
  {
    id: 'Puck',
    label: 'Puck · Energetic Young Male',
    edgeFallback: 'hi-IN-MadhurNeural',
    rate: '+16%',
    pitch: '+2Hz',
  },
  {
    id: 'Fenrir',
    label: 'Fenrir · Bold & Punchy Male',
    edgeFallback: 'en-IN-PrabhatNeural',
    rate: '+14%',
    pitch: '+1Hz',
  },
  {
    id: 'Sulafat',
    label: 'Sulafat · Warm Storytelling Female',
    edgeFallback: 'en-US-AvaMultilingualNeural',
    rate: '+12%',
    pitch: '+1Hz',
  },
  {
    id: 'Aoede',
    label: 'Aoede · Crisp Explainer Female',
    edgeFallback: 'hi-IN-SwaraNeural',
    rate: '+15%',
    pitch: '+2Hz',
  },
];

export const VOICE_STYLE_DIRECTIVES = {
  founder_explainer:
    'warm, confident young Indian male founder explaining a product in natural conversational urban Hinglish; punchy ad-explainer rhythm, natural pitch rise-and-fall on key phrases, brief natural breaths between points, never robotic or newsreader-like',
  energetic:
    'fast-paced, punchy, high-retention viral tech reel narration in conversational Indian Hinglish with lively emphasis',
  storytelling:
    'warm, engaging Indian conversational storytelling pace with expressive pauses',
  calm:
    'clear, confident, friendly studio explainer tone with smooth pacing',
};

export const VOICE_STYLE_OPTIONS = [
  { id: 'founder_explainer', label: 'Founder Explainer' },
  { id: 'energetic', label: 'Energetic' },
  { id: 'storytelling', label: 'Storytelling' },
  { id: 'calm', label: 'Calm' },
];

export const VOICE_STYLE_RATE_DELTA = {
  founder_explainer: 2,
  energetic: 4,
  storytelling: -2,
  calm: -4,
};

export const VALID_SCENE_TYPES = [
  'hook_card',
  'architecture_flow',
  'layer_stack',
  'lookup_table',
  'comparison_split',
  'recap_list',
];

export const VALID_ITEM_ACCENTS = ['cyan', 'amber', 'emerald', 'red', 'violet'];

export const TECH_ICON_NAMES = [
  'laptop',
  'server',
  'database',
  'cloud',
  'shield',
  'packet',
  'cpu',
  'mobile',
  'globe',
  'check',
  'warning',
  'rocket',
];

export const DEFAULT_MOTION_PLAN = {
  sceneType: 'architecture_flow',
  pillTag: 'ARCHITECTURE',
  headline: 'How the Request Flows',
  takeaway: 'Clean separation keeps latency sub-50ms',
  connectorLabel: 'ROUTES TO',
  items: [
    {
      title: 'Client Request',
      subtitle: 'HTTPS payload sent',
      badge: 'EDGE',
      accent: 'cyan',
      icon: 'laptop',
    },
    {
      title: 'API Gateway',
      subtitle: 'Auth & rate limit check',
      badge: 'CORE',
      accent: 'amber',
      icon: 'server',
    },
  ],
};

export const AI_REELS_PROGRESS = {
  INITIAL: 0,
  STORYBOARD_DONE: 15,
  VOICEOVER_DONE: 40,
  RENDER_START: 40,
  RENDER_END: 98,
  COMPLETE: 100,
};
