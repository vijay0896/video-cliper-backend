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
  ISOMETRIC_3D: 'isometric_3d',
  CODE_CHALLENGE: 'code_challenge',
};

export const DIORAMA_ENVIRONMENTS = {
  midnight_city: {
    id: 'midnight_city',
    label: 'Midnight City',
    subtitle: 'Obsidian · Glowing Orange & Cyan Paths',
    swatches: ['#0D0F14', '#F97316', '#38BDF8'],
    bg: '#0D0F14',
    ground: '#161B26',
    groundRim: '#0B0E14',
    gridColor: '#253147',
    roadLine: '#32425E',
    accentPrimary: '#F97316',
    accentSecondary: '#38BDF8',
    textPrimary: '#F8FAFC',
    textMuted: '#94A3B8',
    hudBg: 'rgba(22, 25, 34, 0.90)',
    hudBorder: 'rgba(255, 255, 255, 0.12)',
    captionPillBg: 'rgba(13, 15, 20, 0.80)',
    captionText: '#F8FAFC',
    captionHighlight: '#F97316',
    ambientIntensity: 0.88,
    keyLightIntensity: 1.65,
  },
  warm_studio: {
    id: 'warm_studio',
    label: 'Warm Diorama',
    subtitle: 'Terracotta Stage · Crisp Props & Gold Tokens',
    swatches: ['#D49A6A', '#F59E0B', '#0EA5E9'],
    bg: '#231A14',
    ground: '#D49A6A',
    groundRim: '#A56E44',
    gridColor: '#C28759',
    roadLine: '#8F5C36',
    accentPrimary: '#F59E0B',
    accentSecondary: '#0EA5E9',
    textPrimary: '#FFFBF5',
    textMuted: '#E6D2C0',
    hudBg: 'rgba(26, 19, 14, 0.86)',
    hudBorder: 'rgba(245, 158, 11, 0.38)',
    captionPillBg: 'rgba(24, 17, 13, 0.92)',
    captionText: '#FFFBF5',
    captionHighlight: '#FACC15',
    ambientIntensity: 0.86,
    keyLightIntensity: 1.45,
  },
  cyber_grid: {
    id: 'cyber_grid',
    label: 'Cyber Blueprint',
    subtitle: 'Deep Charcoal · Emerald & Amber Neon',
    swatches: ['#0A0E14', '#10B981', '#F59E0B'],
    bg: '#0A0E14',
    ground: '#101720',
    groundRim: '#070A0F',
    gridColor: '#192938',
    roadLine: '#213749',
    accentPrimary: '#10B981',
    accentSecondary: '#F59E0B',
    textPrimary: '#ECFDF5',
    textMuted: '#89A396',
    hudBg: 'rgba(10, 14, 20, 0.86)',
    hudBorder: 'rgba(16, 185, 129, 0.34)',
    captionPillBg: 'rgba(8, 12, 18, 0.92)',
    captionText: '#ECFDF5',
    captionHighlight: '#F59E0B',
    ambientIntensity: 0.68,
    keyLightIntensity: 1.3,
  },
};

export const VALID_ENTITY_TYPES = [
  'server_gate',
  'token_bucket',
  'device_screen',
  'character_desk',
  'rider_vehicle',
  'server_cluster',
  'house_building',
  // Backward-compatible entity aliases
  'server',
  'database',
  'bucket',
  'user',
  'hacker',
  'rider',
  'house',
  'gateway',
  'cloud',
];

export const VALID_ACTION_TYPES = [
  'move_packet',
  'route_travel',
  'fill_bucket',
  'drain_bucket',
  'gate_open',
  'gate_block',
  'shield_lock',
  'radar_pulse',
  'highlight_entity',
];

export const VALID_HUD_WIDGET_TYPES = [
  'slot_counter',
  'timeline_scrubber',
  'code_inspector',
  'math_formula',
  'phone_mockup',
  'recap_checklist',
];

export const DEFAULT_VISUAL_STYLE = 'dark_blueprint';
export const DEFAULT_BRAND_HANDLE = '@traced.system';

export const VISUAL_STYLES = {
  dark_blueprint: {
    id: 'dark_blueprint',
    label: 'Dark Blueprint',
    subtitle: 'Obsidian Studio · Crisp White & Orange',
    isLight: false,
    swatches: ['#0D0F14', '#F97316', '#10B981'],
    bg: '#0D0F14',
    gridColor: 'rgba(255, 255, 255, 0.035)',
    ambientGlow: 'rgba(249, 115, 22, 0.09)',
    cardBg: '#161922',
    cardBorder: 'rgba(255, 255, 255, 0.09)',
    border: 'rgba(255, 255, 255, 0.09)',
    cardShadow: '0 22px 54px rgba(0, 0, 0, 0.6)',
    accentPrimary: '#F97316',
    accentSecondary: '#10B981',
    accentDanger: '#EF4444',
    textPrimary: '#F8FAFC',
    textMuted: '#94A3B8',
    pillBg: 'rgba(249, 115, 22, 0.12)',
    pillText: '#F97316',
    captionPillBg: 'rgba(13, 15, 20, 0.78)',
    captionText: '#F8FAFC',
    captionHighlight: '#F97316',
  },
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

export const VALID_VISUALIZER_TYPES = [
  'phone_ui',
  'token_bucket',
  'architecture_flow',
  'sequence_flow',
  'cache_ttl',
  'stat_counter',
  'resource_gauge',
  'live_data_table',
  'node_cluster',
  'bar_comparison',
  'code_inspector',
  'interview_dialogue',
  'kinetic_recap',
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

export const SYSTEM_ASSET_PATHS = {
  // clients/
  browser: 'assets/system-design/clients/browser.svg',
  'mobile-app': 'assets/system-design/clients/mobile-app.svg',
  user: 'assets/system-design/clients/user.svg',
  desktop: 'assets/system-design/clients/desktop.svg',
  terminal: 'assets/system-design/clients/terminal.svg',
  // network/
  'dns-server': 'assets/system-design/network/dns-server.svg',
  'root-server': 'assets/system-design/network/root-server.svg',
  'tld-server': 'assets/system-design/network/tld-server.svg',
  'auth-server': 'assets/system-design/network/auth-server.svg',
  cdn: 'assets/system-design/network/cdn.svg',
  'load-balancer': 'assets/system-design/network/load-balancer.svg',
  'api-gateway': 'assets/system-design/network/api-gateway.svg',
  firewall: 'assets/system-design/network/firewall.svg',
  router: 'assets/system-design/network/router.svg',
  // compute/
  microservice: 'assets/system-design/compute/microservice.svg',
  'worker-queue': 'assets/system-design/compute/worker-queue.svg',
  'auth-service': 'assets/system-design/compute/auth-service.svg',
  'rate-limiter': 'assets/system-design/compute/rate-limiter.svg',
  'server-rack': 'assets/system-design/compute/server-rack.svg',
  container: 'assets/system-design/compute/container.svg',
  'cloud-function': 'assets/system-design/compute/cloud-function.svg',
  // storage/
  'database-sql': 'assets/system-design/storage/database-sql.svg',
  'database-nosql': 'assets/system-design/storage/database-nosql.svg',
  'cache-memory': 'assets/system-design/storage/cache-memory.svg',
  'object-storage': 'assets/system-design/storage/object-storage.svg',
  'search-index': 'assets/system-design/storage/search-index.svg',
  'message-broker': 'assets/system-design/storage/message-broker.svg',
  // brands/
  redis: 'assets/system-design/brands/redis.svg',
  kafka: 'assets/system-design/brands/kafka.svg',
  postgres: 'assets/system-design/brands/postgres.svg',
  mongodb: 'assets/system-design/brands/mongodb.svg',
  nginx: 'assets/system-design/brands/nginx.svg',
  docker: 'assets/system-design/brands/docker.svg',
  kubernetes: 'assets/system-design/brands/kubernetes.svg',
  cloudflare: 'assets/system-design/brands/cloudflare.svg',
};

export const SYSTEM_ASSET_KEYS = Object.keys(SYSTEM_ASSET_PATHS);

export const DEFAULT_MOTION_PLAN = {
  sceneType: 'hook_card',
  visualizerType: 'stat_counter',
  pillTag: 'REAL SCENARIO',
  headline: 'Real-World System Breakdown',
  takeaway: 'Concrete request flow across decoupled stages',
  connectorLabel: 'TRIGGERS',
  items: [],
};

export const AI_REELS_PROGRESS = {
  INITIAL: 0,
  STORYBOARD_DONE: 15,
  VOICEOVER_DONE: 40,
  RENDER_START: 40,
  RENDER_END: 98,
  COMPLETE: 100,
};
