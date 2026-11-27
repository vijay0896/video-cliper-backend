import { z } from 'zod';

/**
 * Validation schemas for AI Script-to-Reels API endpoints.
 */

const emptyToUndefined = (val) => (val === '' || val === null || val === undefined ? undefined : val);

const optionalString = z.preprocess(
  emptyToUndefined,
  z.string().trim().optional()
);

export const generateScriptSchema = z.object({
  topic: z.string().trim().min(3, 'Topic must be at least 3 characters').max(500),
  durationSeconds: z.coerce.number().int().min(15).max(90).default(45),
  language: z.enum(['hinglish', 'hindi', 'english']).default('hinglish'),
  tone: z.enum(['energetic', 'storytelling', 'suspense', 'calm']).default('energetic'),
  geminiApiKey: optionalString,
});

export const sketchPlanSchema = z.object({
  layout: z.string().optional(),
  headerLabel: z.string().optional(),
  connectorLabel: z.string().optional(),
  takeaway: z.string().optional(),
  nodes: z.array(z.object({
    icon: z.string().optional(),
    label: z.string().optional(),
    sublabel: z.string().optional(),
    color: z.string().optional(),
  })).optional(),
}).optional();

export const sceneSchema = z.object({
  index: z.coerce.number().int().min(1).optional(),
  narration: z.string().trim().min(1, 'Scene narration cannot be empty').max(600),
  visualPrompt: z.string().trim().min(3, 'Scene visual prompt is required').max(1000),
  motion: z.enum(['zoom_in', 'zoom_out', 'pan_up', 'pan_down']).default('zoom_in'),
  targetSeconds: z.coerce.number().min(3).max(15).default(8),
  sketchPlan: sketchPlanSchema,
});

export const generateStoryboardSchema = z.object({
  script: z.string().trim().min(15, 'Script must be at least 15 characters').max(12000),
  durationSeconds: z.coerce.number().int().min(15).max(90).default(45),
  visualStyle: z.string().trim().default('whiteboard'),
  geminiApiKey: optionalString,
});

export const generateReelSchema = z.object({
  script: optionalString,
  title: optionalString,
  hookText: optionalString,
  scenes: z.array(sceneSchema).min(1).max(12).optional(),
  durationSeconds: z.coerce.number().int().min(15).max(90).default(45),
  mode: z.enum(['sketch', 'storyboard', 'hybrid', 'video']).default('sketch'),
  visualStyle: z.string().trim().default('whiteboard'),
  voiceName: z.string().trim().default('Puck'),
  voiceStyle: z.enum(['energetic', 'storytelling', 'suspense', 'calm']).default('energetic'),
  captions: z.boolean().default(true),
  showHookTitle: z.boolean().default(true),
  geminiApiKey: optionalString,
}).refine(
  (data) => Boolean((data.script && data.script.length >= 15) || (data.scenes && data.scenes.length > 0)),
  {
    message: 'Provide either a script (at least 15 characters) or edited storyboard scenes',
    path: ['script'],
  }
);
