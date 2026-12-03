import { staticFile } from 'remotion';
import { SYSTEM_ASSET_PATHS, TECH_ICON_NAMES } from '../aiReels.constants.js';

/**
 * Maps every system-design SVG slug inside `public/assets/system-design/`
 * (`brands/`, `clients/`, `compute/`, `network/`, `storage/`) to its Remotion `staticFile(...)` URL.
 */
export const SYSTEM_ASSETS = Object.fromEntries(
  Object.entries(SYSTEM_ASSET_PATHS).map(([key, relPath]) => [key, staticFile(relPath)])
);

const ICON_KEY_ALIASES = {
  laptop: 'desktop',
  mobile: 'mobile-app',
  server: 'server-rack',
  database: 'database-sql',
  globe: 'root-server',
  cloud: 'cdn',
  shield: 'firewall',
  cpu: 'cache-memory',
  packet: 'router',
};

const TINT_BY_CATEGORY = {
  clients: 'rgba(2, 132, 199, 0.11)',
  network: 'rgba(249, 115, 22, 0.11)',
  compute: 'rgba(124, 58, 237, 0.11)',
  storage: 'rgba(16, 185, 129, 0.11)',
  brands: 'rgba(15, 23, 42, 0.06)',
};

/**
 * Ordered keyword matchers from specific brand/protocol terms to general infrastructure terms.
 */
const KEYWORD_ASSET_RULES = [
  [/\bredis\b/i, 'redis'],
  [/\bkafka\b/i, 'kafka'],
  [/\bpostgres(?:ql)?\b/i, 'postgres'],
  [/\bmongo(?:db)?\b/i, 'mongodb'],
  [/\bnginx\b/i, 'nginx'],
  [/\bdocker\b/i, 'docker'],
  [/\b(?:kubernetes|k8s)\b/i, 'kubernetes'],
  [/\bcloudflare\b/i, 'cloudflare'],
  [/\b(?:dns|resolver)\b/i, 'dns-server'],
  [/\broot\b/i, 'root-server'],
  [/(?:\btld\b|\.com\b|\.in\b|\.org\b)/i, 'tld-server'],
  [/\b(?:auth|authoritative|certificate|ssl|tls)\b/i, 'auth-server'],
  [/\b(?:cdn|edge)\b/i, 'cdn'],
  [/\b(?:load[\s-]*balancer|lb)\b/i, 'load-balancer'],
  [/\b(?:gateway|api)\b/i, 'api-gateway'],
  [/\b(?:firewall|security|waf)\b/i, 'firewall'],
  [/\b(?:router|packet|switch)\b/i, 'router'],
  [/\b(?:rate[\s-]*limit|bucket|throttle|429|otp)\b/i, 'rate-limiter'],
  [/\b(?:worker|queue|async|job)\b/i, 'worker-queue'],
  [/\b(?:microservice|service)\b/i, 'microservice'],
  [/\b(?:container|pod)\b/i, 'container'],
  [/\b(?:lambda|serverless|cloud[\s-]*function)\b/i, 'cloud-function'],
  [/\b(?:cache|ttl|memory|ram)\b/i, 'cache-memory'],
  [/\b(?:nosql|document)\b/i, 'database-nosql'],
  [/\b(?:sql|db|database|table|query)\b/i, 'database-sql'],
  [/\b(?:s3|object[\s-]*storage)\b/i, 'object-storage'],
  [/\b(?:search|elastic|index)\b/i, 'search-index'],
  [/\b(?:broker|pubsub|event)\b/i, 'message-broker'],
  [/\b(?:browser|chrome|client|url)\b/i, 'browser'],
  [/\b(?:mobile|phone|app|iphone|android)\b/i, 'mobile-app'],
  [/\b(?:user|customer|person)\b/i, 'user'],
  [/\b(?:desktop|laptop)\b/i, 'desktop'],
  [/\b(?:terminal|cli|shell)\b/i, 'terminal'],
  [/\b(?:server|host|google|origin|node)\b/i, 'server-rack'],
];

const matchKeywordSlug = (text) => {
  const source = String(text || '').trim();
  if (!source) return null;
  for (const [pattern, slug] of KEYWORD_ASSET_RULES) {
    if (pattern.test(source) && SYSTEM_ASSETS[slug]) {
      return slug;
    }
  }
  return null;
};

/**
 * Deterministic SVG asset resolver:
 * 1. Explicit `iconKey` / alias in `SYSTEM_ASSETS`
 * 2. Keyword match against `labelOrKey` (node title/subtitle)
 * 3. Keyword match against `sceneText` (scene headline/narration)
 * 4. Defaults cleanly to `server-rack` SVG so no diagram node is ever iconless.
 *
 * @param {string} [labelOrKey]
 * @param {string} [sceneText='']
 * @param {string} [fallbackIcon='server']
 * @returns {{ key: string, src: string|null, tintBg: string, isBrand: boolean, fallbackIcon: string }}
 */
export const resolveSystemAsset = (labelOrKey, sceneText = '', fallbackIcon = 'server') => {
  const raw = String(labelOrKey || '').trim().toLowerCase();
  const explicitKey = SYSTEM_ASSETS[raw]
    ? raw
    : ICON_KEY_ALIASES[raw] && SYSTEM_ASSETS[ICON_KEY_ALIASES[raw]]
      ? ICON_KEY_ALIASES[raw]
      : null;

  const resolvedKey =
    explicitKey ||
    matchKeywordSlug(labelOrKey) ||
    matchKeywordSlug(sceneText) ||
    'server-rack';

  const safeFallback = TECH_ICON_NAMES.includes(String(fallbackIcon || '').toLowerCase())
    ? String(fallbackIcon).toLowerCase()
    : 'server';

  const relPath = SYSTEM_ASSET_PATHS[resolvedKey] || '';
  const category = relPath.split('/')[2] || 'compute';

  return {
    key: resolvedKey,
    src: SYSTEM_ASSETS[resolvedKey] || null,
    tintBg: TINT_BY_CATEGORY[category] || 'rgba(15, 23, 42, 0.05)',
    isBrand: category === 'brands',
    fallbackIcon: safeFallback,
  };
};
