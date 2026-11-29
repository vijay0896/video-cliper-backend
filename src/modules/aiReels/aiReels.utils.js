import { GoogleGenAI } from '@google/genai';
import { env } from '../../config/env.js';
import { AppError } from '../../core/utils/appError.js';
import {
  DEFAULT_MOTION_PLAN,
  TECH_ICON_NAMES,
  VALID_ITEM_ACCENTS,
  VALID_SCENE_TYPES,
} from './aiReels.constants.js';

/**
 * @file aiReels.utils.js
 * @description Lightweight Gemini text client factory and storyboard normalization helpers for Free-Tier Tech Explainer Reels.
 */

const ACCENT_CYCLE = ['cyan', 'amber', 'emerald', 'violet'];
const ICON_CYCLE = ['laptop', 'server', 'database', 'shield', 'rocket', 'cpu'];

/**
 * Creates both v1 (text) and v1beta (Gemini TTS Interactions) GoogleGenAI clients.
 * @param {string} [customApiKey]
 * @returns {{ ai: GoogleGenAI, aiBeta: GoogleGenAI }}
 */
export const createAiReelsClients = (customApiKey) => {
  const apiKey = customApiKey || env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new AppError('Google Gemini API Key is required for AI Reels generation', 400, 'GEMINI_KEY_MISSING');
  }
  return {
    ai: new GoogleGenAI({ apiKey }),
    aiBeta: new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: { apiVersion: 'v1beta' },
    }),
  };
};

/**
 * Normalizes an individual motion node item into a valid, safe visual card item.
 * @param {object} [item]
 * @param {number} idx
 * @param {string} [forcedAccent]
 * @returns {{ title: string, subtitle: string, badge: string, accent: string, icon: string }}
 */
const normalizeMotionItem = (item = {}, idx = 0, forcedAccent = null) => {
  const title = String(item.title || item.label || `Step ${idx + 1}`).trim().slice(0, 60);
  const subtitle = String(item.subtitle || item.sublabel || '').trim().slice(0, 90);
  const badge = String(item.badge || '').trim().slice(0, 28);
  const rawAccent = String(forcedAccent || item.accent || item.color || '').toLowerCase().trim();
  const accent = VALID_ITEM_ACCENTS.includes(rawAccent)
    ? rawAccent
    : ACCENT_CYCLE[idx % ACCENT_CYCLE.length];

  const rawIcon = String(item.icon || '').toLowerCase().trim();
  const icon = TECH_ICON_NAMES.includes(rawIcon)
    ? rawIcon
    : ICON_CYCLE[idx % ICON_CYCLE.length];

  return { title, subtitle, badge, accent, icon };
};

/**
 * Deduplicates items by case-insensitive normalized title to prevent repeated cards across split comparisons.
 * @param {Array<object>} list
 * @returns {Array<object>}
 */
const deduplicateItemsByTitle = (list = []) => {
  const seen = new Set();
  return list.filter((item) => {
    const key = String(item.title || '').toLowerCase().trim();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

/**
 * Ensures every scene carries a complete, Remotion-ready `motionPlan` structure,
 * including non-overlapping `problemItems` and `solutionItems` on `comparison_split` scenes.
 * @param {object} scene
 * @param {number} sceneIndex
 * @param {number} totalScenes
 * @returns {object} Normalized motionPlan
 */
export const normalizeMotionPlan = (scene = {}, sceneIndex = 0, totalScenes = 1) => {
  const rawPlan = scene.motionPlan || {};
  const fallbackSceneType =
    sceneIndex === 0
      ? 'hook_card'
      : sceneIndex === totalScenes - 1
        ? 'recap_list'
        : VALID_SCENE_TYPES[(sceneIndex % (VALID_SCENE_TYPES.length - 2)) + 1];

  const sceneType = VALID_SCENE_TYPES.includes(rawPlan.sceneType)
    ? rawPlan.sceneType
    : fallbackSceneType;

  const defaultPill =
    sceneType === 'hook_card'
      ? 'HOOK'
      : sceneType === 'recap_list'
        ? 'KEY TAKEAWAYS'
        : `STEP ${String(sceneIndex + 1).padStart(2, '0')}`;

  const pillTag = String(rawPlan.pillTag || defaultPill).trim().toUpperCase().slice(0, 32);

  const fallbackHeadline = String(scene.narration || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 6)
    .join(' ');

  const headline = String(rawPlan.headline || fallbackHeadline || DEFAULT_MOTION_PLAN.headline)
    .trim()
    .slice(0, 120);

  const takeaway = String(rawPlan.takeaway || '').trim().slice(0, 140);
  const connectorLabel = String(rawPlan.connectorLabel || 'FLOWS TO').trim().toUpperCase().slice(0, 32);

  const rawItems = Array.isArray(rawPlan.items) ? rawPlan.items : [];
  let items = deduplicateItemsByTitle(rawItems.slice(0, 5).map((item, idx) => normalizeMotionItem(item, idx)));

  let problemItems;
  let solutionItems;

  if (sceneType === 'comparison_split') {
    const rawProblems = Array.isArray(rawPlan.problemItems) ? rawPlan.problemItems : [];
    const rawSolutions = Array.isArray(rawPlan.solutionItems) ? rawPlan.solutionItems : [];

    if (rawProblems.length > 0 && rawSolutions.length > 0) {
      problemItems = deduplicateItemsByTitle(
        rawProblems.slice(0, 3).map((item, idx) => normalizeMotionItem(item, idx, 'red'))
      );
      const problemTitles = new Set(problemItems.map((it) => it.title.toLowerCase()));
      solutionItems = deduplicateItemsByTitle(
        rawSolutions.slice(0, 3).map((item, idx) => normalizeMotionItem(item, idx, 'emerald'))
      ).filter((it) => !problemTitles.has(it.title.toLowerCase()));
    }

    if (!problemItems?.length || !solutionItems?.length) {
      const redPool = items.filter((it) => it.accent === 'red');
      const nonRedPool = items.filter((it) => it.accent !== 'red');

      if (redPool.length > 0 && nonRedPool.length > 0) {
        problemItems = redPool.slice(0, 3);
        solutionItems = nonRedPool.slice(0, 3);
      } else {
        const mid = Math.max(1, Math.floor(items.length / 2));
        problemItems = items.slice(0, mid).map((it, i) => normalizeMotionItem(it, i, 'red'));
        solutionItems = items.slice(mid).map((it, i) => normalizeMotionItem(it, i, 'emerald'));
      }
    }

    if (!solutionItems.length) {
      solutionItems = [
        normalizeMotionItem(
          { title: 'Scalable Architecture', subtitle: 'Handles spike with zero bottleneck', badge: 'FAST', icon: 'check' },
          0,
          'emerald'
        ),
      ];
    }
    if (!problemItems.length) {
      problemItems = [
        normalizeMotionItem(
          { title: 'Single Node Bottleneck', subtitle: 'Queue buildup & slow retries', badge: 'SLOW', icon: 'warning' },
          0,
          'red'
        ),
      ];
    }

    items = [...problemItems, ...solutionItems].slice(0, 5);
  }

  if (items.length < 2) {
    items = [
      ...items,
      ...DEFAULT_MOTION_PLAN.items.slice(0, 2 - items.length).map((item, i) => normalizeMotionItem(item, items.length + i)),
    ];
  }

  return {
    sceneType,
    pillTag,
    headline,
    takeaway,
    connectorLabel,
    items,
    ...(problemItems ? { problemItems, solutionItems } : {}),
  };
};

/**
 * Normalizes an array of storyboard scenes (narration, phonetic ttsText, duration clamping, and motionPlan hydration).
 * @param {Array<object>} rawScenes
 * @param {number} [durationSeconds=45]
 * @returns {Array<object>}
 */
export const normalizeStoryboardScenes = (rawScenes = [], durationSeconds = 45) => {
  const count = Math.max(1, rawScenes.length);
  return rawScenes
    .map((scene, idx) => {
      const narration = String(scene.narration || '').trim();
      const ttsText = String(scene.ttsText || narration).trim();
      return {
        index: idx + 1,
        narration,
        ttsText,
        targetSeconds: Math.min(20, Math.max(3, Math.round(Number(scene.targetSeconds) || durationSeconds / count))),
        motionPlan: normalizeMotionPlan(scene, idx, count),
      };
    })
    .filter((s) => s.narration.length > 0);
};
