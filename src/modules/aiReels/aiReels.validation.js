import { z } from 'zod';
import {
  AI_REELS_MODES,
  TECH_ICON_NAMES,
  VALID_ACTION_TYPES,
  VALID_ENTITY_TYPES,
  VALID_HUD_WIDGET_TYPES,
  VALID_ITEM_ACCENTS,
  VALID_SCENE_TYPES,
  VISUAL_STYLES,
} from './aiReels.constants.js';

/**
 * @file aiReels.validation.js
 * @description Zod validation schemas for AI Tech Explainer (2D) and Isometric 3D Diorama Reels API endpoints.
 */

const emptyToUndefined = (val) => (val === '' || val === null || val === undefined ? undefined : val);

const optionalString = z.preprocess(
  emptyToUndefined,
  z.string().trim().optional()
);

const visualStyleKeys = Object.keys(VISUAL_STYLES);

const VOICE_STYLE_ENUM = z.enum(['founder_explainer', 'energetic', 'storytelling', 'calm']);
const MODE_ENUM = z.enum([AI_REELS_MODES.TECH_EXPLAINER, AI_REELS_MODES.ISOMETRIC_3D]);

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

const hudMetricSchema = z.union([
  z.string().trim().max(80),
  z.object({
    label: z.string().trim().max(40).optional().default(''),
    value: z.string().trim().max(60).optional().default(''),
    status: optionalString,
  }),
]);

const hudSlotSchema = z.object({
  label: z.string().trim().max(24).optional().default(''),
  ok: z.boolean().default(true),
});

const hudEventSchema = z.object({
  time: z.string().trim().max(24).default(''),
  label: z.string().trim().max(48).default(''),
  status: optionalString,
});

const hudWidgetSchema = z.object({
  type: z.enum(VALID_HUD_WIDGET_TYPES).default('phone_mockup'),
  pillTag: optionalString,
  title: optionalString,
  badge: optionalString,
  slots: z.array(hudSlotSchema).max(8).optional(),
  events: z.array(hudEventSchema).max(6).optional(),
  codeLines: z.array(z.string().max(120)).max(6).optional(),
  formulaSteps: z.array(z.string().max(48)).max(8).optional(),
  pinDigits: z.array(z.string().max(12)).max(6).optional(),
  appTitle: optionalString,
  appStatus: optionalString,
  appAmount: optionalString,
  checklist: z.array(hudMetricSchema).max(5).optional(),
});

export const dioramaPlanSchema = z.object({
  focusEntityId: z.string().trim().min(1).max(40),
  cameraZoom: z.coerce.number().min(0.9).max(2.3).default(1.2),
  azimuthOffset: z.coerce.number().min(-25).max(25).optional().default(0),
  actionType: z.enum(VALID_ACTION_TYPES).default('highlight_entity'),
  actionLabel: optionalString,
  actionData: z
    .object({
      fromId: optionalString,
      toId: optionalString,
      fillRatio: z.coerce.number().min(0).max(1).optional(),
      radius: z.coerce.number().min(0.5).max(6).optional(),
      badgeText: optionalString,
    })
    .optional(),
  hudBadge: optionalString,
  hudTitle: optionalString,
  hudRows: z.array(hudMetricSchema).max(4).optional(),
  hudCard: z
    .object({
      pillTag: optionalString,
      title: optionalString,
      metrics: z.array(hudMetricSchema).max(4).optional().default([]),
    })
    .optional(),
  hudWidget: hudWidgetSchema.optional(),
  statusBarText: z.string().trim().max(120).optional().default(''),
});

export const worldEntitySchema = z.object({
  id: z.string().trim().min(1).max(40),
  type: z.enum(VALID_ENTITY_TYPES).default('server_gate'),
  label: z.string().trim().min(1).max(48),
  x: z.coerce.number().min(-6.5).max(6.5).default(0),
  z: z.coerce.number().min(-6.5).max(6.5).default(0),
  color: optionalString,
  screenUi: z
    .object({
      title: optionalString,
      subtitle: optionalString,
      actionLabel: optionalString,
      status: optionalString,
    })
    .optional(),
});

export const worldPathSchema = z.object({
  fromId: z.string().trim().min(1).max(40),
  toId: z.string().trim().min(1).max(40),
  color: optionalString,
});

export const worldMapSchema = z.object({
  worldEntities: z.array(worldEntitySchema).min(2).max(8).optional().default([]),
  paths: z.array(worldPathSchema).max(12).optional().default([]),
});

export const sceneSchema = z.object({
  index: z.coerce.number().int().min(1).optional(),
  narration: z.string().trim().min(1, 'Scene narration cannot be empty').max(800),
  ttsText: optionalString,
  targetSeconds: z.coerce.number().min(3).max(20).default(8),
  motionPlan: motionPlanSchema.optional(),
  dioramaPlan: dioramaPlanSchema.optional(),
});

export const generateStoryboardSchema = z.object({
  script: z.string().trim().min(15, 'Script must be at least 15 characters').max(15000),
  durationSeconds: z.coerce.number().int().min(20).max(120).default(45),
  language: z.enum(['hinglish', 'hindi', 'english']).default('hinglish'),
  mode: MODE_ENUM.default(AI_REELS_MODES.TECH_EXPLAINER),
  visualStyle: z.enum(visualStyleKeys).default('dark_tech'),
  dioramaEnvironment: z.preprocess(emptyToUndefined, z.string().trim().default('midnight_city')),
  geminiApiKey: optionalString,
});

export const generateReelSchema = z.object({
  script: optionalString,
  title: optionalString,
  hookText: optionalString,
  scenes: z.array(sceneSchema).min(1).max(12).optional(),
  worldMap: worldMapSchema.optional(),
  durationSeconds: z.coerce.number().int().min(20).max(120).default(45),
  language: z.enum(['hinglish', 'hindi', 'english']).default('hinglish'),
  mode: MODE_ENUM.default(AI_REELS_MODES.TECH_EXPLAINER),
  visualStyle: z.enum(visualStyleKeys).default('dark_tech'),
  dioramaEnvironment: z.preprocess(emptyToUndefined, z.string().trim().default('midnight_city')),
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
