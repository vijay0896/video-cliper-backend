import { z } from 'zod';
import {
  AI_REELS_MODES,
  TECH_ICON_NAMES,
  VALID_ITEM_ACCENTS,
  VALID_SCENE_TYPES,
  VISUAL_STYLES,
} from './aiReels.constants.js';

/**
 * @file aiReels.validation.js
 * @description Zod validation schemas for AI Tech Explainer Reels API endpoints.
 */

const emptyToUndefined = (val) => (val === '' || val === null || val === undefined ? undefined : val);

const optionalString = z.preprocess(
  emptyToUndefined,
  z.string().trim().optional()
);

const visualStyleKeys = Object.keys(VISUAL_STYLES);

const VOICE_STYLE_ENUM = z.enum(['founder_explainer', 'energetic', 'storytelling', 'calm']);

export const generateScriptSchema = z.object({
  topic: z.string().trim().min(3, 'Topic must be at least 3 characters').max(500),
  durationSeconds: z.coerce.number().int().min(20).max(120).default(45),
  language: z.enum(['hinglish', 'hindi', 'english']).default('hinglish'),
  tone: VOICE_STYLE_ENUM.default('founder_explainer'),
  geminiApiKey: optionalString,
});

export const motionItemSchema = z.object({
  title: z.string().trim().min(1).max(60),
  subtitle: z.string().trim().max(90).optional().default(''),
  badge: z.string().trim().max(32).optional().default(''),
  accent: z.enum(VALID_ITEM_ACCENTS).default('cyan'),
  icon: z.string().trim().default('server').transform((val) =>
    TECH_ICON_NAMES.includes(val.toLowerCase()) ? val.toLowerCase() : 'server'
  ),
});

export const motionPlanSchema = z.object({
  sceneType: z.enum(VALID_SCENE_TYPES).default('architecture_flow'),
  pillTag: z.string().trim().min(1).max(40).default('STEP'),
  headline: z.string().trim().min(1).max(120),
  takeaway: z.string().trim().max(140).optional().default(''),
  connectorLabel: z.string().trim().max(40).optional().default(''),
  items: z.array(motionItemSchema).min(1).max(5).optional(),
  problemItems: z.array(motionItemSchema).min(1).max(4).optional(),
  solutionItems: z.array(motionItemSchema).min(1).max(4).optional(),
}).refine(
  (plan) =>
    (Array.isArray(plan.items) && plan.items.length >= 1) ||
    (Array.isArray(plan.problemItems) &&
      plan.problemItems.length >= 1 &&
      Array.isArray(plan.solutionItems) &&
      plan.solutionItems.length >= 1),
  {
    message: 'Motion plan requires at least 1 item or problemItems + solutionItems',
    path: ['items'],
  }
);

export const sceneSchema = z.object({
  index: z.coerce.number().int().min(1).optional(),
  narration: z.string().trim().min(1, 'Scene narration cannot be empty').max(800),
  ttsText: optionalString,
  targetSeconds: z.coerce.number().min(3).max(20).default(8),
  motionPlan: motionPlanSchema.optional(),
});

export const generateStoryboardSchema = z.object({
  script: z.string().trim().min(15, 'Script must be at least 15 characters').max(15000),
  durationSeconds: z.coerce.number().int().min(20).max(120).default(45),
  language: z.enum(['hinglish', 'hindi', 'english']).default('hinglish'),
  visualStyle: z.enum(visualStyleKeys).default('dark_tech'),
  geminiApiKey: optionalString,
});

export const generateReelSchema = z.object({
  script: optionalString,
  title: optionalString,
  hookText: optionalString,
  scenes: z.array(sceneSchema).min(1).max(12).optional(),
  durationSeconds: z.coerce.number().int().min(20).max(120).default(45),
  language: z.enum(['hinglish', 'hindi', 'english']).default('hinglish'),
  mode: z.enum([AI_REELS_MODES.TECH_EXPLAINER]).default(AI_REELS_MODES.TECH_EXPLAINER),
  visualStyle: z.enum(visualStyleKeys).default('dark_tech'),
  voiceName: z.string().trim().default('Charon'),
  voiceStyle: VOICE_STYLE_ENUM.default('founder_explainer'),
  captions: z.boolean().default(true),
  showProgressBar: z.boolean().default(true),
  geminiApiKey: optionalString,
}).refine(
  (data) => Boolean((data.script && data.script.length >= 15) || (data.scenes && data.scenes.length > 0)),
  {
    message: 'Provide either a script (at least 15 characters) or edited storyboard scenes',
    path: ['script'],
  }
);
