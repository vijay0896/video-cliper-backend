/**
 * Pure utility functions for 3-beat simulator pacing, number formatting, and status palette resolution.
 */

export const FONT_SANS = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
export const FONT_MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

/**
 * Computes 3 progressive beat anchors across the active scene's frames:
 * - Beat 1: 0% -> 35%
 * - Beat 2: 35% -> 70%
 * - Beat 3: 70% -> 100%
 * @param {number} frame
 * @param {number} sceneFrames
 */
export const getSceneBeats = (frame = 0, sceneFrames = 180) => {
  const safeTotal = Math.max(45, sceneFrames);
  const beat2Start = Math.round(safeTotal * 0.35);
  const beat3Start = Math.round(safeTotal * 0.7);
  const progress = Math.max(0, Math.min(1, frame / safeTotal));

  const beat1 = Math.max(0, Math.min(1, frame / Math.max(12, beat2Start)));
  const beat2 = Math.max(0, Math.min(1, (frame - beat2Start) / Math.max(12, beat3Start - beat2Start)));
  const beat3 = Math.max(0, Math.min(1, (frame - beat3Start) / Math.max(12, safeTotal - beat3Start)));
  const beatIndex = frame >= beat3Start ? 2 : frame >= beat2Start ? 1 : 0;

  return { progress, beatIndex, beat1, beat2, beat3, beat2Start, beat3Start };
};

/**
 * Resolves unified Blueprint status palette from tone keyword while supporting light & dark themes.
 */
export const resolveTonePalette = (tone = 'info', theme = {}) => {
  const isLight = Boolean(theme.isLight);
  const orange = theme.accentPrimary || '#F97316';
  const emerald = theme.accentSecondary || '#10B981';
  const danger = theme.accentDanger || '#EF4444';

  switch (tone) {
    case 'danger':
    case 'red':
      return {
        color: isLight ? '#DC2626' : danger,
        bg: isLight ? 'rgba(220, 38, 38, 0.10)' : 'rgba(239, 68, 68, 0.14)',
        border: isLight ? 'rgba(220, 38, 38, 0.35)' : 'rgba(239, 68, 68, 0.55)',
      };
    case 'ok':
    case 'emerald':
      return {
        color: isLight ? '#059669' : emerald,
        bg: isLight ? 'rgba(5, 150, 105, 0.10)' : 'rgba(16, 185, 129, 0.14)',
        border: isLight ? 'rgba(5, 150, 105, 0.35)' : 'rgba(16, 185, 129, 0.55)',
      };
    case 'warn':
    case 'amber':
      return {
        color: isLight ? '#D97706' : '#FBBF24',
        bg: isLight ? 'rgba(217, 119, 6, 0.10)' : 'rgba(251, 191, 36, 0.14)',
        border: isLight ? 'rgba(217, 119, 6, 0.35)' : 'rgba(251, 191, 36, 0.55)',
      };
    case 'info':
    case 'cyan':
    default:
      return {
        color: orange,
        bg: isLight ? 'rgba(37, 99, 235, 0.08)' : 'rgba(249, 115, 22, 0.14)',
        border: isLight ? 'rgba(37, 99, 235, 0.32)' : `${orange}88`,
      };
  }
};

/**
 * Formats rolling large counters cleanly (uses en-IN grouping for crisp large figures).
 */
export const formatCounterNumber = (num) => Math.round(Number(num) || 0).toLocaleString('en-IN');
