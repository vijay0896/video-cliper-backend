import { staticFile } from 'remotion';
import { SYSTEM_ASSET_PATHS, TECH_ICON_NAMES } from '../aiReels.constants.js';

/**
 * Maps every downloaded system-design SVG slug to its Remotion `staticFile(...)` URL.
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
 * Resolves a local system-design SVG asset URL (via `SYSTEM_ASSETS`) plus category tint
 * and inline `TechIcon` fallback name when an unknown key is passed.
 * @param {string} [iconKey]
 * @param {string} [fallbackIcon='server']
 * @returns {{ key: string|null, src: string|null, tintBg: string, fallbackIcon: string }}
 */
export const resolveSystemAsset = (iconKey, fallbackIcon = 'server') => {
  const raw = String(iconKey || '').trim().toLowerCase();
  const resolvedKey = SYSTEM_ASSETS[raw]
    ? raw
    : ICON_KEY_ALIASES[raw] && SYSTEM_ASSETS[ICON_KEY_ALIASES[raw]]
      ? ICON_KEY_ALIASES[raw]
      : null;

  const safeFallback = TECH_ICON_NAMES.includes(String(fallbackIcon || '').toLowerCase())
    ? String(fallbackIcon).toLowerCase()
    : 'server';

  if (!resolvedKey) {
    return {
      key: null,
      src: null,
      tintBg: 'rgba(15, 23, 42, 0.06)',
      fallbackIcon: safeFallback,
    };
  }

  const relPath = SYSTEM_ASSET_PATHS[resolvedKey] || '';
  const category = relPath.split('/')[2] || 'compute';

  return {
    key: resolvedKey,
    src: SYSTEM_ASSETS[resolvedKey],
    tintBg: TINT_BY_CATEGORY[category] || 'rgba(15, 23, 42, 0.06)',
    fallbackIcon: safeFallback,
  };
};
