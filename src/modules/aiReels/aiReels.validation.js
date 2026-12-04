import { z } from 'zod';
import { env } from '../../config/env.js';
import {
  AI_REELS_MODES,
  DEFAULT_BRAND_HANDLE,
  DEFAULT_VISUAL_STYLE,
  TECH_ICON_NAMES,
  VALID_ACTION_TYPES,
  VALID_ENTITY_TYPES,
  VALID_HUD_WIDGET_TYPES,
  VALID_ITEM_ACCENTS,
  VALID_SCENE_TYPES,
  VALID_VISUALIZER_TYPES,
  VISUAL_STYLES,
} from './aiReels.constants.js';

/**
 * @file aiReels.validation.js
 * @description Zod validation schemas for AI Tech Explainer (2D) and Isometric 3D Diorama Reels API endpoints.
 */

const emptyToUndefined = (val) => {
  if (val === null || val === undefined) return undefined;
  const trimmed = typeof val === 'string' ? val.trim() : val;
  return trimmed === '' ? undefined : trimmed;
};

const optionalString = z.preprocess(
  emptyToUndefined,
  z.string().trim().optional()
);

const visualStyleKeys = Object.keys(VISUAL_STYLES);

const VOICE_STYLE_ENUM = z.enum(['founder_explainer', 'energetic', 'storytelling', 'calm']);
const MODE_ENUM = z.enum([
  AI_REELS_MODES.TECH_EXPLAINER,
  AI_REELS_MODES.ISOMETRIC_3D,
  AI_REELS_MODES.CODE_CHALLENGE,
]);

export const codeChallengeSchema = z.object({
  hookText: z.string().trim().min(1).max(120).default('95% of you will fail here'),
  language: z.string().trim().max(24).default('javascript'),
  codeLines: z.array(z.string().max(120)).min(1).max(10),
  options: z.array(z.string().trim().min(1).max(80)).min(2).max(4),
  ctaText: z.string().trim().max(60).optional().default('COMMENT A, B, C OR D'),
  correctOption: z.string().trim().max(16).optional().default('A'),
  revealAnswer: z.boolean().optional().default(false),
});

const RESOLVED_DEFAULT_BRAND_HANDLE = () => env.AI_REELS_BRAND_HANDLE || DEFAULT_BRAND_HANDLE;

export const generateScriptSchema = z.object({
  topic: z.string().trim().min(3, 'Topic must be at least 3 characters').max(500),
  durationSeconds: z.coerce.number().int().min(15).max(120).default(45),
  language: z.enum(['hinglish', 'hindi', 'english']).default('hinglish'),
  tone: VOICE_STYLE_ENUM.default('founder_explainer'),
  mode: MODE_ENUM.optional().default(AI_REELS_MODES.TECH_EXPLAINER),
  animationStyle: MODE_ENUM.optional(),
  brandHandle: z.preprocess(
    emptyToUndefined,
    z.string().trim().min(1).max(40).default(RESOLVED_DEFAULT_BRAND_HANDLE)
  ),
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
  iconKey: z.string().trim().max(40).optional(),
});

const impactRowSchema = z.object({
  title: z.string().trim().max(64),
  subtitle: z.string().trim().max(96).optional().default(''),
  status: z.enum(['ok', 'danger', 'warn', 'info']).optional().default('danger'),
  badge: z.string().trim().max(32).optional().default(''),
  iconKey: z.string().trim().max(40).optional(),
});

const tableRowSchema = z.object({
  cells: z.array(z.string().trim().max(48)).min(1).max(4),
  highlight: z.boolean().optional().default(false),
  strike: z.boolean().optional().default(false),
  refArrow: z.string().trim().max(36).optional(),
});

const recapStepSchema = z.object({
  number: z.string().trim().max(8).optional(),
  title: z.string().trim().max(72),
  subtitle: z.string().trim().max(100).optional().default(''),
  badge: z.string().trim().max(32).optional().default(''),
  iconKey: z.string().trim().max(40).optional(),
});

const flowNodeSchema = z.object({
  id: z.string().trim().max(32).optional(),
  label: z.string().trim().max(36),
  subtitle: z.string().trim().max(48).optional().default(''),
  icon: z.string().trim().max(24).optional().default('server'),
  iconKey: z.string().trim().max(40).optional(),
  badge: z.string().trim().max(32).optional().default(''),
});

const flowEdgeSchema = z.object({
  fromId: z.string().trim().max(32).optional(),
  toId: z.string().trim().max(32).optional(),
  label: z.string().trim().max(32).optional(),
  type: z.enum(['request', 'response']).optional(),
});

const visualizerDataSchema = z
  .object({
    // stat_counter
    matrixTitle: optionalString,
    startValue: z.coerce.number().optional(),
    endValue: z.coerce.number().optional(),
    valuePrefix: z.string().max(12).optional(),
    valueSuffix: z.string().max(48).optional(),
    highlightDots: z.coerce.number().int().min(1).max(500).optional(),
    totalDots: z.coerce.number().int().min(10).max(1000).optional(),
    gridLabel: z.string().max(80).optional(),
    peakBadge: z.string().max(48).optional(),
    streamBadge: z.string().max(32).optional(),
    impactRows: z.array(impactRowSchema).max(4).optional(),

    // resource_gauge
    nodeTitle: z.string().max(60).optional(),
    nodeSubtitle: z.string().max(80).optional(),
    iconKey: z.string().max(40).optional(),
    clientIconKey: z.string().max(40).optional(),
    unit: z.string().max(16).optional(),
    baselinePct: z.coerce.number().min(0).max(100).optional(),
    spikePct: z.coerce.number().min(0).max(100).optional(),
    recoveredPct: z.coerce.number().min(0).max(100).optional(),
    baselineMetric: z.string().max(32).optional(),
    spikeMetric: z.string().max(32).optional(),
    recoveredMetric: z.string().max(32).optional(),
    fixLabel: z.string().max(72).optional(),
    fixBadge: z.string().max(48).optional(),
    recovers: z.boolean().optional(),

    // live_data_table
    tableTitle: z.string().max(60).optional(),
    columns: z.array(z.string().max(32)).max(4).optional(),
    rows: z.array(tableRowSchema).max(6).optional(),
    metricBefore: z.string().max(40).optional(),
    metricAfter: z.string().max(40).optional(),

    // node_cluster
    variant: z.enum(['rolling_rack', 'blue_green', 'canary_grid']).optional(),
    clusterTitle: z.string().max(60).optional(),
    oldLabel: z.string().max(24).optional(),
    newLabel: z.string().max(24).optional(),
    nodeCount: z.coerce.number().int().min(4).max(100).optional(),

    // bar_comparison
    metricTitle: z.string().max(60).optional(),
    chartTitle: z.string().max(60).optional(),
    beforeLabel: z.string().max(40).optional(),
    beforeValue: z.coerce.number().min(0).optional(),
    beforeUnit: z.string().max(24).optional(),
    beforeDisplay: z.string().max(28).optional(),
    beforeIconKey: z.string().max(40).optional(),
    afterLabel: z.string().max(40).optional(),
    afterValue: z.coerce.number().min(0).optional(),
    afterUnit: z.string().max(24).optional(),
    afterDisplay: z.string().max(28).optional(),
    afterIconKey: z.string().max(40).optional(),
    multiplierBadge: z.string().max(32).optional(),

    // code_inspector
    filename: z.string().max(48).optional(),
    lines: z.array(z.string().max(120)).max(8).optional(),
    highlightLine: z.coerce.number().int().min(0).max(7).optional(),
    statusBadge: z.string().max(40).optional(),
    statusTone: z.enum(['ok', 'danger', 'warn', 'info']).optional(),

    // interview_dialogue
    interviewerName: z.string().max(32).optional(),
    interviewerText: z.string().max(160).optional(),
    candidateName: z.string().max(32).optional(),
    candidateText: z.string().max(160).optional(),
    verdictBadge: z.string().max(60).optional(),
    verdictTone: z.enum(['ok', 'danger', 'warn', 'info']).optional(),

    // kinetic_recap
    steps: z.array(recapStepSchema).max(5).optional(),
    ctaLabel: z.string().max(40).optional(),
    questionText: z.string().max(140).optional(),

    // architecture_flow
    flowTitle: z.string().max(60).optional(),
    nodes: z.array(flowNodeSchema).max(6).optional(),
    edges: z.array(flowEdgeSchema).max(8).optional(),
    responseBadge: z.string().max(40).optional(),

    // phone_ui
    appTitle: z.string().max(48).optional(),
    screenTitle: z.string().max(48).optional(),
    screenSubtitle: z.string().max(64).optional(),
    attempts: z.array(z.string().max(16)).max(4).optional(),
    maxAttempts: z.coerce.number().int().min(1).max(10).optional(),
    blockedTitle: z.string().max(48).optional(),
    blockBadge: z.string().max(32).optional(),
    lockTimerLabel: z.string().max(24).optional(),
    lockBadge: z.string().max(32).optional(),
    threatLabel: z.string().max(96).optional(),
    threatBadge: z.string().max(32).optional(),
    threatTone: z.enum(['ok', 'danger', 'warn', 'info']).optional(),

    // token_bucket
    title: z.string().max(60).optional(),
    capacity: z.coerce.number().int().min(1).max(20).optional(),
    refillLabel: z.string().max(40).optional(),
    requests: z.array(z.object({ label: z.string().max(64), allowed: z.boolean().optional() })).max(6).optional(),

    // sequence_flow
    leftLabel: z.string().max(32).optional(),
    rightLabel: z.string().max(32).optional(),
    leftIconKey: z.string().max(40).optional(),
    rightIconKey: z.string().max(40).optional(),
    footerNote: z.string().max(96).optional(),

    // cache_ttl
    cacheTitle: z.string().max(60).optional(),
    cacheKey: z.string().max(64).optional(),
    cacheValue: z.string().max(64).optional(),
    iconKey: z.string().max(40).optional(),
    refreshIconKey: z.string().max(40).optional(),
    initialTtlSec: z.coerce.number().int().min(5).max(86400).optional(),
    midTtlSec: z.coerce.number().int().min(1).max(86400).optional(),
    hitLatency: z.string().max(24).optional(),
    refreshSource: z.string().max(48).optional(),
  })
  .passthrough();

export const motionPlanSchema = z.object({
  sceneType: z.enum(VALID_SCENE_TYPES).default('architecture_flow'),
  visualizerType: z.enum(VALID_VISUALIZER_TYPES).optional(),
  visualizerData: visualizerDataSchema.optional(),
  pillTag: z.string().trim().min(1).max(40).default('STEP'),
  headline: z.string().trim().min(1).max(120),
  takeaway: z.string().trim().max(140).optional().default(''),
  connectorLabel: z.string().trim().max(40).optional().default(''),
  items: z.array(motionItemSchema).min(1).max(5).optional(),
  problemItems: z.array(motionItemSchema).min(1).max(4).optional(),
  solutionItems: z.array(motionItemSchema).min(1).max(4).optional(),
}).refine(
  (plan) =>
    Boolean(plan.visualizerType && plan.visualizerData) ||
    (Array.isArray(plan.items) && plan.items.length >= 1) ||
    (Array.isArray(plan.problemItems) &&
      plan.problemItems.length >= 1 &&
      Array.isArray(plan.solutionItems) &&
      plan.solutionItems.length >= 1),
  {
    message: 'Motion plan requires visualizerType + visualizerData, items, or problemItems + solutionItems',
    path: ['visualizerType'],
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
  durationSeconds: z.coerce.number().int().min(15).max(120).default(45),
  language: z.enum(['hinglish', 'hindi', 'english']).default('hinglish'),
  mode: MODE_ENUM.default(AI_REELS_MODES.TECH_EXPLAINER),
  animationStyle: MODE_ENUM.optional(),
  visualStyle: z.enum(visualStyleKeys).default(DEFAULT_VISUAL_STYLE),
  dioramaEnvironment: z.preprocess(emptyToUndefined, z.string().trim().default('midnight_city')),
  brandHandle: z.preprocess(
    emptyToUndefined,
    z.string().trim().min(1).max(40).default(RESOLVED_DEFAULT_BRAND_HANDLE)
  ),
  geminiApiKey: optionalString,
});

export const generateReelSchema = z.object({
  script: optionalString,
  title: optionalString,
  hookText: optionalString,
  scenes: z.array(sceneSchema).min(1).max(16).optional(),
  worldMap: worldMapSchema.optional(),
  codeChallenge: codeChallengeSchema.optional(),
  durationSeconds: z.coerce.number().int().min(15).max(120).default(45),
  language: z.enum(['hinglish', 'hindi', 'english']).default('hinglish'),
  mode: MODE_ENUM.default(AI_REELS_MODES.TECH_EXPLAINER),
  animationStyle: MODE_ENUM.optional(),
  visualStyle: z.enum(visualStyleKeys).default(DEFAULT_VISUAL_STYLE),
  dioramaEnvironment: z.preprocess(emptyToUndefined, z.string().trim().default('midnight_city')),
  voiceName: z.string().trim().default('Charon'),
  voiceStyle: VOICE_STYLE_ENUM.default('founder_explainer'),
  brandHandle: z.preprocess(
    emptyToUndefined,
    z.string().trim().min(1).max(40).default(RESOLVED_DEFAULT_BRAND_HANDLE)
  ),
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
