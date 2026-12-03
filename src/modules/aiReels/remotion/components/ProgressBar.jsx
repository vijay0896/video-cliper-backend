import React from 'react';
import { interpolate } from 'remotion';

/**
 * Minimal bottom safe-zone progress indicator (`STEP 02 / 08` + smooth `#F97316` fill)
 * positioned at `bottom: 215px` (`zIndex: 40`), clear of Instagram's bottom UI.
 */
export const ProgressBar = ({
  totalScenes,
  activeSceneIndex,
  localFrame,
  sceneFrames,
  theme,
}) => {
  const safeTotal = Math.max(1, totalScenes);
  const isLight = Boolean(theme.isLight);
  const trackBg = isLight ? 'rgba(15, 23, 42, 0.12)' : 'rgba(255, 255, 255, 0.14)';
  const pillBg = isLight ? 'rgba(255, 255, 255, 0.86)' : 'rgba(15, 23, 42, 0.78)';
  const pillBorder = isLight ? 'rgba(15, 23, 42, 0.12)' : 'rgba(255, 255, 255, 0.14)';

  const sceneFrac = interpolate(localFrame, [0, Math.max(1, sceneFrames)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const totalPct = Math.max(2, Math.min(100, ((activeSceneIndex + sceneFrac) / safeTotal) * 100));

  return (
    <div
      style={{
        position: 'absolute',
        bottom: 215,
        left: 60,
        right: 60,
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        padding: '10px 18px',
        borderRadius: 999,
        backgroundColor: pillBg,
        border: `1px solid ${pillBorder}`,
        backdropFilter: 'blur(8px)',
        pointerEvents: 'none',
        zIndex: 40,
      }}
    >
      <span
        style={{
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
          fontSize: 18,
          fontWeight: 800,
          letterSpacing: '0.1em',
          color: '#F97316',
          whiteSpace: 'nowrap',
        }}
      >
        STEP {String(activeSceneIndex + 1).padStart(2, '0')} / {String(safeTotal).padStart(2, '0')}
      </span>

      <div
        style={{
          flex: 1,
          height: 7,
          borderRadius: 999,
          backgroundColor: trackBg,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${totalPct}%`,
            height: '100%',
            borderRadius: 999,
            backgroundColor: '#F97316',
            boxShadow: '0 0 12px rgba(249, 115, 22, 0.55)',
          }}
        />
      </div>
    </div>
  );
};
