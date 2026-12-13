/**
 * @file src/modules/tts/tts.validation.js
 * @description Zod validation schemas for Voice Studio & Speech Synthesis API endpoints.
 */
import { z } from 'zod';
import { TTS_MODELS } from './tts.constants.js';

const emptyToUndefined = (val) => {
  if (val === null || val === undefined) return undefined;
  const trimmed = typeof val === 'string' ? val.trim() : val;
  return trimmed === '' ? undefined : trimmed;
};

const optionalString = z.preprocess(emptyToUndefined, z.string().trim().optional());

export const designVoiceSchema = z.object({
  displayName: z.string().trim().min(2, 'Voice name must be at least 2 characters').max(80),
  gender: z.enum(['male', 'female', 'neutral']).default('male'),
  languageCode: z.string().trim().min(2).max(16).default('hi-IN'),
  prompt: z.string().trim().min(10, 'Vocal description must be at least 10 characters').max(1500),
  speechStyleDirective: z.string().trim().max(500).optional(),
  geminiApiKey: optionalString,
});

export const createFromReferenceBodySchema = z.object({
  displayName: optionalString,
  gender: z.enum(['male', 'female', 'neutral']).optional(),
  languageCode: optionalString,
  voicePersonaPrompt: optionalString,
  speechStyleDirective: optionalString,
  geminiApiKey: optionalString,
});

export const replicateVoiceBodySchema = z.object({
  displayName: z.string().trim().min(2).max(80).default('Custom Replicated Voice'),
  languageCode: z.string().trim().min(2).max(16).default('hi-IN'),
  speechStyleDirective: z.string().trim().max(500).optional(),
  geminiApiKey: optionalString,
});

export const synthesizeSpeechSchema = z.object({
  text: z
    .string()
    .trim()
    .min(2, 'Text script must be at least 2 characters')
    .max(12000, 'Text script exceeds 12,000 character limit'),
  voiceId: z.string().trim().min(1, 'Voice selection is required').max(120),
  speechStyle: z.string().trim().max(600).optional(),
  model: z.enum([TTS_MODELS.PRIMARY, TTS_MODELS.LITE]).default(TTS_MODELS.PRIMARY),
  format: z.enum(['mp3', 'wav']).default('mp3'),
  addAmbientBed: z.boolean().default(false),
  studioMaster: z.boolean().default(true),
  geminiApiKey: optionalString,
});
