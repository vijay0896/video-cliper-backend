/**
 * @file src/modules/aiReels/aiReels.constants.js
 * @description Free-tier presets, dark-tech Remotion themes, Edge TTS Indian voices, and pipeline constants for AI Tech Explainer Reels.
 */

export const AI_REELS_MODELS = {
  TEXT: 'gemini-4-hydrogen',
};

export const AI_REELS_MODES = {
  TECH_EXPLAINER: 'tech_explainer',
};

export const VISUAL_STYLES = {
  dark_tech: {
    label: 'Dark Tech',
    subtitle: 'Deep Slate · Cyan & Amber',
    bg: '#090D16',
    cardBg: '#111827',
    border: '#1E293B',
    accentPrimary: '#38BDF8',
    accentSecondary: '#F59E0B',
    textPrimary: '#F8FAFC',
    textMuted: '#94A3B8',
  },
  midnight_emerald: {
    label: 'Midnight Emerald',
    subtitle: 'Obsidian · Emerald & Lime',
    bg: '#07110E',
    cardBg: '#0D1F1A',
    border: '#16352C',
    accentPrimary: '#10B981',
    accentSecondary: '#A3E635',
    textPrimary: '#F0FDF4',
    textMuted: '#8EAFA4',
  },
  cyber_violet: {
    label: 'Cyber Violet',
    subtitle: 'Midnight · Violet & Pink',
    bg: '#0D091A',
    cardBg: '#16102B',
    border: '#2A1F4D',
    accentPrimary: '#A855F7',
    accentSecondary: '#EC4899',
    textPrimary: '#FAF5FF',
    textMuted: '#A79EC2',
  },
};

export const VOICE_PRESETS = [
  { id: 'hi-IN-MadhurNeural', label: 'Madhur · Hindi/Hinglish Male', rate: '+8%' },
  { id: 'hi-IN-SwaraNeural', label: 'Swara · Hindi/Hinglish Female', rate: '+6%' },
  { id: 'en-IN-PrabhatNeural', label: 'Prabhat · Indian English Male', rate: '+6%' },
  { id: 'en-IN-NeerjaNeural', label: 'Neerja · Indian English Female', rate: '+6%' },
];

export const VOICE_STYLE_RATE_DELTA = {
  energetic: 4,
  storytelling: 0,
  suspense: -3,
  calm: -2,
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
