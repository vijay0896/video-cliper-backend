import React from 'react';
import { interpolate } from 'remotion';

/**
 * Top segmented timeline progress bar matching minimal studio aesthetic (`ref/` + `@traced.system`).
 * Renders 1 slim segment per scene at `top: 68px` (`zIndex: 42`) with active smooth fill.
 */
export const ProgressBar = ({
  totalScenes,
  activeSceneIndex,
  localFrame,
  sceneFrames,
  theme = {},
}) => {
  const safeTotal = Math.max(1, totalScenes);
  const isLight = Boolean(theme.isLight);
  const accent = theme.accentPrimary || '#F97316';
  const trackBg = isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.14)';

  const sceneFrac = interpolate(localFrame, [0, Math.max(1, sceneFrames)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        position: 'absolute',
        top: 68,
        left: 64,
        right: 64,
        display: 'flex',
        alignItems: 'center',
        gap: 14,
        pointerEvents: 'none',
        zIndex: 42,
      }}
    >
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 6 }}>
        {Array.from({ length: safeTotal }).map((_, idx) => {
          const fillPct =
            idx < activeSceneIndex
              ? 100
              : idx === activeSceneIndex
                ? Math.max(4, Math.round(sceneFrac * 100))
                : 0;
          return (
            <div
              key={idx}
              style={{
                flex: 1,
                height: 5,
                borderRadius: 999,
                backgroundColor: trackBg,
                overflow: 'hidden',
              }}
            >
              {fillPct > 0 && (
                <div
                  style={{
                    width: `${fillPct}%`,
                    height: '100%',
                    borderRadius: 999,
                    backgroundColor: accent,
                    boxShadow: idx === activeSceneIndex ? `0 0 10px ${accent}88` : 'none',
                  }}
                />
              )}
            </div>
          );
        })}
      </div>

      <span
        style={{
          fontFamily: "'Fira Code', 'JetBrains Mono', ui-monospace, monospace",
          fontSize: 16,
          fontWeight: 600,
          letterSpacing: '0.06em',
          color: isLight ? '#475569' : '#94A3B8',
          whiteSpace: 'nowrap',
        }}
      >
        {String(activeSceneIndex + 1).padStart(2, '0')}/{String(safeTotal).padStart(2, '0')}
      </span>
    </div>
  );
};
