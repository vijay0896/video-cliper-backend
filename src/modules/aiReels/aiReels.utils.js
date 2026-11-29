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
 * @description Gemini client factory and contextual Remotion storyboard normalizer (zero hardcoded dummy leak).
 */

const ACCENT_CYCLE = ['cyan', 'amber', 'emerald', 'violet'];
const ICON_CYCLE = ['mobile', 'server', 'database', 'shield', 'cpu', 'rocket'];
const BANNED_PILL_TAGS = new Set(['FINIS', 'THE END', 'OUTRO', 'END', 'CONCLUSION', 'DONE']);
const DUMMY_ITEM_RE = /^(client request|https payload sent)$/i;

/**
 * Creates both v1 (text) and v1beta (Gemini TTS Interactions) GoogleGenAI clients.
 * @param {string} [customApiKey]
 * @returns {{ ai: GoogleGenAI, aiBeta: GoogleGenAI }}
 */
export const createAiReelsClients = (customApiKey) => {
  const apiKey = customApiKey || env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new AppError(
      'Google Gemini API Key is required for AI Reels generation',
      400,
      'GEMINI_KEY_MISSING'
    );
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
 * Filters out legacy dummy filler items so empty slots fall back strictly to scene context.
 * @param {object} [item]
 * @param {number} idx
 * @param {string} [forcedAccent]
 * @returns {{ title: string, subtitle: string, badge: string, accent: string, icon: string }}
 */
const normalizeMotionItem = (item = {}, idx = 0, forcedAccent = null) => {
  const title = String(item.title || item.label || `Stage ${idx + 1}`).trim().slice(0, 60);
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
 * Deduplicates items by case-insensitive normalized title and drops legacy placeholder items.
 * @param {Array<object>} list
 * @returns {Array<object>}
 */
const deduplicateItemsByTitle = (list = []) => {
  const seen = new Set();
  return list.filter((item) => {
    const key = String(item.title || '').toLowerCase().trim();
    if (!key || DUMMY_ITEM_RE.test(key) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

/**
 * Derives clean contextual visual cards strictly from the scene's own headline, takeaway, and narration
 * whenever Gemini omits items (never injects unrelated dummy cards like "Client Request" or "[EDGE]").
 * @param {object} params
 * @returns {Array<object>}
 */
const deriveContextualItems = ({ scene, headline, takeaway, sceneType, pillTag }) => {
  const derived = [];

  if (headline) {
    derived.push(
      normalizeMotionItem(
        {
          title: headline,
          subtitle: takeaway || String(scene.narration || '').slice(0, 88),
          badge: pillTag,
          accent: sceneType === 'recap_list' ? 'emerald' : 'cyan',
          icon: sceneType === 'recap_list' ? 'check' : 'cpu',
        },
        0
      )
    );
  }

  const clauses = String(scene.narration || '')
    .split(/[.;!?—–]+/)
    .map((part) => part.trim())
    .filter((part) => part.length >= 8);

  if (derived.length === 0 && clauses.length > 0) {
    derived.push(
      normalizeMotionItem(
        {
          title: clauses[0].slice(0, 56),
          subtitle: clauses[1] ? clauses[1].slice(0, 88) : takeaway,
          badge: pillTag,
          accent: 'cyan',
          icon: 'server',
        },
        0
      )
    );
  } else if (takeaway && derived.length === 1 && takeaway.toLowerCase() !== headline.toLowerCase()) {
    derived.push(
      normalizeMotionItem(
        {
          title: takeaway.slice(0, 58),
          subtitle: clauses[clauses.length - 1]?.slice(0, 88) || '',
          badge: sceneType === 'recap_list' ? 'KEY' : 'FLOW',
          accent: sceneType === 'recap_list' ? 'amber' : 'emerald',
          icon: sceneType === 'recap_list' ? 'rocket' : 'check',
        },
        1
      )
    );
  }

  return derived.length > 0
    ? derived
    : [
        normalizeMotionItem(
          {
            title: headline || DEFAULT_MOTION_PLAN.headline,
            subtitle: takeaway || DEFAULT_MOTION_PLAN.takeaway,
            badge: pillTag,
            accent: 'cyan',
            icon: 'cpu',
          },
          0
        ),
      ];
};

/**
 * Ensures every scene carries a complete, Remotion-ready `motionPlan` structure,
 * preventing filler tags ("FINIS") and unrelated networking fallback items.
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
      ? 'REAL SCENARIO'
      : sceneType === 'recap_list'
        ? 'INTERVIEW RECAP'
        : sceneType === 'comparison_split'
          ? 'THE BOTTLENECK'
          : `STEP ${String(sceneIndex).padStart(2, '0')}`;

  const rawPill = String(rawPlan.pillTag || defaultPill).trim().toUpperCase().slice(0, 32);
  const pillTag = BANNED_PILL_TAGS.has(rawPill) ? defaultPill : rawPill;

  const fallbackHeadline = String(scene.narration || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 6)
    .join(' ');

  const headline = String(rawPlan.headline || fallbackHeadline || DEFAULT_MOTION_PLAN.headline)
    .trim()
    .slice(0, 120);

  const takeaway = String(rawPlan.takeaway || '').trim().slice(0, 140);
  const connectorLabel = String(rawPlan.connectorLabel || 'ROUTES TO')
    .trim()
    .toUpperCase()
    .slice(0, 32);

  const rawItems = Array.isArray(rawPlan.items) ? rawPlan.items : [];
  let items = deduplicateItemsByTitle(
    rawItems.slice(0, 5).map((item, idx) => {
      const normalized = normalizeMotionItem(item, idx);
      if (sceneType === 'recap_list') {
        normalized.title = normalized.title.replace(/^\d+[\.)]\s*/, '');
      }
      return normalized;
    })
  );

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

    if (!problemItems.length) {
      problemItems = [
        normalizeMotionItem(
          { title: `${headline} Bottleneck`, subtitle: 'Unoptimized direct path', badge: 'SLOW', icon: 'warning' },
          0,
          'red'
        ),
      ];
    }
    if (!solutionItems.length) {
      solutionItems = [
        normalizeMotionItem(
          { title: takeaway || `${headline} Fix`, subtitle: 'Decoupled production path', badge: 'FAST', icon: 'check' },
          0,
          'emerald'
        ),
      ];
    }

    items = [...problemItems, ...solutionItems].slice(0, 5);
  } else if (items.length === 0) {
    items = deriveContextualItems({ scene, headline, takeaway, sceneType, pillTag });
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
 * Merges adjacent middle scenes when an LLM overshoots the 8-scene cap so audio/captions remain complete
 * while keeping pacing around 6-8 meaty scenes (~7-9s each) and preserving the final recap_list scene.
 * @param {Array<object>} scenes
 * @param {number} [maxScenes=8]
 * @returns {Array<object>}
 */
const capStoryboardScenes = (scenes, maxScenes = 8) => {
  const merged = scenes.map((s) => ({ ...s }));
  while (merged.length > maxScenes && merged.length >= 3) {
    // Prefer merging the second-to-last middle pair so hook (index 0) and recap (last) stay distinct
    const mergeIdx = Math.max(1, merged.length - 3);
    const current = merged[mergeIdx];
    const next = merged[mergeIdx + 1];
    merged[mergeIdx] = {
      ...current,
      narration: `${String(current.narration || '').trim()} ${String(next.narration || '').trim()}`.trim(),
      ttsText: `${String(current.ttsText || current.narration || '').trim()} ${String(next.ttsText || next.narration || '').trim()}`.trim(),
      targetSeconds: Math.min(20, (Number(current.targetSeconds) || 7) + (Number(next.targetSeconds) || 6)),
    };
    merged.splice(mergeIdx + 1, 1);
  }
  return merged;
};

/**
 * Normalizes an array of storyboard scenes (narration, phonetic ttsText, duration clamping, and motionPlan hydration).
 * Caps scene list cleanly to max 8 scenes without dropping narration text.
 * @param {Array<object>} rawScenes
 * @param {number} [durationSeconds=45]
 * @returns {Array<object>}
 */
export const normalizeStoryboardScenes = (rawScenes = [], durationSeconds = 45) => {
  const valid = rawScenes.filter((s) => String(s?.narration || '').trim().length > 0);
  const capped = valid.length > 8 ? capStoryboardScenes(valid, 8) : valid;
  const count = Math.max(1, capped.length);
  return capped.map((scene, idx) => {
    const narration = String(scene.narration || '').trim();
    const ttsText = String(scene.ttsText || narration).trim();
    return {
      index: idx + 1,
      narration,
      ttsText,
      targetSeconds: Math.min(
        20,
        Math.max(4, Math.round(Number(scene.targetSeconds) || durationSeconds / count))
      ),
      motionPlan: normalizeMotionPlan(scene, idx, count),
    };
  });
};
