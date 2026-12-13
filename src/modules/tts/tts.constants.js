/**
 * @file src/modules/tts/tts.constants.js
 * @description Constants, pre-analyzed voice profiles, tech/storyteller presets, consent phrases, and audio mastering filters.
 */
import { VOICE_STYLE_DIRECTIVES } from '../aiReels/aiReels.constants.js';

export const TTS_MODELS = {
  ANALYZER: 'gemini-4-hydrogen',
  PRIMARY: 'gemini-3.8-flash-tts',
  LITE: 'gemini-3.8-flash-lite-tts',
};

export const TTS_CONSENT_PHRASES = {
  'hi-IN':
    'मैं इस आवाज का मालिक हूं और मैं सिंथेटिक आवाज मॉडल बनाने के लिए Google को इस आवाज का उपयोग करने की सहमति देता हूं',
  'en-US':
    'I am the owner of this voice and I consent to Google using this voice to create a synthetic voice model.',
  'en-IN':
    'I am the owner of this voice and I consent to Google using this voice to create a synthetic voice model.',
};

export const ASHTAVAKRA_VOICE_PRESET = {
  key: 'ashtavakra_storyteller',
  displayName: 'Ashtavakra Storyteller (Hindi)',
  gender: 'male',
  languageCode: 'hi-IN',
  description:
    'Deep, warm, chest-resonant Hindi mythological & documentary narrator modeled after ashtavakra_audio_mix.wav.',
  voicePersonaPrompt:
    'An adult Indian male narrator in his early-to-mid 30s with a rich, warm, chest-resonant baritone voice and medium-low pitch. He speaks standard, articulate Indian Hindi with crisp diction and confident pronunciation of classical Sanskrit-derived vocabulary. His timbre is smooth, grounded, and authoritative yet inviting, suited for documentary and mythological storytelling. He uses a measured, engaging pace with deliberate dramatic pauses after rhetorical hooks and before pivotal plot points, naturally modulating his inflection from inquisitive suspense to steady, immersive narration.',
  speechStyleDirective:
    'Deliver in an engaging, cinematic mythological storytelling style with a curious hooked opening, steady measured pacing, crisp Hindi enunciation, and purposeful dramatic pauses.',
  musicMood: 'Subtle cinematic ambient underscore with soft low drones',
  sampleText:
    'क्या एक ऐसा बालक, जिसका शरीर आठ जगह से टेढ़ा था, केवल अपने ज्ञान के बल पर राजा जनक की सभा के सबसे बड़े विद्वान को हरा सकता था? <short pause> महाभारत में वर्णित महर्षि अष्टावक्र की कहानी कुछ ऐसी ही है।',
};

export const CURATED_STUDIO_VOICES = [
  {
    id: 'Charon',
    displayName: 'Charon · Warm Founder Male (Tech)',
    type: 'prebuilt',
    category: 'tech',
    gender: 'male',
    languageCode: 'en-IN',
    recommendedAmbient: false,
    description: 'Warm, confident Indian founder male voice for Hinglish & English Tech Reels.',
    defaultStyle: VOICE_STYLE_DIRECTIVES.founder_explainer,
  },
  {
    id: 'Puck',
    displayName: 'Puck · Energetic Tech Creator',
    type: 'prebuilt',
    category: 'tech',
    gender: 'male',
    languageCode: 'en-IN',
    recommendedAmbient: false,
    description: 'Fast-paced, punchy young male voice for high-retention tech hooks & coding clips.',
    defaultStyle: VOICE_STYLE_DIRECTIVES.energetic,
  },
  {
    id: 'Fenrir',
    displayName: 'Fenrir · Bold & Punchy Tech Male',
    type: 'prebuilt',
    category: 'tech',
    gender: 'male',
    languageCode: 'en-IN',
    recommendedAmbient: false,
    description: 'Bold, authoritative male voice ideal for system design & architecture breakdowns.',
    defaultStyle: VOICE_STYLE_DIRECTIVES.founder_explainer,
  },
  {
    id: 'Aoede',
    displayName: 'Aoede · Crisp Tech Explainer Female',
    type: 'prebuilt',
    category: 'tech',
    gender: 'female',
    languageCode: 'en-IN',
    recommendedAmbient: false,
    description: 'Crisp, articulate female studio voice for clean product & engineering explainers.',
    defaultStyle: VOICE_STYLE_DIRECTIVES.calm,
  },
  {
    id: 'hi-in-assistant-11',
    displayName: 'Calm Storyteller (Hindi Male)',
    type: 'prebuilt',
    category: 'storytelling',
    gender: 'male',
    languageCode: 'hi-IN',
    recommendedAmbient: true,
    description: 'Textured, resonant, and soothing Indian male voice for Hindi narration.',
    defaultStyle:
      'Calm, resonant, expressive Hindi storytelling pace with deliberate pauses and warm chest resonance.',
  },
  {
    id: 'hi-in-advisor-10',
    displayName: 'Deep Sage Narrator (Hindi Male)',
    type: 'prebuilt',
    category: 'storytelling',
    gender: 'male',
    languageCode: 'hi-IN',
    recommendedAmbient: true,
    description: 'Textured, resonant, authoritative North Indian male narrator.',
    defaultStyle:
      'Measured, wise, immersive narrative delivery with clear enunciation and subtle dramatic cadence.',
  },
  {
    id: 'hi-in-advisor-1',
    displayName: 'Warm Storyteller (Hindi Female)',
    type: 'prebuilt',
    category: 'storytelling',
    gender: 'female',
    languageCode: 'hi-IN',
    recommendedAmbient: true,
    description: 'Comforting, warm, expressive Awadhi-accented Hindi narrator.',
    defaultStyle:
      'Warm, calm, comforting Hindi storytelling cadence with natural emotional modulation.',
  },
  {
    id: 'Algenib',
    displayName: 'Algenib (Deep Grounded Male)',
    type: 'prebuilt',
    category: 'storytelling',
    gender: 'male',
    languageCode: 'en-US',
    recommendedAmbient: true,
    description: 'Gravelly, grounded low-pitch male voice for intense documentary narration.',
    defaultStyle:
      'Deep, grounded, slow cinematic documentary delivery with dramatic pauses.',
  },
  {
    id: 'Sulafat',
    displayName: 'Sulafat · Warm Storytelling Female',
    type: 'prebuilt',
    category: 'storytelling',
    gender: 'female',
    languageCode: 'en-US',
    recommendedAmbient: true,
    description: 'Warm, expressive female narrator for engaging stories and documentaries.',
    defaultStyle: VOICE_STYLE_DIRECTIVES.storytelling,
  },
];

export const DELIVERY_STYLE_PRESETS = [
  {
    id: 'founder_explainer',
    label: 'Tech Founder (Hinglish)',
    category: 'tech',
    ambientBed: false,
    directive: VOICE_STYLE_DIRECTIVES.founder_explainer,
    sampleText:
      '90% developers sochte hain ki Redis sirf ek cache hai <short pause> par jab 1 million requests per second aati hain, tab asli magic token bucket aur atomic counters ka hota hai.',
  },
  {
    id: 'energetic',
    label: 'Energetic Tech Hook',
    category: 'tech',
    ambientBed: false,
    directive: VOICE_STYLE_DIRECTIVES.energetic,
  },
  {
    id: 'calm_tech',
    label: 'Calm Code Breakdown',
    category: 'tech',
    ambientBed: false,
    directive: VOICE_STYLE_DIRECTIVES.calm,
  },
  {
    id: 'mythological',
    label: 'Storytelling (Ashtavakra)',
    category: 'storytelling',
    ambientBed: true,
    directive: ASHTAVAKRA_VOICE_PRESET.speechStyleDirective,
    sampleText: ASHTAVAKRA_VOICE_PRESET.sampleText,
  },
];

export const INLINE_VOCAL_TAGS = [
  { label: 'Short Pause', tag: '<short pause>' },
  { label: 'Long Pause', tag: '<long pause>' },
  { label: 'Breath', tag: '<breath>' },
  { label: 'Deep Breath', tag: '<heavy breath>' },
  { label: 'Whisper', tag: '<whispers>' },
  { label: 'Sigh', tag: '<sigh>' },
];

export const VOICE_MASTER_FILTER =
  'highpass=f=75,equalizer=f=150:t=q:w=1.2:g=3,equalizer=f=3200:t=q:w=1.4:g=2,acompressor=threshold=-18dB:ratio=2.8:attack=6:release=70,loudnorm=I=-16:TP=-1.5:LRA=11';
