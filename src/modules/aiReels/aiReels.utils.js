import { GoogleGenAI } from '@google/genai';
import { env } from '../../config/env.js';
import { AppError } from '../../core/utils/appError.js';
import {
  DEFAULT_BRAND_HANDLE,
  DEFAULT_MOTION_PLAN,
  TECH_ICON_NAMES,
  VALID_ACTION_TYPES,
  VALID_ENTITY_TYPES,
  VALID_HUD_WIDGET_TYPES,
  VALID_ITEM_ACCENTS,
  VALID_SCENE_TYPES,
  VALID_VISUALIZER_TYPES,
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
 * Deterministically detects whether a request is a coding quiz / output challenge reel
 * based on explicit mode/style flags or multiple-choice / quiz patterns in the topic or script.
 * @param {object} [params]
 * @returns {boolean}
 */
export const isCodeChallengeRequest = ({
  mode,
  animationStyle,
  visualStyle,
  topic = '',
  script = '',
  codeChallenge,
} = {}) => {
  if (
    mode === 'code_challenge' ||
    animationStyle === 'code_challenge' ||
    visualStyle === 'code_challenge' ||
    Boolean(codeChallenge)
  ) {
    return true;
  }
  const combined = `${topic}\n${script}`;
  const hasMultipleChoice =
    /\bA\s*[.):]\s*.+[\s\S]*\bB\s*[.):]\s*.+[\s\S]*\bC\s*[.):]\s*/i.test(combined) ||
    /options?\s*[:\-]?\s*A\b.*B\b.*C\b/i.test(combined);
  const hasChallengePhrase =
    /(output\s+kya\s+(aayega|hoga)|will\s+fail\s+here|comment\s+(mein\s+)?(apna\s+)?(answer|a,\s*b,\s*c)|guess\s+the\s+output)/i.test(
      combined
    );
  return hasMultipleChoice || hasChallengePhrase;
};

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

const VISUALIZER_BY_SCENE = {
  hook_card: 'stat_counter',
  architecture_flow: 'architecture_flow',
  layer_stack: 'code_inspector',
  lookup_table: 'live_data_table',
  comparison_split: 'bar_comparison',
  recap_list: 'kinetic_recap',
};

const VALID_TONES = ['ok', 'danger', 'warn', 'info'];

const normalizeTone = (tone, fallback = 'info') =>
  VALID_TONES.includes(tone) ? tone : fallback;

/**
 * Normalizes simulator-specific props (`visualizerData`) cleanly with safe fallbacks.
 */
const normalizeVisualizerData = ({
  visualizerType,
  rawData = {},
  headline,
  takeaway,
  pillTag,
  connectorLabel,
  items = [],
  problemItems,
  solutionItems,
  brandHandle,
}) => {
  const rawBrand = String(brandHandle || '').trim() || env.AI_REELS_BRAND_HANDLE || DEFAULT_BRAND_HANDLE;
  const normalizedBrand = rawBrand.startsWith('@') ? rawBrand : `@${rawBrand}`;
  const followCta = `FOLLOW ${normalizedBrand.toUpperCase()}`;
  const data = rawData && typeof rawData === 'object' ? { ...rawData } : {};

  if (visualizerType === 'architecture_flow') {
    const rawNodes = Array.isArray(data.nodes) ? data.nodes : [];
    const nodes =
      rawNodes.length >= 2
        ? rawNodes.slice(0, 6).map((n, idx) => ({
            id: String(n?.id || `node_${idx + 1}`).trim().slice(0, 32),
            label: String(n?.label || `Node ${idx + 1}`).trim().slice(0, 36),
            subtitle: String(n?.subtitle || '').trim().slice(0, 48),
            icon: TECH_ICON_NAMES.includes(String(n?.icon || '').toLowerCase())
              ? String(n.icon).toLowerCase()
              : 'server',
            ...(n?.iconKey ? { iconKey: String(n.iconKey).trim().slice(0, 40) } : {}),
            badge: String(n?.badge || '').trim().slice(0, 32),
          }))
        : items.slice(0, 4).map((it, idx) => ({
            id: `node_${idx + 1}`,
            label: it.title.slice(0, 36),
            subtitle: it.subtitle.slice(0, 48),
            icon: it.icon || 'server',
            ...(it.iconKey ? { iconKey: String(it.iconKey).trim().slice(0, 40) } : {}),
            badge: it.badge || '',
          }));
    return {
      flowTitle: String(data.flowTitle || headline).trim().slice(0, 60),
      nodes,
      ...(Array.isArray(data.edges) ? { edges: data.edges.slice(0, 8) } : {}),
      responseBadge: String(data.responseBadge || connectorLabel || 'RESOLVED').trim().slice(0, 40),
    };
  }

  if (visualizerType === 'phone_ui') {
    return {
      appTitle: String(data.appTitle || pillTag || 'mobile_app').trim().slice(0, 48),
      screenTitle: String(data.screenTitle || headline || 'Enter OTP').trim().slice(0, 48),
      screenSubtitle: String(data.screenSubtitle || '+91 •••••• 210').trim().slice(0, 64),
      attempts: Array.isArray(data.attempts) && data.attempts.length > 0
        ? data.attempts.slice(0, 4).map((a) => String(a || '').trim().slice(0, 16))
        : ['4812', '9031', '2148'],
      maxAttempts: Math.max(1, Math.min(10, Number(data.maxAttempts) || 3)),
      blockedTitle: String(data.blockedTitle || 'Too many attempts').trim().slice(0, 48),
      blockBadge: String(data.blockBadge || 'LOCKED · 429').trim().slice(0, 32),
      lockTimerLabel: String(data.lockTimerLabel || '30:00').trim().slice(0, 24),
      lockBadge: String(data.lockBadge || 'RATE LIMIT ACTIVE').trim().slice(0, 32),
      threatLabel: String(data.threatLabel || takeaway || '').trim().slice(0, 96),
      threatBadge: String(data.threatBadge || connectorLabel || '').trim().slice(0, 32),
      threatTone: normalizeTone(data.threatTone, 'danger'),
      ...(data.iconKey ? { iconKey: String(data.iconKey).trim().slice(0, 40) } : {}),
    };
  }

  if (visualizerType === 'token_bucket') {
    const requests =
      Array.isArray(data.requests) && data.requests.length > 0
        ? data.requests.slice(0, 5).map((r, idx) => ({
            label: String(r?.label || `req #${idx + 1}`).trim().slice(0, 64),
            allowed: r?.allowed !== false,
          }))
        : Array.isArray(data.lines) && data.lines.length > 0
          ? data.lines.slice(0, 5).map((ln) => ({
              label: String(ln || '').trim().slice(0, 64),
              allowed: !/429|block|reject|drop|exceed|false/i.test(String(ln || '')),
            }))
          : items.slice(0, 4).map((it, idx) => ({
              label: `${it.title}${it.subtitle ? ` · ${it.subtitle}` : ''}`.slice(0, 64),
              allowed: idx < 3 && it.accent !== 'red',
            }));
    return {
      title: String(data.title || headline || 'TOKEN BUCKET').trim().slice(0, 60),
      capacity: Math.max(2, Math.min(8, Number(data.capacity) || 3)),
      refillLabel: String(data.refillLabel || 'REFILL 1 / MIN').trim().slice(0, 40),
      requests,
      statusBadge: String(data.statusBadge || '429 BLOCKED').trim().slice(0, 40),
      footerNote: String(data.footerNote || takeaway || 'HTTP/1.1 429 Too Many Requests').trim().slice(0, 96),
    };
  }

  if (visualizerType === 'sequence_flow') {
    const rawSteps = Array.isArray(data.steps) ? data.steps : [];
    const steps =
      rawSteps.length > 0
        ? rawSteps.slice(0, 5).map((st, idx) => ({
            from: st?.from === 'right' ? 'right' : 'left',
            label: String(st?.label || `Step ${idx + 1}`).trim().slice(0, 48),
            tone: ['request', 'response', 'warn', 'danger', 'purple'].includes(st?.tone)
              ? st.tone
              : st?.from === 'right'
                ? 'response'
                : 'request',
            isHold: Boolean(st?.isHold),
          }))
        : items.slice(0, 4).map((it, idx) => ({
            from: idx % 2 === 1 ? 'right' : 'left',
            label: `${it.title}${it.subtitle ? ` · ${it.subtitle}` : ''}`.slice(0, 48),
            tone: idx % 2 === 1 ? 'response' : 'request',
            isHold: false,
          }));
    return {
      title: String(data.title || headline || 'SEQUENCE TRACE').trim().slice(0, 60),
      leftLabel: String(data.leftLabel || 'CLIENT').trim().slice(0, 28),
      rightLabel: String(data.rightLabel || 'SERVER').trim().slice(0, 28),
      ...(data.leftIconKey ? { leftIconKey: String(data.leftIconKey).trim().slice(0, 40) } : {}),
      ...(data.rightIconKey ? { rightIconKey: String(data.rightIconKey).trim().slice(0, 40) } : {}),
      steps,
      statusBadge: String(data.statusBadge || connectorLabel || `${steps.length} HOPS`).trim().slice(0, 40),
      ...(data.statusTone ? { statusTone: normalizeTone(data.statusTone, 'ok') } : {}),
      ...(data.footerNote ? { footerNote: String(data.footerNote).trim().slice(0, 96) } : {}),
    };
  }

  if (visualizerType === 'cache_ttl') {
    const initialTtlSec = Math.max(5, Math.min(86400, Math.round(Number(data.initialTtlSec) || 300)));
    const midTtlSec = Math.max(
      1,
      Math.min(initialTtlSec - 1, Math.round(Number(data.midTtlSec) || Math.round(initialTtlSec * 0.4)))
    );
    return {
      cacheTitle: String(data.cacheTitle || headline || 'CACHE & TTL STORE').trim().slice(0, 60),
      cacheKey: String(data.cacheKey || items[0]?.title || 'key:session_42').trim().slice(0, 64),
      cacheValue: String(data.cacheValue || items[0]?.subtitle || '142.250.190.46').trim().slice(0, 64),
      initialTtlSec,
      midTtlSec,
      hitLatency: String(data.hitLatency || '2ms').trim().slice(0, 24),
      refreshSource: String(data.refreshSource || 'Origin Server').trim().slice(0, 48),
      ...(data.iconKey ? { iconKey: String(data.iconKey).trim().slice(0, 40) } : {}),
      ...(data.refreshIconKey ? { refreshIconKey: String(data.refreshIconKey).trim().slice(0, 40) } : {}),
    };
  }

  if (visualizerType === 'stat_counter') {
    const startValue = Number.isFinite(Number(data.startValue)) ? Number(data.startValue) : 0;
    const endValue = Number.isFinite(Number(data.endValue)) ? Number(data.endValue) : 10000;
    const totalDots = Math.max(10, Math.min(1000, Math.round(Number(data.totalDots) || 500)));
    const highlightDots = Math.max(1, Math.min(totalDots, Math.round(Number(data.highlightDots) || 50)));
    const impactRows =
      Array.isArray(data.impactRows) && data.impactRows.length > 0
        ? data.impactRows.slice(0, 3).map((r) => ({
            title: String(r?.title || headline).trim().slice(0, 64),
            subtitle: String(r?.subtitle || '').trim().slice(0, 96),
            status: normalizeTone(r?.status, 'danger'),
            badge: String(r?.badge || pillTag).trim().slice(0, 32),
            ...(r?.iconKey ? { iconKey: String(r.iconKey).trim().slice(0, 40) } : {}),
          }))
        : items.slice(0, 2).map((it) => ({
            title: it.title,
            subtitle: it.subtitle,
            status: it.accent === 'red' ? 'danger' : it.accent === 'emerald' ? 'ok' : 'warn',
            badge: it.badge || pillTag,
          }));

    return {
      matrixTitle: String(data.matrixTitle || pillTag).trim().slice(0, 60),
      startValue,
      endValue,
      valuePrefix: String(data.valuePrefix || '').slice(0, 12),
      valueSuffix: String(data.valueSuffix || headline).trim().slice(0, 48),
      highlightDots,
      totalDots,
      gridLabel: String(data.gridLabel || `${highlightDots} / ${totalDots} ACTIVE CAPACITY`).trim().slice(0, 80),
      ...(data.iconKey ? { iconKey: String(data.iconKey).trim().slice(0, 40) } : {}),
      ...(data.statusBadge ? { statusBadge: String(data.statusBadge).trim().slice(0, 48) } : {}),
      ...(data.peakBadge ? { peakBadge: String(data.peakBadge).trim().slice(0, 48) } : {}),
      ...(data.streamBadge ? { streamBadge: String(data.streamBadge).trim().slice(0, 32) } : {}),
      ...(data.statusTone ? { statusTone: normalizeTone(data.statusTone, 'warn') } : {}),
      impactRows,
    };
  }

  if (visualizerType === 'resource_gauge') {
    return {
      nodeTitle: String(data.nodeTitle || items[0]?.title || headline).trim().slice(0, 60),
      nodeSubtitle: String(data.nodeSubtitle || items[0]?.subtitle || takeaway).trim().slice(0, 80),
      unit: String(data.unit || 'QPS').trim().slice(0, 16),
      baselinePct: Math.max(4, Math.min(40, Number(data.baselinePct ?? 12) || 12)),
      spikePct: Math.max(65, Math.min(100, Number(data.spikePct ?? 100) || 100)),
      recoveredPct: Math.max(5, Math.min(45, Number(data.recoveredPct ?? 14) || 14)),
      baselineMetric: String(data.baselineMetric || '420 QPS').trim().slice(0, 32),
      spikeMetric: String(data.spikeMetric || '10,000 QPS').trim().slice(0, 32),
      recoveredMetric: String(data.recoveredMetric || '1,400 QPS').trim().slice(0, 32),
      fixLabel: String(data.fixLabel || takeaway || 'Traffic Shield Active').trim().slice(0, 72),
      ...(data.iconKey ? { iconKey: String(data.iconKey).trim().slice(0, 40) } : {}),
      ...(data.clientIconKey ? { clientIconKey: String(data.clientIconKey).trim().slice(0, 40) } : {}),
      ...(data.fixBadge ? { fixBadge: String(data.fixBadge).trim().slice(0, 48) } : {}),
      ...(data.statusBadge ? { statusBadge: String(data.statusBadge).trim().slice(0, 48) } : {}),
      ...(data.statusTone ? { statusTone: normalizeTone(data.statusTone, 'ok') } : {}),
      recovers: data.recovers !== false,
    };
  }

  if (visualizerType === 'live_data_table') {
    const columns =
      Array.isArray(data.columns) && data.columns.length > 0
        ? data.columns.slice(0, 4).map((c) => String(c || '').trim().slice(0, 28)).filter(Boolean)
        : ['key', 'record', 'state'];
    const rows =
      Array.isArray(data.rows) && data.rows.length > 0
        ? data.rows.slice(0, 5).map((r) => ({
            cells: (Array.isArray(r?.cells) ? r.cells : [])
              .slice(0, columns.length)
              .map((cell) => String(cell ?? '').trim().slice(0, 48)),
            highlight: Boolean(r?.highlight),
            strike: Boolean(r?.strike),
            ...(r?.refArrow ? { refArrow: String(r.refArrow).trim().slice(0, 36) } : {}),
          }))
        : Array.isArray(data.lines) && data.lines.length > 0
          ? data.lines.slice(0, 5).map((ln, idx) => {
              const rawLine = String(ln || '').trim();
              const isDanger = /429|block|reject|err|fail/i.test(rawLine);
              return {
                cells: [String(idx + 1).padStart(2, '0'), rawLine.slice(0, 32), isDanger ? 'BLOCKED' : 'ACTIVE'].slice(0, columns.length),
                highlight: idx === 0 && !isDanger,
                strike: isDanger,
              };
            })
          : items.slice(0, 4).map((it, idx) => ({
              cells: [it.title.slice(0, 24), (it.subtitle || '-').slice(0, 28), it.badge || 'ACTIVE'].slice(
                0,
                columns.length
              ),
              highlight: idx === 0,
              strike: it.accent === 'red',
            }));
    return {
      tableTitle: String(data.tableTitle || `${pillTag.toLowerCase()}.sql`).trim().slice(0, 60),
      columns,
      rows,
      metricBefore: String(data.metricBefore || '').trim().slice(0, 40),
      metricAfter: String(data.metricAfter || '').trim().slice(0, 40),
      ...(data.iconKey ? { iconKey: String(data.iconKey).trim().slice(0, 40) } : {}),
    };
  }

  if (visualizerType === 'node_cluster') {
    const variant = ['rolling_rack', 'blue_green', 'canary_grid'].includes(data.variant)
      ? data.variant
      : 'rolling_rack';
    return {
      variant,
      clusterTitle: String(data.clusterTitle || headline).trim().slice(0, 60),
      oldLabel: String(data.oldLabel || 'v1').trim().slice(0, 24),
      newLabel: String(data.newLabel || 'v2').trim().slice(0, 24),
      nodeCount: Math.max(6, Math.min(100, Math.round(Number(data.nodeCount) || 8))),
    };
  }

  if (visualizerType === 'bar_comparison') {
    const prob = problemItems?.[0] || items[0] || {};
    const sol = solutionItems?.[0] || items[1] || {};
    const rawBefore = Number(data.beforeValue);
    const rawAfter = Number(data.afterValue);
    const beforeValue = Number.isFinite(rawBefore) && rawBefore > 0 ? rawBefore : 100;
    const afterValue = Number.isFinite(rawAfter) && rawAfter > 0 ? rawAfter : 10;
    const metricTitle = String(data.metricTitle || data.chartTitle || 'COMPARISON').trim().slice(0, 60);
    return {
      metricTitle,
      chartTitle: metricTitle,
      beforeLabel: String(data.beforeLabel || prob.title || 'Unoptimized').trim().slice(0, 40),
      beforeValue,
      ...(data.beforeUnit ? { beforeUnit: String(data.beforeUnit).trim().slice(0, 24) } : {}),
      ...(data.beforeDisplay || prob.badge
        ? { beforeDisplay: String(data.beforeDisplay || prob.badge).trim().slice(0, 28) }
        : {}),
      ...(data.beforeIconKey ? { beforeIconKey: String(data.beforeIconKey).trim().slice(0, 40) } : {}),
      afterLabel: String(data.afterLabel || sol.title || 'Optimized').trim().slice(0, 40),
      afterValue,
      ...(data.afterUnit ? { afterUnit: String(data.afterUnit).trim().slice(0, 24) } : {}),
      ...(data.afterDisplay || sol.badge
        ? { afterDisplay: String(data.afterDisplay || sol.badge).trim().slice(0, 28) }
        : {}),
      ...(data.afterIconKey ? { afterIconKey: String(data.afterIconKey).trim().slice(0, 40) } : {}),
      multiplierBadge: String(data.multiplierBadge || connectorLabel || '~10x BETTER').trim().slice(0, 32),
    };
  }

  if (visualizerType === 'interview_dialogue') {
    return {
      interviewerName: String(data.interviewerName || 'INTERVIEWER').trim().slice(0, 32),
      interviewerText: String(data.interviewerText || headline).trim().slice(0, 160),
      candidateName: String(data.candidateName || 'CANDIDATE').trim().slice(0, 32),
      candidateText: String(data.candidateText || items[0]?.subtitle || takeaway).trim().slice(0, 160),
      verdictBadge: String(data.verdictBadge || items[0]?.badge || pillTag).trim().slice(0, 60),
      verdictTone: normalizeTone(data.verdictTone, 'danger'),
    };
  }

  if (visualizerType === 'kinetic_recap') {
    const baseSteps =
      Array.isArray(data.steps) && data.steps.length > 0
        ? data.steps.slice(0, 3).map((s, idx) => ({
            number: String(s?.number || idx + 1).padStart(2, '0').slice(0, 8),
            title: String(s?.title || '').trim().replace(/^\d+[\.)]\s*/, '').slice(0, 72),
            subtitle: String(s?.subtitle || '').trim().slice(0, 100),
            badge: String(s?.badge || 'KEY').trim().slice(0, 32),
            ...(s?.iconKey ? { iconKey: String(s.iconKey).trim().slice(0, 40) } : {}),
          }))
        : items.slice(0, 3).map((it, idx) => ({
            number: String(idx + 1).padStart(2, '0'),
            title: it.title.replace(/^\d+[\.)]\s*/, ''),
            subtitle: it.subtitle,
            badge: it.badge || 'KEY',
          }));

    const fallbackPool = [
      ...items.map((it) => ({
        title: it.title.replace(/^\d+[\.)]\s*/, ''),
        subtitle: it.subtitle,
        badge: it.badge || 'TRACE',
      })),
      ...(takeaway ? [{ title: takeaway, subtitle: '', badge: 'CORE' }] : []),
      { title: headline, subtitle: '', badge: 'KEY' },
    ];

    const steps = [...baseSteps];
    for (const candidate of fallbackPool) {
      if (steps.length >= 3) break;
      const dup = steps.some(
        (st) => st.title.toLowerCase() === String(candidate.title || '').trim().toLowerCase()
      );
      if (!candidate.title || dup) continue;
      steps.push({
        number: String(steps.length + 1).padStart(2, '0'),
        title: String(candidate.title).trim().slice(0, 72),
        subtitle: String(candidate.subtitle || '').trim().slice(0, 100),
        badge: String(candidate.badge || 'KEY').trim().slice(0, 32),
      });
    }

    while (steps.length < 3) {
      steps.push({
        number: String(steps.length + 1).padStart(2, '0'),
        title: steps.length === 1 ? 'Core Failure Guard' : `Follow ${normalizedBrand}`,
        subtitle: steps.length === 1 ? 'Protect latency & state under peak load' : 'Daily system breakdowns',
        badge: steps.length === 1 ? 'TRACE' : 'FLOW',
      });
    }

    const rawCta = String(data.ctaLabel || followCta).trim();
    const ctaLabel = /subscribe/i.test(rawCta) ? followCta : rawCta.slice(0, 40);
    return {
      steps,
      ctaLabel,
      questionText: String(data.questionText || takeaway || '').trim().slice(0, 140),
    };
  }

  // Default: code_inspector
  const lines =
    Array.isArray(data.lines) && data.lines.length > 0
      ? data.lines.slice(0, 7).map((l) => String(l || '').trim().slice(0, 120)).filter(Boolean)
      : items.slice(0, 4).map((it) => `${it.title}: ${it.subtitle || it.badge || 'OK'}`);
  return {
    filename: String(data.filename || `${pillTag.toLowerCase().replace(/\s+/g, '_')}.ts`).trim().slice(0, 48),
    lines: lines.length > 0 ? lines : [headline, takeaway || 'STATUS: ACTIVE'],
    highlightLine: Math.max(0, Math.min(Math.max(0, lines.length - 1), Number(data.highlightLine ?? 0))),
    statusBadge: String(data.statusBadge || connectorLabel || 'EXECUTED').trim().slice(0, 40),
    statusTone: normalizeTone(data.statusTone, 'info'),
  };
};

/**
 * Ensures every scene carries a complete, Remotion-ready `motionPlan` structure
 * including normalized 3-beat `visualizerType` + `visualizerData`, preventing filler tags.
 * @param {object} scene
 * @param {number} sceneIndex
 * @param {number} totalScenes
 * @param {string|null} [prevVisualizerType=null]
 * @returns {object} Normalized motionPlan
 */
export const normalizeMotionPlan = (
  scene = {},
  sceneIndex = 0,
  totalScenes = 1,
  prevVisualizerType = null,
  brandHandle
) => {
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

  let visualizerType = VALID_VISUALIZER_TYPES.includes(rawPlan.visualizerType)
    ? rawPlan.visualizerType
    : VISUALIZER_BY_SCENE[sceneType] || VALID_VISUALIZER_TYPES[sceneIndex % VALID_VISUALIZER_TYPES.length];

  if (visualizerType === prevVisualizerType) {
    const narrationBlob = String(scene.narration || '');
    if (visualizerType === 'code_inspector') {
      visualizerType = /429|token|bucket|limit|block|reject|req/i.test(narrationBlob)
        ? 'token_bucket'
        : 'live_data_table';
    } else if (visualizerType === 'resource_gauge') {
      visualizerType = 'stat_counter';
    } else {
      const nextDistinct = VALID_VISUALIZER_TYPES.find(
        (v) => v !== prevVisualizerType && v !== 'kinetic_recap'
      );
      if (nextDistinct) visualizerType = nextDistinct;
    }
  }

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
      if (sceneType === 'recap_list' || visualizerType === 'kinetic_recap') {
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

  const visualizerData = normalizeVisualizerData({
    visualizerType,
    rawData: rawPlan.visualizerData,
    headline,
    takeaway,
    pillTag,
    connectorLabel,
    items,
    problemItems,
    solutionItems,
    brandHandle,
  });

  return {
    sceneType,
    visualizerType,
    visualizerData,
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
const normalizeTtsBrandHandle = (rawText) =>
  String(rawText || '')
    .replace(/@?traced\.system/gi, 'traced system')
    .replace(/@([a-z0-9_]+)\.([a-z0-9_]+)/gi, '$1 $2')
    .replace(/@([a-z0-9_]+)/gi, '$1')
    .trim();

const normalizeNarrationSpacing = (rawText) =>
  String(rawText || '')
    .replace(/(@?traced\.system)([A-Za-z0-9]+)/gi, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();

export const normalizeStoryboardScenes = (
  rawScenes = [],
  durationSeconds = 45,
  brandHandle
) => {
  const valid = rawScenes.filter((s) => String(s?.narration || '').trim().length > 0);
  const maxAllowedScenes = Math.max(8, Math.min(14, Math.ceil(durationSeconds / 8)));
  const capped = valid.length > maxAllowedScenes ? capStoryboardScenes(valid, maxAllowedScenes) : valid;
  const count = Math.max(1, capped.length);
  let prevVisualizerType = null;

  return capped.map((scene, idx) => {
    const narration = normalizeNarrationSpacing(scene.narration);
    const ttsText = normalizeTtsBrandHandle(scene.ttsText || narration);
    const motionPlan = normalizeMotionPlan(scene, idx, count, prevVisualizerType, brandHandle);
    prevVisualizerType = motionPlan.visualizerType;
    return {
      index: idx + 1,
      narration,
      ttsText,
      targetSeconds: Math.min(
        20,
        Math.max(4, Math.round(Number(scene.targetSeconds) || durationSeconds / count))
      ),
      motionPlan,
    };
  });
};

const DEFAULT_ISO_COLORS = ['#38BDF8', '#F97316', '#10B981', '#A855F7', '#F59E0B', '#EC4899'];

const DEFAULT_FALLBACK_WORLD = [
  { id: 'client_app', type: 'device_screen', label: 'Client App', x: -4.2, z: 2.4, color: '#38BDF8', screenUi: { title: 'Request', subtitle: 'Send Pay', actionLabel: 'SEND', status: 'info' } },
  { id: 'edge_gateway', type: 'server_gate', label: 'API Gateway', x: -0.2, z: 0.4, color: '#F97316' },
  { id: 'rate_bucket', type: 'token_bucket', label: 'Token Bucket', x: 0.4, z: -3.4, color: '#F59E0B' },
  { id: 'core_cluster', type: 'server_cluster', label: 'Core Cluster', x: 4.2, z: 2.0, color: '#10B981' },
];

const normalizeMetricItem = (metric) => {
  if (typeof metric === 'string') {
    const parts = metric.split(':');
    if (parts.length >= 2) {
      return {
        label: parts[0].trim().slice(0, 32),
        value: parts.slice(1).join(':').trim().slice(0, 50),
        status: 'info',
      };
    }
    return { label: '', value: metric.trim().slice(0, 60), status: 'info' };
  }
  return {
    label: String(metric?.label || '').trim().slice(0, 32),
    value: String(metric?.value || '').trim().slice(0, 50),
    status: String(metric?.status || 'info').trim(),
  };
};

/**
 * Ensures 3D world entities sit cleanly separated across [-4..4] x [-4..4] without stacking on top of each other.
 * @param {Array<object>} rawEntities
 * @returns {Array<object>}
 */
const normalizeWorldEntities = (rawEntities = []) => {
  const source = Array.isArray(rawEntities) && rawEntities.length >= 2 ? rawEntities : DEFAULT_FALLBACK_WORLD;
  const placed = [];

  for (let i = 0; i < Math.min(6, source.length); i += 1) {
    const raw = source[i] || {};
    const id = String(raw.id || `node_${i + 1}`)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_') || `node_${i + 1}`;
    const type = VALID_ENTITY_TYPES.includes(String(raw.type || '').toLowerCase())
      ? String(raw.type).toLowerCase()
      : 'server_gate';
    const label = String(raw.label || id).trim().slice(0, 42);
    const color = /^#[0-9A-Fa-f]{6}$/.test(String(raw.color || ''))
      ? raw.color
      : DEFAULT_ISO_COLORS[i % DEFAULT_ISO_COLORS.length];

    let x = Math.max(-5.5, Math.min(5.5, Number.isFinite(Number(raw.x)) ? Number(raw.x) : (i % 2 === 0 ? -3.4 : 3.4)));
    let z = Math.max(-5.5, Math.min(5.5, Number.isFinite(Number(raw.z)) ? Number(raw.z) : (i < 2 ? -2.6 : 2.6)));

    // Keep props spatially separated (min 2.3 units apart) on 14x14 world slab
    for (let tries = 0; tries < placed.length; tries += 1) {
      const other = placed[tries];
      const dx = x - other.x;
      const dz = z - other.z;
      if (Math.hypot(dx, dz) < 2.3) {
        const angle = (i * Math.PI * 2) / Math.max(3, Math.min(6, source.length));
        x = Number((Math.cos(angle) * 3.8).toFixed(2));
        z = Number((Math.sin(angle) * 3.4).toFixed(2));
        break;
      }
    }

    const screenUi =
      raw.screenUi && typeof raw.screenUi === 'object'
        ? {
            title: String(raw.screenUi.title || label).trim().slice(0, 32),
            subtitle: String(raw.screenUi.subtitle || '').trim().slice(0, 48),
            actionLabel: String(raw.screenUi.actionLabel || 'ACTIVE').trim().slice(0, 24),
            status: String(raw.screenUi.status || 'info').trim(),
          }
        : undefined;

    placed.push({ id, type, label, x, z, color, ...(screenUi ? { screenUi } : {}) });
  }

  return placed;
};

const DEFAULT_ZOOM_SEQUENCE = [1.08, 1.55, 1.85, 1.25, 1.72, 1.18];
const DEFAULT_AZIMUTH_SEQUENCE = [-4.0, 6.0, -7.0, 5.0, -5.0, 2.0];

const DEFAULT_WIDGET_BY_ACTION = {
  fill_bucket: 'slot_counter',
  drain_bucket: 'slot_counter',
  move_packet: 'timeline_scrubber',
  route_travel: 'timeline_scrubber',
  gate_block: 'code_inspector',
  shield_lock: 'code_inspector',
  gate_open: 'phone_mockup',
  radar_pulse: 'phone_mockup',
  highlight_entity: 'math_formula',
};

/**
 * Picks a distinct interactive HUD widget type per scene without consecutive repeats.
 * @param {object} params
 * @returns {string}
 */
const resolveHudWidgetType = ({ rawType, actionType, idx, totalCount, prevWidgetType }) => {
  if (VALID_HUD_WIDGET_TYPES.includes(rawType) && rawType !== prevWidgetType) {
    return rawType;
  }

  const candidate =
    idx === totalCount - 1 && totalCount >= 3
      ? 'recap_checklist'
      : DEFAULT_WIDGET_BY_ACTION[actionType] || VALID_HUD_WIDGET_TYPES[idx % VALID_HUD_WIDGET_TYPES.length];

  if (candidate !== prevWidgetType) return candidate;
  const fallback = VALID_HUD_WIDGET_TYPES.find((t) => t !== prevWidgetType);
  return fallback || 'phone_mockup';
};

/**
 * Normalizes one of the 6 upper-frame interactive HUD simulator widgets.
 * @param {object} params
 * @returns {object}
 */
const normalizeHudWidget = ({
  rawWidget = {},
  pillTag,
  hudTitle,
  ensuredMetrics,
  actionType,
  actionData,
  focusedEntity,
  idx,
  totalCount,
  prevWidgetType,
}) => {
  const widget = rawWidget && typeof rawWidget === 'object' ? rawWidget : {};
  const type = resolveHudWidgetType({
    rawType: widget.type,
    actionType,
    idx,
    totalCount,
    prevWidgetType,
  });

  const badge = String(widget.badge || actionData?.badgeText || ensuredMetrics[0]?.value || '')
    .trim()
    .slice(0, 32);

  const base = {
    type,
    pillTag: String(widget.pillTag || pillTag).trim().toUpperCase().slice(0, 32),
    title: String(widget.title || hudTitle).trim().slice(0, 80),
    badge,
  };

  if (type === 'slot_counter') {
    const rawSlots = Array.isArray(widget.slots) ? widget.slots : [];
    if (rawSlots.length >= 2) {
      return {
        ...base,
        slots: rawSlots.slice(0, 6).map((s, sIdx) => ({
          label: String(s?.label ?? sIdx + 1).trim().slice(0, 24) || String(sIdx + 1),
          ok: s?.ok !== false,
        })),
      };
    }
    const total = 5;
    const okCount = Math.max(0, Math.min(total, Math.round((actionData?.fillRatio ?? 0.6) * total)));
    return {
      ...base,
      slots: Array.from({ length: total }, (_, sIdx) => ({
        label: String(sIdx + 1),
        ok: sIdx < okCount,
      })),
    };
  }

  if (type === 'timeline_scrubber') {
    const rawEvents = Array.isArray(widget.events) ? widget.events : [];
    const events =
      rawEvents.length >= 2
        ? rawEvents.slice(0, 5).map((ev, evIdx) => ({
            time: String(ev?.time || `${(evIdx + 1) * 0.4}s`).trim().slice(0, 24),
            label: String(ev?.label || '').trim().slice(0, 48) || `Step ${evIdx + 1}`,
            status: ['ok', 'warn', 'danger', 'info'].includes(ev?.status) ? ev.status : 'info',
          }))
        : ensuredMetrics.slice(0, 3).map((m, evIdx) => ({
            time: `${((evIdx + 1) * 0.5).toFixed(1)}s`,
            label: String(m.value || m.label || `Step ${evIdx + 1}`).slice(0, 48),
            status: ['ok', 'warn', 'danger', 'info'].includes(m.status) ? m.status : 'info',
          }));
    return { ...base, events };
  }

  if (type === 'code_inspector') {
    const rawLines = Array.isArray(widget.codeLines) ? widget.codeLines : [];
    const codeLines =
      rawLines.length >= 1
        ? rawLines.slice(0, 5).map((line) => String(line || '').trim().slice(0, 120)).filter(Boolean)
        : ensuredMetrics.slice(0, 3).map((m) => `${String(m.label || 'STATE').toUpperCase()}: ${m.value}`);
    return { ...base, codeLines };
  }

  if (type === 'math_formula') {
    const rawSteps = Array.isArray(widget.formulaSteps) ? widget.formulaSteps : [];
    const rawPins = Array.isArray(widget.pinDigits) ? widget.pinDigits : [];
    const formulaSteps =
      rawSteps.length >= 1
        ? rawSteps.slice(0, 6).map((st) => String(st || '').trim().slice(0, 48)).filter(Boolean)
        : [
            focusedEntity?.label || 'NODE',
            ensuredMetrics[0]?.value || 'CHECK',
            badge || ensuredMetrics[1]?.value || 'OK',
          ]
            .filter(Boolean)
            .slice(0, 3);
    const pinDigits = rawPins.slice(0, 6).map((p) => String(p || '•').trim().slice(0, 12));
    return {
      ...base,
      formulaSteps,
      ...(pinDigits.length > 0 ? { pinDigits } : {}),
    };
  }

  if (type === 'recap_checklist') {
    const rawList = Array.isArray(widget.checklist) ? widget.checklist : [];
    const checklist =
      rawList.length >= 1
        ? rawList.slice(0, 4).map(normalizeMetricItem).filter((m) => m.label || m.value)
        : ensuredMetrics.slice(0, 4);
    return { ...base, checklist };
  }

  // Default: phone_mockup
  const screenUi = focusedEntity?.screenUi;
  const appStatus = ['ok', 'danger', 'warn', 'info'].includes(widget.appStatus || screenUi?.status)
    ? widget.appStatus || screenUi?.status
    : actionType === 'gate_block'
      ? 'danger'
      : 'ok';

  return {
    ...base,
    appTitle: String(widget.appTitle || screenUi?.title || focusedEntity?.label || 'Live App')
      .trim()
      .slice(0, 48),
    appAmount: String(widget.appAmount || ensuredMetrics[0]?.value || badge || 'ACTIVE')
      .trim()
      .slice(0, 36),
    appStatus,
  };
};

/**
 * Normalizes a 3D Isometric Diorama storyboard response (`worldEntities`, `paths`, and per-scene `dioramaPlan`).
 * @param {object} params
 * @returns {{ worldMap: { worldEntities: Array, paths: Array }, scenes: Array<object> }}
 */
export const normalizeIsometricStoryboard = ({
  rawScenes = [],
  worldEntities: rawEntities = [],
  paths: rawPaths = [],
  durationSeconds = 45,
}) => {
  const worldEntities = normalizeWorldEntities(rawEntities);
  const entityIds = new Set(worldEntities.map((e) => e.id));

  let paths = Array.isArray(rawPaths)
    ? rawPaths
        .filter((p) => entityIds.has(p?.fromId) && entityIds.has(p?.toId) && p.fromId !== p.toId)
        .slice(0, 10)
        .map((p, idx) => ({
          fromId: p.fromId,
          toId: p.toId,
          color: /^#[0-9A-Fa-f]{6}$/.test(String(p.color || ''))
            ? p.color
            : DEFAULT_ISO_COLORS[idx % DEFAULT_ISO_COLORS.length],
        }))
    : [];

  if (paths.length === 0 && worldEntities.length >= 2) {
    paths = worldEntities.slice(0, -1).map((ent, idx) => ({
      fromId: ent.id,
      toId: worldEntities[idx + 1].id,
      color: ent.color || '#38BDF8',
    }));
  }

  const valid = rawScenes.filter((s) => String(s?.narration || '').trim().length > 0);
  const capped = valid.length > 8 ? capStoryboardScenes(valid, 8) : valid;
  const count = Math.max(1, capped.length);
  let prevWidgetType = null;

  const scenes = capped.map((scene, idx) => {
    const narration = String(scene.narration || '').trim();
    const ttsText = normalizeTtsBrandHandle(scene.ttsText || narration);
    const rawPlan = scene.dioramaPlan || {};
    const fallbackEntity = worldEntities[idx % worldEntities.length];

    const focusEntityId = entityIds.has(rawPlan.focusEntityId)
      ? rawPlan.focusEntityId
      : fallbackEntity.id;
    const focusedEntity = worldEntities.find((e) => e.id === focusEntityId) || fallbackEntity;

    const rawZoom = Number(rawPlan.cameraZoom);
    const defaultZoom = DEFAULT_ZOOM_SEQUENCE[idx % DEFAULT_ZOOM_SEQUENCE.length];
    const cameraZoom = Number(
      Math.max(1.05, Math.min(2.15, Number.isFinite(rawZoom) && rawZoom > 0 ? rawZoom : defaultZoom)).toFixed(2)
    );

    const rawAzimuth = Number(rawPlan.azimuthOffset);
    const hasAzimuth =
      rawPlan.azimuthOffset !== undefined &&
      rawPlan.azimuthOffset !== null &&
      Number.isFinite(rawAzimuth);
    const azimuthOffset = Number(
      Math.max(
        -12,
        Math.min(12, hasAzimuth ? rawAzimuth : DEFAULT_AZIMUTH_SEQUENCE[idx % DEFAULT_AZIMUTH_SEQUENCE.length])
      ).toFixed(1)
    );

    const actionType = VALID_ACTION_TYPES.includes(rawPlan.actionType)
      ? rawPlan.actionType
      : idx === 0
        ? 'radar_pulse'
        : paths.length > 0
          ? 'move_packet'
          : 'highlight_entity';

    const fallbackPath = paths.find((p) => p.toId === focusEntityId || p.fromId === focusEntityId) || paths[0];
    const rawData = rawPlan.actionData || {};
    const actionData = {
      fromId: entityIds.has(rawData.fromId) ? rawData.fromId : fallbackPath?.fromId || worldEntities[0].id,
      toId: entityIds.has(rawData.toId) ? rawData.toId : fallbackPath?.toId || focusEntityId,
      fillRatio:
        rawData.fillRatio !== undefined && Number.isFinite(Number(rawData.fillRatio))
          ? Math.max(0, Math.min(1, Number(rawData.fillRatio)))
          : actionType === 'fill_bucket'
            ? 0.85
            : 0.25,
      radius:
        rawData.radius !== undefined && Number.isFinite(Number(rawData.radius))
          ? Math.max(1, Math.min(4, Number(rawData.radius)))
          : 2.5,
      badgeText: String(rawData.badgeText || rawPlan.actionLabel || '').trim().slice(0, 32),
    };

    const rawHud = rawPlan.hudCard || {};
    const rawMetrics = Array.isArray(rawHud.metrics)
      ? rawHud.metrics
      : Array.isArray(rawPlan.hudRows)
        ? rawPlan.hudRows
        : [];
    const metrics = rawMetrics
      .slice(0, 3)
      .map(normalizeMetricItem)
      .filter((m) => m.value || m.label);

    const pillTag = String(rawHud.pillTag || rawPlan.hudBadge || `STAGE ${String(idx + 1).padStart(2, '0')}`)
      .trim()
      .toUpperCase()
      .slice(0, 32);

    const fallbackTitle = narration.split(/\s+/).filter(Boolean).slice(0, 6).join(' ');
    const hudTitle = String(rawHud.title || rawPlan.hudTitle || fallbackTitle).trim().slice(0, 80);

    const statusBarText = String(rawPlan.statusBarText || actionData.badgeText || hudTitle)
      .trim()
      .slice(0, 100);

    const ensuredMetrics =
      metrics.length >= 2
        ? metrics
        : [
            ...(metrics.length > 0
              ? metrics
              : [{ label: 'Node', value: fallbackEntity.label, status: 'info' }]),
            {
              label: actionData.badgeText ? 'Signal' : 'Action',
              value: actionData.badgeText || actionType.replace(/_/g, ' ').toUpperCase(),
              status: actionType === 'gate_block' ? 'danger' : actionType === 'shield_lock' ? 'ok' : 'warn',
            },
          ];

    const hudWidget = normalizeHudWidget({
      rawWidget: rawPlan.hudWidget,
      pillTag,
      hudTitle,
      ensuredMetrics,
      actionType,
      actionData,
      focusedEntity,
      idx,
      totalCount: count,
      prevWidgetType,
    });
    prevWidgetType = hudWidget.type;

    return {
      index: idx + 1,
      narration,
      ttsText,
      targetSeconds: Math.min(
        20,
        Math.max(4, Math.round(Number(scene.targetSeconds) || durationSeconds / count))
      ),
      dioramaPlan: {
        focusEntityId,
        cameraZoom,
        azimuthOffset,
        actionType,
        actionLabel: String(rawPlan.actionLabel || actionData.badgeText || '').trim(),
        actionData,
        hudWidget,
        hudCard: {
          pillTag,
          title: hudTitle,
          metrics: ensuredMetrics,
        },
        statusBarText,
      },
    };
  });

  return {
    worldMap: { worldEntities, paths },
    scenes,
  };
};
