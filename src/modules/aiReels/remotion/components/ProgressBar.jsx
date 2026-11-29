import React from 'react';
import { interpolate } from 'remotion';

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

  const pct = interpolate(localFrame, [0, Math.max(1, sceneFrames)], [0, 100], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        position: 'absolute',
        top: 64,
        left: 60,
        right: 60,
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        zIndex: 30,
      }}
    >
      <div style={{ display: 'flex', gap: 8, width: '100%' }}>
        {Array.from({ length: safeTotal }).map((_, idx) => {
          const fillWidth =
            idx < activeSceneIndex ? 100 : idx === activeSceneIndex ? pct : 0;

          return (
            <div
              key={idx}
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
                  width: `${fillWidth}%`,
                  height: '100%',
                  borderRadius: 999,
                  background: `linear-gradient(90deg, ${theme.accentPrimary}, ${theme.accentSecondary})`,
                }}
              />
            </div>
          );
        })}
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
          fontSize: 20,
          letterSpacing: '0.12em',
          color: theme.textMuted,
          textTransform: 'uppercase',
          fontWeight: isLight ? 600 : 500,
        }}
      >
        <span>SYSTEM EXPLAINER</span>
        <span style={{ color: theme.accentPrimary, fontWeight: 700 }}>
          {String(activeSceneIndex + 1).padStart(2, '0')} /{' '}
          {String(safeTotal).padStart(2, '0')}
        </span>
      </div>
    </div>
  );
};
