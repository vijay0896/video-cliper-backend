import React from 'react';
import { AbsoluteFill, spring, useVideoConfig } from 'remotion';
import { WordCaptions } from '../components/WordCaptions.jsx';

const STATUS_STYLE = {
  danger: { bg: 'rgba(239, 68, 68, 0.2)', border: '#EF4444', text: '#FCA5A5' },
  ok: { bg: 'rgba(16, 185, 129, 0.2)', border: '#10B981', text: '#6EE7B7' },
  warn: { bg: 'rgba(245, 158, 11, 0.2)', border: '#F59E0B', text: '#FCD34D' },
  info: { bg: 'rgba(56, 189, 248, 0.18)', border: '#38BDF8', text: '#BAE6FD' },
};

/**
 * 2D HUD overlay layered cleanly over the 3D Isometric stage:
 * - Top node-stepper progress track
 * - Upper-left headline badge + floating glassmorphic HUD metrics card
 * - Bottom-left status pill + high-contrast WordCaptions
 */
export const FloatingHudLayer = ({
  scene,
  sceneIndex,
  totalScenes,
  localFrame,
  sceneFrames,
  environment,
  captions,
  showProgressBar,
}) => {
  const { fps } = useVideoConfig();
  const plan = scene?.dioramaPlan || {};
  const hudCard = plan.hudCard || {};
  const metrics = Array.isArray(hudCard.metrics) ? hudCard.metrics : [];
  const badgeText = plan.actionData?.badgeText;

  const enter = spring({
    frame: localFrame,
    fps,
    config: { damping: 15, stiffness: 135 },
  });

  const captionTheme = {
    isLight: false,
    captionPillBg: environment.captionPillBg,
    captionText: environment.captionText,
    captionHighlight: environment.captionHighlight,
    cardBorder: environment.hudBorder,
    accentPrimary: environment.accentPrimary,
  };

  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {/* Top Connected Node-Stepper Progress Bar */}
      {showProgressBar && (
        <div
          style={{
            position: 'absolute',
            top: 62,
            left: 56,
            right: 56,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            zIndex: 30,
          }}
        >
          {Array.from({ length: totalScenes }).map((_, idx) => {
            const done = idx < sceneIndex;
            const active = idx === sceneIndex;
            return (
              <React.Fragment key={idx}>
                <div
                  style={{
                    width: active ? 32 : 24,
                    height: active ? 32 : 24,
                    borderRadius: 999,
                    backgroundColor: active
                      ? environment.accentPrimary
                      : done
                        ? environment.accentSecondary
                        : 'rgba(255, 255, 255, 0.14)',
                    border: active ? '3px solid #FFFFFF' : '1.5px solid rgba(255,255,255,0.3)',
                    boxShadow: active ? `0 0 18px ${environment.accentPrimary}` : 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                    fontSize: active ? 15 : 13,
                    fontWeight: 800,
                    color: active || done ? '#0B0F19' : 'rgba(255,255,255,0.65)',
                    flexShrink: 0,
                  }}
                >
                  {idx + 1}
                </div>
                {idx < totalScenes - 1 && (
                  <div
                    style={{
                      flex: 1,
                      height: 4,
                      borderRadius: 999,
                      backgroundColor: done
                        ? environment.accentSecondary
                        : 'rgba(255, 255, 255, 0.16)',
                      overflow: 'hidden',
                    }}
                  >
                    {active && (
                      <div
                        style={{
                          height: '100%',
                          width: `${Math.min(100, Math.round((localFrame / Math.max(1, sceneFrames)) * 100))}%`,
                          backgroundColor: environment.accentPrimary,
                        }}
                      />
                    )}
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      )}

      {/* Upper-Mid Floating Glassmorphic HUD Card (keeps center 3D stage clear) */}
      <div
        style={{
          position: 'absolute',
          top: 126,
          left: 56,
          right: 56,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          transform: `translateY(${(1 - enter) * 18}px)`,
          opacity: enter,
          zIndex: 25,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '7px 16px',
              borderRadius: 999,
              backgroundColor: environment.hudBg,
              border: `1.5px solid ${environment.hudBorder}`,
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              fontSize: 19,
              fontWeight: 700,
              letterSpacing: '0.1em',
              color: environment.accentSecondary,
              textTransform: 'uppercase',
            }}
          >
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: 999,
                backgroundColor: environment.accentPrimary,
              }}
            />
            {hudCard.pillTag || `STAGE ${sceneIndex + 1}`}
          </span>

          {badgeText && (
            <span
              style={{
                padding: '7px 16px',
                borderRadius: 10,
                backgroundColor: `${environment.accentPrimary}26`,
                border: `1.5px solid ${environment.accentPrimary}`,
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                fontSize: 19,
                fontWeight: 800,
                color: '#FFFFFF',
                textTransform: 'uppercase',
              }}
            >
              {badgeText}
            </span>
          )}
        </div>

        <div
          style={{
            padding: '20px 24px',
            borderRadius: 22,
            backgroundColor: environment.hudBg,
            border: `1.5px solid ${environment.hudBorder}`,
            backdropFilter: 'blur(14px)',
            boxShadow: '0 18px 40px rgba(0, 0, 0, 0.45)',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          <h2
            style={{
              margin: 0,
              fontSize: 40,
              fontWeight: 900,
              lineHeight: 1.15,
              color: environment.textPrimary,
              letterSpacing: '-0.015em',
            }}
          >
            {hudCard.title || 'Architecture Stage'}
          </h2>

          {metrics.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {metrics.map((m, idx) => {
                const palette = STATUS_STYLE[m.status] || STATUS_STYLE.info;
                return (
                  <div
                    key={idx}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '8px 14px',
                      borderRadius: 12,
                      backgroundColor: palette.bg,
                      border: `1px solid ${palette.border}66`,
                      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                      fontSize: 20,
                      fontWeight: 700,
                      color: palette.text,
                    }}
                  >
                    {m.label ? <span style={{ opacity: 0.78 }}>{m.label}:</span> : null}
                    <span style={{ color: '#FFFFFF' }}>{m.value}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom-Left Engineering Takeaway Status Pill */}
      {plan.statusBarText && (
        <div
          style={{
            position: 'absolute',
            bottom: 390,
            left: 56,
            right: 56,
            display: 'flex',
            justifyContent: 'flex-start',
            opacity: enter,
            zIndex: 25,
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 10,
              padding: '10px 18px',
              borderRadius: 14,
              backgroundColor: environment.hudBg,
              border: `1px solid ${environment.hudBorder}`,
              backdropFilter: 'blur(10px)',
            }}
          >
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: 999,
                backgroundColor: environment.accentPrimary,
              }}
            />
            <span
              style={{
                fontSize: 22,
                fontWeight: 700,
                color: environment.textPrimary,
              }}
            >
              {plan.statusBarText}
            </span>
          </div>
        </div>
      )}

      {/* Synced High-Contrast Word Captions */}
      {captions && (
        <WordCaptions
          wordTimings={scene?.wordTimings}
          localFrame={localFrame}
          theme={captionTheme}
        />
      )}
    </AbsoluteFill>
  );
};
