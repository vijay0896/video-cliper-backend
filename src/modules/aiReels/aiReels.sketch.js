import fs from 'fs';
import path from 'path';
import { execa } from 'execa';
import { escapeHtml, wrapTextLines } from '../render/render.html.js';
import { rasterizeSvgToPng, getVideoEncoderArgs, cleanupFiles } from '../render/render.utils.js';

/**
 * @file src/modules/aiReels/aiReels.sketch.js
 * @description 100% Free-Tier Animated Whiteboard / Notebook Sketch Explainer Renderer.
 * Generates progressive hand-drawn SVG diagram stages (draw-on wipe transitions via FFmpeg xfade)
 * paired with Gemini 3.8 TTS audio and synchronized captions.
 */

export const SKETCH_PALETTES = {
  whiteboard: {
    bg: '#FAF6EE',
    grid: '#E6DFD1',
    ink: '#1C2331',
    mutedInk: '#4B5565',
    cardBg: '#FFFFFF',
    accentOrange: '#F97316',
    accentTeal: '#0D9488',
    accentYellow: '#FACC15',
    accentBlue: '#2563EB',
    accentRed: '#DC2626',
    highlighter: 'rgba(250, 204, 21, 0.42)',
    captionBg: 'rgba(28, 35, 49, 0.92)',
    captionText: '#FFE066',
  },
  blueprint: {
    bg: '#0B1320',
    grid: '#18263C',
    ink: '#F1F5F9',
    mutedInk: '#94A3B8',
    cardBg: '#131F33',
    accentOrange: '#FB923C',
    accentTeal: '#2DD4BF',
    accentYellow: '#FDE047',
    accentBlue: '#38BDF8',
    accentRed: '#F87171',
    highlighter: 'rgba(56, 189, 248, 0.25)',
    captionBg: 'rgba(15, 23, 42, 0.92)',
    captionText: '#38BDF8',
  },
  comic: {
    bg: '#FFFBEB',
    grid: '#FDE68A',
    ink: '#18181B',
    mutedInk: '#52525B',
    cardBg: '#FFFFFF',
    accentOrange: '#EA580C',
    accentTeal: '#0F766E',
    accentYellow: '#FACC15',
    accentBlue: '#4F46E5',
    accentRed: '#E11D48',
    highlighter: 'rgba(251, 146, 60, 0.32)',
    captionBg: 'rgba(24, 24, 27, 0.94)',
    captionText: '#FDE047',
  },
};

export const resolveSketchPalette = (visualStyle = 'whiteboard') => {
  if (visualStyle === 'dark_doc' || visualStyle === 'cyberpunk' || visualStyle === 'blueprint') {
    return SKETCH_PALETTES.blueprint;
  }
  if (visualStyle === 'anime' || visualStyle === 'pixar_3d') {
    return SKETCH_PALETTES.comic;
  }
  return SKETCH_PALETTES.whiteboard;
};

/**
 * Hand-drawn vector sketch icon library (drawn on a 0..100 viewBox).
 * Clean double-feel rounded strokes so diagrams look crisp and human-sketched.
 */
const SKETCH_ICON_PATHS = {
  laptop: (ink, fill) => `
    <rect x="14" y="18" width="72" height="48" rx="6" fill="${fill}" stroke="${ink}" stroke-width="4.5"/>
    <rect x="22" y="25" width="56" height="33" rx="2" fill="none" stroke="${ink}" stroke-width="2.5"/>
    <path d="M 8 68 L 92 68 L 86 80 L 14 80 Z" fill="${fill}" stroke="${ink}" stroke-width="4.5" stroke-linejoin="round"/>
    <line x1="40" y1="74" x2="60" y2="74" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>
  `,
  server: (ink, fill) => `
    <rect x="20" y="12" width="60" height="22" rx="5" fill="${fill}" stroke="${ink}" stroke-width="4.2"/>
    <rect x="20" y="39" width="60" height="22" rx="5" fill="${fill}" stroke="${ink}" stroke-width="4.2"/>
    <rect x="20" y="66" width="60" height="22" rx="5" fill="${fill}" stroke="${ink}" stroke-width="4.2"/>
    <circle cx="32" cy="23" r="3.5" fill="${ink}"/><circle cx="32" cy="50" r="3.5" fill="${ink}"/><circle cx="32" cy="77" r="3.5" fill="${ink}"/>
    <line x1="45" y1="23" x2="68" y2="23" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>
    <line x1="45" y1="50" x2="68" y2="50" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>
    <line x1="45" y1="77" x2="68" y2="77" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>
  `,
  envelope: (ink, fill) => `
    <path d="M 12 26 Q 50 23 88 26 L 88 76 Q 50 79 12 76 Z" fill="${fill}" stroke="${ink}" stroke-width="4.5" stroke-linejoin="round"/>
    <path d="M 14 28 L 50 56 L 86 28" fill="none" stroke="${ink}" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
    <line x1="14" y1="74" x2="36" y2="50" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>
    <line x1="86" y1="74" x2="64" y2="50" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>
  `,
  packet: (ink, fill) => `
    <polygon points="50,12 86,30 86,70 50,88 14,70 14,30" fill="${fill}" stroke="${ink}" stroke-width="4.5" stroke-linejoin="round"/>
    <polyline points="14,30 50,48 86,30" fill="none" stroke="${ink}" stroke-width="4" stroke-linejoin="round"/>
    <line x1="50" y1="48" x2="50" y2="88" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>
    <text x="50" y="34" font-family="sans-serif" font-weight="900" font-size="14" fill="${ink}" text-anchor="middle">#1</text>
  `,
  person: (ink, fill) => `
    <circle cx="50" cy="28" r="16" fill="${fill}" stroke="${ink}" stroke-width="4.5"/>
    <path d="M 22 86 C 22 60 34 52 50 52 C 66 52 78 60 78 86 Z" fill="${fill}" stroke="${ink}" stroke-width="4.5" stroke-linejoin="round"/>
    <circle cx="44" cy="26" r="2.2" fill="${ink}"/><circle cx="56" cy="26" r="2.2" fill="${ink}"/>
    <path d="M 43 34 Q 50 39 57 34" fill="none" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>
  `,
  shield: (ink, fill) => `
    <path d="M 50 12 L 82 24 L 80 54 C 78 72 64 83 50 90 C 36 83 22 72 20 54 L 18 24 Z" fill="${fill}" stroke="${ink}" stroke-width="4.5" stroke-linejoin="round"/>
    <polyline points="35,51 46,62 67,39" fill="none" stroke="${ink}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  lock: (ink, fill) => `
    <path d="M 32 42 L 32 28 C 32 16 68 16 68 28 L 68 42" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round"/>
    <rect x="22" y="42" width="56" height="44" rx="8" fill="${fill}" stroke="${ink}" stroke-width="4.5"/>
    <circle cx="50" cy="60" r="6" fill="${ink}"/>
    <line x1="50" y1="64" x2="50" y2="75" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>
  `,
  cloud: (ink, fill) => `
    <path d="M 26 74 L 74 74 C 85 74 90 64 87 54 C 85 47 78 44 73 44 C 71 27 55 20 42 26 C 34 30 30 37 29 44 C 19 45 12 53 14 63 C 15 69 20 74 26 74 Z" fill="${fill}" stroke="${ink}" stroke-width="4.5" stroke-linejoin="round"/>
  `,
  globe: (ink, fill) => `
    <circle cx="50" cy="50" r="36" fill="${fill}" stroke="${ink}" stroke-width="4.5"/>
    <ellipse cx="50" cy="50" rx="17" ry="36" fill="none" stroke="${ink}" stroke-width="3"/>
    <line x1="14" y1="50" x2="86" y2="50" stroke="${ink}" stroke-width="3"/>
    <path d="M 22 30 Q 50 38 78 30" fill="none" stroke="${ink}" stroke-width="2.5"/>
    <path d="M 22 70 Q 50 62 78 70" fill="none" stroke="${ink}" stroke-width="2.5"/>
  `,
  bank: (ink, fill) => `
    <polygon points="50,12 88,32 12,32" fill="${fill}" stroke="${ink}" stroke-width="4.5" stroke-linejoin="round"/>
    <rect x="16" y="76" width="68" height="10" rx="2" fill="${fill}" stroke="${ink}" stroke-width="4"/>
    <line x1="26" y1="34" x2="26" y2="75" stroke="${ink}" stroke-width="5"/>
    <line x1="42" y1="34" x2="42" y2="75" stroke="${ink}" stroke-width="5"/>
    <line x1="58" y1="34" x2="58" y2="75" stroke="${ink}" stroke-width="5"/>
    <line x1="74" y1="34" x2="74" y2="75" stroke="${ink}" stroke-width="5"/>
  `,
  rocket: (ink, fill) => `
    <path d="M 50 10 C 66 26 70 46 66 66 L 34 66 C 30 46 34 26 50 10 Z" fill="${fill}" stroke="${ink}" stroke-width="4.5" stroke-linejoin="round"/>
    <path d="M 34 52 L 18 68 L 32 72 Z" fill="${fill}" stroke="${ink}" stroke-width="4"/>
    <path d="M 66 52 L 82 68 L 68 72 Z" fill="${fill}" stroke="${ink}" stroke-width="4"/>
    <circle cx="50" cy="38" r="7" fill="none" stroke="${ink}" stroke-width="3.5"/>
    <path d="M 42 70 Q 50 92 58 70" fill="none" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>
  `,
  lightbulb: (ink, fill) => `
    <path d="M 50 14 C 32 14 22 28 24 44 C 25 53 33 59 36 66 L 64 66 C 67 59 75 53 76 44 C 78 28 68 14 50 14 Z" fill="${fill}" stroke="${ink}" stroke-width="4.5"/>
    <line x1="38" y1="74" x2="62" y2="74" stroke="${ink}" stroke-width="4.5" stroke-linecap="round"/>
    <line x1="41" y1="82" x2="59" y2="82" stroke="${ink}" stroke-width="4.5" stroke-linecap="round"/>
    <line x1="50" y1="4" x2="50" y2="9" stroke="${ink}" stroke-width="3.5" stroke-linecap="round"/>
    <line x1="12" y1="36" x2="17" y2="38" stroke="${ink}" stroke-width="3.5" stroke-linecap="round"/>
    <line x1="88" y1="36" x2="83" y2="38" stroke="${ink}" stroke-width="3.5" stroke-linecap="round"/>
  `,
  warning: (ink, fill) => `
    <polygon points="50,14 88,82 12,82" fill="${fill}" stroke="${ink}" stroke-width="4.5" stroke-linejoin="round"/>
    <line x1="50" y1="38" x2="50" y2="60" stroke="${ink}" stroke-width="5.5" stroke-linecap="round"/>
    <circle cx="50" cy="71" r="3.5" fill="${ink}"/>
  `,
  check: (ink, fill) => `
    <circle cx="50" cy="50" r="36" fill="${fill}" stroke="${ink}" stroke-width="4.5"/>
    <polyline points="31,51 44,64 70,35" fill="none" stroke="${ink}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  chart: (ink, fill) => `
    <rect x="14" y="16" width="72" height="68" rx="6" fill="${fill}" stroke="${ink}" stroke-width="4"/>
    <polyline points="24,66 42,46 58,54 78,28" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <polyline points="68,28 78,28 78,38" fill="none" stroke="${ink}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  phone: (ink, fill) => `
    <rect x="28" y="10" width="44" height="80" rx="8" fill="${fill}" stroke="${ink}" stroke-width="4.5"/>
    <line x1="42" y1="18" x2="58" y2="18" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>
    <circle cx="50" cy="80" r="3.5" fill="${ink}"/>
  `,
  handshake: (ink, fill) => `
    <rect x="12" y="34" width="32" height="28" rx="6" fill="${fill}" stroke="${ink}" stroke-width="4.2"/>
    <rect x="56" y="34" width="32" height="28" rx="6" fill="${fill}" stroke="${ink}" stroke-width="4.2"/>
    <path d="M 38 44 Q 50 56 62 44" fill="none" stroke="${ink}" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M 30 22 L 50 12 L 70 22" fill="none" stroke="${ink}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  database: (ink, fill) => `
    <ellipse cx="50" cy="24" rx="30" ry="11" fill="${fill}" stroke="${ink}" stroke-width="4.2"/>
    <path d="M 20 24 L 20 74 C 20 82 80 82 80 74 L 80 24" fill="${fill}" stroke="${ink}" stroke-width="4.2"/>
    <path d="M 20 49 C 20 57 80 57 80 49" fill="none" stroke="${ink}" stroke-width="3.5"/>
  `,
  brain: (ink, fill) => `
    <path d="M 48 20 C 30 16 18 28 20 44 C 14 52 18 68 30 70 C 34 78 44 80 48 76 Z" fill="${fill}" stroke="${ink}" stroke-width="4.2"/>
    <path d="M 52 20 C 70 16 82 28 80 44 C 86 52 82 68 70 70 C 66 78 56 80 52 76 Z" fill="${fill}" stroke="${ink}" stroke-width="4.2"/>
  `,
  clock: (ink, fill) => `
    <circle cx="50" cy="50" r="36" fill="${fill}" stroke="${ink}" stroke-width="4.5"/>
    <polyline points="50,28 50,52 67,60" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  `,
};

/**
 * Picks a sensible hand-drawn icon based on explicit name or scene text keywords.
 */
export const resolveSketchIcon = (iconName = '', fallbackText = '') => {
  const clean = String(iconName || '').toLowerCase().trim();
  if (SKETCH_ICON_PATHS[clean]) return clean;

  const text = `${clean} ${fallbackText}`.toLowerCase();
  if (/packet|chunk|box|order|number|split/.test(text)) return 'packet';
  if (/letter|mail|envelope|message|send/.test(text)) return 'envelope';
  if (/server|destination|host|node|backend/.test(text)) return 'server';
  if (/shield|guarantee|safe|reliable|trust/.test(text)) return 'shield';
  if (/lock|bank|security|encrypt|password/.test(text)) return 'lock';
  if (/laptop|computer|download|upload|browse|client/.test(text)) return 'laptop';
  if (/phone|mobile|app|reel/.test(text)) return 'phone';
  if (/cloud|internet|web|online/.test(text)) return 'cloud';
  if (/network|protocol|globe|world|tcp|http|ip/.test(text)) return 'globe';
  if (/lost|error|fail|drop|warn|problem|risk/.test(text)) return 'warning';
  if (/check|done|success|verify|ack|complete/.test(text)) return 'check';
  if (/handshake|connect|link|sync/.test(text)) return 'handshake';
  if (/data|storage|database|cache/.test(text)) return 'database';
  if (/idea|tip|trick|smart|secret/.test(text)) return 'lightbulb';
  if (/growth|money|stock|profit|chart/.test(text)) return 'chart';
  if (/ai|brain|think|model/.test(text)) return 'brain';
  if (/fast|speed|rocket|launch/.test(text)) return 'rocket';
  if (/time|wait|delay|retry/.test(text)) return 'clock';
  return 'person';
};

/**
 * Builds an organic hand-drawn slightly wobbled rectangle path.
 */
const buildSketchBoxPath = (x, y, w, h) => {
  const x2 = x + w;
  const y2 = y + h;
  const midX = x + w / 2;
  const midY = y + h / 2;
  return `M ${x + 14} ${y + 2} Q ${midX} ${y - 3} ${x2 - 14} ${y + 1} Q ${x2 + 2} ${y + 2} ${x2 - 1} ${y + 14} Q ${x2 + 3} ${midY} ${x2 - 2} ${y2 - 14} Q ${x2 - 1} ${y2 + 2} ${x2 - 14} ${y2 - 1} Q ${midX} ${y2 + 3} ${x + 14} ${y2 + 1} Q ${x - 2} ${y2} ${x + 1} ${y2 - 14} Q ${x - 3} ${midY} ${x + 2} ${y + 14} Q ${x + 1} ${y - 1} ${x + 14} ${y + 2} Z`;
};

/**
 * Ensures every scene has a complete, well-populated sketchPlan even if Gemini omits fields.
 */
export const normalizeSketchPlan = (scene = {}, idx = 0) => {
  const plan = scene.sketchPlan || {};
  const fallbackSource = `${scene.narration || ''} ${scene.visualPrompt || ''}`;
  const rawNodes = Array.isArray(plan.nodes) && plan.nodes.length >= 2 ? plan.nodes.slice(0, 3) : null;

  const nodes = rawNodes
    ? rawNodes.map((n, nIdx) => ({
        icon: resolveSketchIcon(n.icon, `${n.label || ''} ${fallbackSource}`),
        label: String(n.label || `Step ${nIdx + 1}`).slice(0, 26),
        sublabel: String(n.sublabel || '').slice(0, 34),
        color: ['orange', 'teal', 'yellow', 'blue', 'red'].includes(n.color) ? n.color : (nIdx === 0 ? 'blue' : nIdx === 1 ? 'orange' : 'teal'),
      }))
    : [
        {
          icon: resolveSketchIcon('', fallbackSource.split(/[,.]/)[0] || ''),
          label: `Step ${idx + 1}`,
          sublabel: (scene.narration || '').split(/\s+/).slice(0, 4).join(' '),
          color: 'blue',
        },
        {
          icon: resolveSketchIcon('', fallbackSource),
          label: 'Key Process',
          sublabel: (scene.narration || '').split(/\s+/).slice(4, 9).join(' ') || 'Visual Flow',
          color: 'orange',
        },
        {
          icon: 'check',
          label: 'Result',
          sublabel: 'Synced & Reliable',
          color: 'teal',
        },
      ];

  const words = (scene.narration || '').trim().split(/\s+/).filter(Boolean);
  const defaultHeader = `STEP 0${idx + 1}`;
  const defaultTakeaway = plan.takeaway || words.slice(0, 6).join(' ');

  return {
    layout: ['flow', 'compare', 'checklist'].includes(plan.layout) ? plan.layout : 'flow',
    headerLabel: String(plan.headerLabel || defaultHeader).slice(0, 32).toUpperCase(),
    takeaway: String(defaultTakeaway).slice(0, 52),
    connectorLabel: String(plan.connectorLabel || 'FLOWS TO').slice(0, 24),
    nodes,
  };
};

const getAccentColor = (palette, name) => {
  const map = {
    orange: palette.accentOrange,
    teal: palette.accentTeal,
    yellow: palette.accentYellow,
    blue: palette.accentBlue,
    red: palette.accentRed,
  };
  return map[name] || palette.accentOrange;
};

/**
 * Renders a single hand-drawn sketch node card inside the 1080x1920 stage.
 */
const renderSketchNodeCard = ({ node, cx, cy, w = 820, h = 220, palette }) => {
  const x = cx - w / 2;
  const y = cy - h / 2;
  const accent = getAccentColor(palette, node.color);
  const iconFill = accent + '2E';
  const iconFn = SKETCH_ICON_PATHS[node.icon] || SKETCH_ICON_PATHS.lightbulb;
  const iconMarkup = iconFn(palette.ink, iconFill);
  const labelEscaped = escapeHtml(node.label);
  const subLines = wrapTextLines(escapeHtml(node.sublabel || ''), 28).slice(0, 2);

  return `
  <g>
    <!-- Soft hand-drawn offset shadow -->
    <path d="${buildSketchBoxPath(x + 8, y + 10, w, h)}" fill="${accent}" opacity="0.22" />
    <!-- Main sketch card -->
    <path d="${buildSketchBoxPath(x, y, w, h)}" fill="${palette.cardBg}" stroke="${palette.ink}" stroke-width="5" />
    <!-- Left accent color tab -->
    <circle cx="${x + 115}" cy="${cy}" r="74" fill="${iconFill}" stroke="${accent}" stroke-width="3.5" stroke-dasharray="10,7" />
    <g transform="translate(${x + 55}, ${cy - 60}) scale(1.2)">
      ${iconMarkup}
    </g>
    <!-- Bold Title + Handwritten Sublabel -->
    <text x="${x + 225}" y="${subLines.length ? cy - 18 : cy + 12}" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-weight="900" font-size="40" fill="${palette.ink}">
      ${labelEscaped}
    </text>
    ${subLines.map((line, i) => `
      <text x="${x + 225}" y="${cy + 34 + i * 42}" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-weight="600" font-size="30" fill="${palette.mutedInk}">
        ${line}
      </text>
    `).join('')}
  </g>`;
};

/**
 * Renders hand-drawn arrow connecting vertical sketch cards.
 */
const renderSketchConnector = ({ x, y1, y2, label, palette }) => {
  const midY = Math.round((y1 + y2) / 2);
  const safeLabel = escapeHtml(label || '');
  return `
  <g>
    <path d="M ${x} ${y1} Q ${x + 14} ${midY} ${x} ${y2}" fill="none" stroke="${palette.accentOrange}" stroke-width="6" stroke-dasharray="14,10" stroke-linecap="round"/>
    <polyline points="${x - 16},${y2 - 18} ${x},${y2} ${x + 16},${y2 - 18}" fill="none" stroke="${palette.accentOrange}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
    ${safeLabel ? `
      <rect x="${x + 28}" y="${midY - 22}" width="${Math.max(150, safeLabel.length * 16 + 34)}" height="42" rx="12" fill="${palette.bg}" stroke="${palette.accentOrange}" stroke-width="3"/>
      <text x="${x + 28 + Math.max(150, safeLabel.length * 16 + 34) / 2}" y="${midY + 7}" font-family="ui-monospace, Menlo, monospace" font-weight="800" font-size="22" fill="${palette.accentOrange}" text-anchor="middle">
        ${safeLabel}
      </text>
    ` : ''}
  </g>`;
};

/**
 * Generates 4 progressive hand-drawn SVG storyboard frames (Stage 1 -> Stage 4) for animated reveal.
 */
export const generateSketchStageSvgs = ({ scene, sceneIndex, totalScenes, visualStyle = 'whiteboard', workDir }) => {
  const palette = resolveSketchPalette(visualStyle);
  const plan = normalizeSketchPlan(scene, sceneIndex);
  const nodes = plan.nodes;
  const headerEsc = escapeHtml(plan.headerLabel);
  const takeawayLines = wrapTextLines(escapeHtml(plan.takeaway), 28).slice(0, 2);

  // Compute balanced Y coordinates for 2 or 3 stacked vertical cards in center stage (Y: 360..1240)
  const positions = nodes.length === 2 ? [540, 960] : [455, 765, 1075];
  const cardHeight = nodes.length === 2 ? 250 : 210;

  // Build reusable grid lines pattern
  const gridLines = [];
  for (let gx = 60; gx < 1080; gx += 60) {
    gridLines.push(`<line x1="${gx}" y1="0" x2="${gx}" y2="1920" stroke="${palette.grid}" stroke-width="1.5"/>`);
  }
  for (let gy = 60; gy < 1920; gy += 60) {
    gridLines.push(`<line x1="0" y1="${gy}" x2="1080" y2="${gy}" stroke="${palette.grid}" stroke-width="1.5"/>`);
  }

  const stageSvgPaths = [];

  for (let stage = 1; stage <= 4; stage++) {
    let nodesMarkup = '';

    // Node 0 appears on Stage 1+
    if (nodes[0] && stage >= 1) {
      nodesMarkup += renderSketchNodeCard({
        node: nodes[0],
        cx: 540,
        cy: positions[0],
        h: cardHeight,
        palette,
      });
    }

    // Arrow + Node 1 appears on Stage 2+
    if (nodes[1] && stage >= 2) {
      nodesMarkup += renderSketchConnector({
        x: 540,
        y1: positions[0] + cardHeight / 2 + 12,
        y2: positions[1] - cardHeight / 2 - 12,
        label: plan.connectorLabel,
        palette,
      });
      nodesMarkup += renderSketchNodeCard({
        node: nodes[1],
        cx: 540,
        cy: positions[1],
        h: cardHeight,
        palette,
      });
    }

    // Arrow + Node 2 appears on Stage 3+ (or takeaway stamp if only 2 nodes)
    if (stage >= 3) {
      if (nodes[2]) {
        nodesMarkup += renderSketchConnector({
          x: 540,
          y1: positions[1] + cardHeight / 2 + 12,
          y2: positions[2] - cardHeight / 2 - 12,
          label: '',
          palette,
        });
        nodesMarkup += renderSketchNodeCard({
          node: nodes[2],
          cx: 540,
          cy: positions[2],
          h: cardHeight,
          palette,
        });
      }
    }

    // Stage 4: Key takeaway highlighter stamp pops cleanly under the diagram
    const takeawayMarkup = stage >= 4 && takeawayLines.length > 0 ? `
      <g>
        <path d="M 150 1245 L 930 1245 L 920 1325 L 160 1325 Z" fill="${palette.highlighter}" />
        <path d="M 170 1326 Q 540 1318 910 1326" fill="none" stroke="${palette.accentOrange}" stroke-width="6" stroke-linecap="round"/>
        <text x="540" y="1296" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-weight="900" font-size="36" fill="${palette.ink}" text-anchor="middle">
          ${takeawayLines.join(' ')}
        </text>
      </g>
    ` : '';

    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1080" height="1920" viewBox="0 0 1080 1920" xmlns="http://www.w3.org/2000/svg">
  <rect width="1080" height="1920" fill="${palette.bg}"/>
  <g opacity="0.6">${gridLines.join('')}</g>

  <!-- Notebook margin accent & outer sketch frame -->
  <line x1="68" y1="0" x2="68" y2="1920" stroke="${palette.accentRed}" stroke-width="3" opacity="0.28"/>
  <path d="${buildSketchBoxPath(96, 290, 920, 1065)}" fill="none" stroke="${palette.ink}" stroke-width="3" stroke-dasharray="16,12" opacity="0.25"/>

  <!-- Top Scene Progress Badge + Sketch Header -->
  <g>
    <rect x="100" y="108" width="220" height="44" rx="22" fill="${palette.ink}"/>
    <text x="210" y="137" font-family="ui-monospace, Menlo, monospace" font-weight="800" font-size="22" fill="${palette.bg}" text-anchor="middle">
      SCENE ${sceneIndex + 1} / ${totalScenes}
    </text>
    <rect x="100" y="182" width="${Math.min(890, Math.max(360, headerEsc.length * 32 + 60))}" height="58" rx="10" fill="${palette.highlighter}"/>
    <text x="112" y="226" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-weight="900" font-size="48" fill="${palette.ink}" letter-spacing="0.5">
      ${headerEsc}
    </text>
    <path d="M 105 248 Q 420 242 780 250" fill="none" stroke="${palette.ink}" stroke-width="5" stroke-linecap="round"/>
  </g>

  <!-- Progressive Animated Diagram Stage -->
  ${nodesMarkup}
  ${takeawayMarkup}
</svg>`;

    const svgPath = path.join(workDir, `sketch_s${sceneIndex + 1}_st${stage}.svg`);
    fs.writeFileSync(svgPath, svg, 'utf-8');
    stageSvgPaths.push(svgPath);
  }

  return stageSvgPaths;
};

/**
 * Renders a progressively animated 1080x1920 Sketch Explainer scene clip:
 * 4 reveal keyframes stitched with smooth FFmpeg draw-on xfade transitions + TTS audio + captions.
 */
export const renderSketchSceneClip = async ({
  scene,
  sceneIndex,
  totalScenes,
  audioPath,
  durationSec,
  visualStyle = 'whiteboard',
  captionOverlays = [],
  hookPngPath = null,
  workDir,
  outputPath,
}) => {
  const stageSvgPaths = generateSketchStageSvgs({
    scene,
    sceneIndex,
    totalScenes,
    visualStyle,
    workDir,
  });

  const stagePngs = [];
  for (const svgPath of stageSvgPaths) {
    const pngPath = await rasterizeSvgToPng(svgPath, 1080, 1920);
    cleanupFiles([svgPath]);
    if (pngPath) stagePngs.push(pngPath);
  }

  if (stagePngs.length === 0) {
    throw new Error(`Failed to rasterize sketch frames for scene ${sceneIndex + 1}`);
  }

  try {
    const n = stagePngs.length;
    const td = Math.min(0.42, durationSec / (n * 2.5));
    const segLen = (durationSec + (n - 1) * td) / n;

    const args = ['-y'];
    for (const png of stagePngs) {
      args.push('-loop', '1', '-t', String(segLen.toFixed(3)), '-i', png);
    }
    const audioInputIdx = n;
    args.push('-i', audioPath);

    let nextOverlayIdx = n + 1;
    const extraInputs = [];
    const filterParts = [];

    // Smooth draw-on reveal transitions between stages (Stage 1 -> Stage 2 -> Stage 3 -> Stage 4)
    if (n === 1) {
      filterParts.push(`[0:v]format=yuv420p[vstage]`);
    } else {
      const transitions = ['wipedown', 'wiperight', 'fade'];
      let prevLabel = '[0:v]';
      for (let i = 1; i < n; i++) {
        const offset = Math.max(0.1, i * (segLen - td)).toFixed(3);
        const outLabel = i === n - 1 ? '[vstage]' : `[xf${i}]`;
        const tr = transitions[(i - 1) % transitions.length];
        filterParts.push(
          `${prevLabel}[${i}:v]xfade=transition=${tr}:duration=${td.toFixed(3)}:offset=${offset}${outLabel}`
        );
        prevLabel = outLabel;
      }
    }

    let currentLabel = '[vstage]';
    if (hookPngPath && sceneIndex === 0 && fs.existsSync(hookPngPath)) {
      extraInputs.push('-i', hookPngPath);
      filterParts.push(`${currentLabel}[${nextOverlayIdx}:v]overlay=0:0[vhook]`);
      currentLabel = '[vhook]';
      nextOverlayIdx++;
    }

    for (let cIdx = 0; cIdx < captionOverlays.length; cIdx++) {
      const cap = captionOverlays[cIdx];
      if (cap.pngPath && fs.existsSync(cap.pngPath)) {
        extraInputs.push('-i', cap.pngPath);
        const capOut = `[vcap${cIdx}]`;
        filterParts.push(
          `${currentLabel}[${nextOverlayIdx}:v]overlay=0:0:enable='between(t,${cap.start},${cap.end})'${capOut}`
        );
        currentLabel = capOut;
        nextOverlayIdx++;
      }
    }

    filterParts.push(`${currentLabel}format=yuv420p[vfinal]`);

    args.push(
      ...extraInputs,
      '-filter_complex', filterParts.join(';'),
      '-map', '[vfinal]',
      '-map', `${audioInputIdx}:a`,
      ...getVideoEncoderArgs(),
      '-r', '30',
      '-c:a', 'aac',
      '-b:a', '192k',
      '-ar', '44100',
      '-ac', '2',
      '-t', String(durationSec.toFixed(3)),
      outputPath
    );

    await execa('ffmpeg', args);
    return outputPath;
  } finally {
    cleanupFiles(stagePngs);
  }
};
