/**
 * @file src/modules/tts/tts.constants.js
 * @description Constants, pre-analyzed voice profiles, consent phrases, and audio mastering presets for TTS Voice Studio.
 */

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
    id: 'hi-in-assistant-11',
    displayName: 'Calm Storyteller (Hindi Male)',
    type: 'prebuilt',
    gender: 'male',
    languageCode: 'hi-IN',
    description: 'Textured, resonant, and soothing Indian male voice for Hindi narration.',
    defaultStyle:
      'Calm, resonant, expressive Hindi storytelling pace with deliberate pauses and warm chest resonance.',
  },
  {
    id: 'hi-in-advisor-10',
    displayName: 'Deep Sage Narrator (Hindi Male)',
    type: 'prebuilt',
    gender: 'male',
    languageCode: 'hi-IN',
    description: 'Textured, resonant, authoritative North Indian male narrator.',
    defaultStyle:
      'Measured, wise, immersive narrative delivery with clear enunciation and subtle dramatic cadence.',
  },
  {
    id: 'hi-in-advisor-1',
    displayName: 'Warm Storyteller (Hindi Female)',
    type: 'prebuilt',
    gender: 'female',
    languageCode: 'hi-IN',
    description: 'Comforting, warm, expressive Awadhi-accented Hindi narrator.',
    defaultStyle:
      'Warm, calm, comforting Hindi storytelling cadence with natural emotional modulation.',
  },
  {
    id: 'Charon',
    displayName: 'Charon (Multilingual Warm Male)',
    type: 'prebuilt',
    gender: 'male',
    languageCode: 'en-US',
    description: 'Deep, confident, warm studio male voice supporting Hinglish & Hindi.',
    defaultStyle:
      'Warm, composed narrator voice with steady studio pacing and clear pronunciation.',
  },
  {
    id: 'Algenib',
    displayName: 'Algenib (Deep Grounded Male)',
    type: 'prebuilt',
    gender: 'male',
    languageCode: 'en-US',
    description: 'Gravelly, grounded low-pitch male voice for intense documentary narration.',
    defaultStyle:
      'Deep, grounded, slow cinematic documentary delivery with dramatic pauses.',
  },
  {
    id: 'Kore',
    displayName: 'Kore (Crisp Clear Female)',
    type: 'prebuilt',
    gender: 'female',
    languageCode: 'en-US',
    description: 'Clear, poised, confident studio female narrator.',
    defaultStyle:
      'Clear, expressive, calm storytelling delivery with gentle warmth.',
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
