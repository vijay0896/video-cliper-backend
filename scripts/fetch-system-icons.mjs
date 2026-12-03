#!/usr/bin/env node
/**
 * @file scripts/fetch-system-icons.mjs
 * @description Standalone zero-dependency downloader for 35 crisp Eraser.io-style system-design SVG icons
 * from Iconify into `public/assets/system-design/{clients,network,compute,storage,brands}/`.
 */

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUTPUT_ROOT = path.resolve(__dirname, '..', 'public', 'assets', 'system-design');

const ICON_SPECS = [
  // clients/
  { category: 'clients', slug: 'browser', primary: 'carbon/application-web', fallback: 'lucide/globe' },
  { category: 'clients', slug: 'mobile-app', primary: 'carbon/mobile', fallback: 'lucide/smartphone' },
  { category: 'clients', slug: 'user', primary: 'carbon/user-avatar', fallback: 'lucide/user' },
  { category: 'clients', slug: 'desktop', primary: 'carbon/laptop', fallback: 'lucide/monitor' },
  { category: 'clients', slug: 'terminal', primary: 'carbon/terminal', fallback: 'lucide/terminal' },

  // network/
  { category: 'network', slug: 'dns-server', primary: 'carbon/dns-services', fallback: 'lucide/network' },
  { category: 'network', slug: 'root-server', primary: 'carbon/earth-filled', fallback: 'lucide/globe-2' },
  { category: 'network', slug: 'tld-server', primary: 'carbon/network-4', fallback: 'lucide/share-2' },
  { category: 'network', slug: 'auth-server', primary: 'carbon/certificate-check', fallback: 'lucide/shield-check' },
  { category: 'network', slug: 'cdn', primary: 'carbon/cloud-satellite', fallback: 'lucide/cloud' },
  { category: 'network', slug: 'load-balancer', primary: 'carbon/load-balancer-vpc', fallback: 'lucide/git-fork' },
  { category: 'network', slug: 'api-gateway', primary: 'carbon/api-1', fallback: 'lucide/webhook' },
  { category: 'network', slug: 'firewall', primary: 'carbon/firewall', fallback: 'lucide/shield' },
  { category: 'network', slug: 'router', primary: 'carbon/router', fallback: 'lucide/router' },

  // compute/
  { category: 'compute', slug: 'microservice', primary: 'carbon/microservices-1', fallback: 'lucide/boxes' },
  { category: 'compute', slug: 'worker-queue', primary: 'carbon/queue', fallback: 'lucide/layers' },
  { category: 'compute', slug: 'auth-service', primary: 'carbon/locked', fallback: 'lucide/lock' },
  { category: 'compute', slug: 'rate-limiter', primary: 'carbon/meter-alt', fallback: 'lucide/gauge' },
  { category: 'compute', slug: 'server-rack', primary: 'carbon/bare-metal-server', fallback: 'lucide/server' },
  { category: 'compute', slug: 'container', primary: 'carbon/container-software', fallback: 'lucide/package' },
  { category: 'compute', slug: 'cloud-function', primary: 'carbon/function-math', fallback: 'lucide/zap' },

  // storage/
  { category: 'storage', slug: 'database-sql', primary: 'carbon/data-base', fallback: 'lucide/database' },
  { category: 'storage', slug: 'database-nosql', primary: 'carbon/document-multiple-01', fallback: 'lucide/file-json' },
  { category: 'storage', slug: 'cache-memory', primary: 'carbon/flash-filled', fallback: 'lucide/cpu' },
  { category: 'storage', slug: 'object-storage', primary: 'carbon/object-storage', fallback: 'lucide/hard-drive' },
  { category: 'storage', slug: 'search-index', primary: 'carbon/search-locate', fallback: 'lucide/search' },
  { category: 'storage', slug: 'message-broker', primary: 'carbon/event-schedule', fallback: 'lucide/repeat' },

  // brands/
  { category: 'brands', slug: 'redis', primary: 'logos/redis', fallback: 'simple-icons/redis' },
  { category: 'brands', slug: 'kafka', primary: 'simple-icons/apachekafka', fallback: 'carbon/event-schedule' },
  { category: 'brands', slug: 'postgres', primary: 'logos/postgresql', fallback: 'simple-icons/postgresql' },
  { category: 'brands', slug: 'mongodb', primary: 'simple-icons/mongodb', fallback: 'carbon/data-base' },
  { category: 'brands', slug: 'nginx', primary: 'logos/nginx', fallback: 'simple-icons/nginx' },
  { category: 'brands', slug: 'docker', primary: 'logos/docker-icon', fallback: 'simple-icons/docker' },
  { category: 'brands', slug: 'kubernetes', primary: 'logos/kubernetes', fallback: 'simple-icons/kubernetes' },
  { category: 'brands', slug: 'cloudflare', primary: 'logos/cloudflare-icon', fallback: 'simple-icons/cloudflare' },
];

const CATEGORY_ACCENT = {
  clients: '#0284C7',
  network: '#F97316',
  compute: '#7C3AED',
  storage: '#10B981',
  brands: '#0F172A',
};

const buildOfflineFallbackSvg = (category) => {
  const stroke = CATEGORY_ACCENT[category] || '#0F172A';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48" fill="none">
  <rect x="8" y="8" width="32" height="32" rx="8" stroke="${stroke}" stroke-width="2.5" fill="${stroke}14"/>
  <circle cx="24" cy="24" r="7" stroke="${stroke}" stroke-width="2.5"/>
</svg>\n`;
};

const fetchIconifySvg = async (iconId) => {
  const url = `https://api.iconify.design/${iconId}.svg?width=48&height=48`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${iconId}`);
  }
  const svg = await res.text();
  if (!svg.includes('<svg')) {
    throw new Error(`Invalid SVG payload for ${iconId}`);
  }
  return svg;
};

const downloadOne = async ({ category, slug, primary, fallback }) => {
  const dir = path.join(OUTPUT_ROOT, category);
  await mkdir(dir, { recursive: true });
  const targetPath = path.join(dir, `${slug}.svg`);

  let svgText = null;
  let sourceUsed = 'offline-fallback';

  for (const candidate of [primary, fallback]) {
    try {
      const raw = await fetchIconifySvg(candidate);
      svgText = raw.replace(/currentColor/g, '#0F172A');
      sourceUsed = candidate;
      break;
    } catch {
      // Try fallback candidate
    }
  }

  if (!svgText) {
    svgText = buildOfflineFallbackSvg(category);
  }

  await writeFile(targetPath, svgText, 'utf8');
  return { category, slug, sourceUsed, bytes: Buffer.byteLength(svgText, 'utf8') };
};

const main = async () => {
  console.log(`[fetch-system-icons] Downloading ${ICON_SPECS.length} SVGs to ${OUTPUT_ROOT}...`);
  const results = await Promise.all(ICON_SPECS.map(downloadOne));
  const fallbackCount = results.filter((r) => r.sourceUsed === 'offline-fallback').length;
  for (const item of results) {
    console.log(`  - ${item.category}/${item.slug}.svg (${item.sourceUsed}, ${item.bytes}B)`);
  }
  console.log(
    `[fetch-system-icons] Completed ${results.length}/${ICON_SPECS.length} SVGs (${fallbackCount} offline fallbacks).`
  );
};

main().catch((err) => {
  console.error('[fetch-system-icons] Fatal error:', err);
  process.exitCode = 1;
});
