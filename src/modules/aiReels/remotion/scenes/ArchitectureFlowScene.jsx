import React from 'react';
import { interpolate, spring, useVideoConfig } from 'remotion';
import { TechIcon, resolveAccentColor } from '../components/TechIcons.jsx';

export const ArchitectureFlowScene = ({ motionPlan, frame, theme }) => {
  const { fps } = useVideoConfig();
  const items = (motionPlan.items || []).slice(0, 4);
  const connectorText = motionPlan.connectorLabel || 'FLOWS TO';
  const compact = items.length >= 4;
  const isLight = Boolean(theme.isLight);
  const cardBorder = theme.cardBorder || theme.border;
  const cardShadow = theme.cardShadow || '0 16px 36px rgba(0, 0, 0, 0.45)';

  const packetLoop = (frame % 42) / 42;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
      {items.map((item, idx) => {
        const delay = idx * 8;
        const enter = spring({
          frame: Math.max(0, frame - delay),
          fps,
          config: { damping: 14, stiffness: 135 },
        });
        const accent = resolveAccentColor(item.accent, theme);
        const connectorHeight = compact ? 52 : 70;
        const dotTop = interpolate(packetLoop, [0, 1], [6, connectorHeight - 16]);

        return (
          <React.Fragment key={idx}>
            <div
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                gap: 22,
                padding: compact ? '20px 24px' : '26px 28px',
                borderRadius: 22,
                backgroundColor: theme.cardBg,
                border: `1.5px solid ${isLight ? cardBorder : `${accent}55`}`,
                boxShadow: isLight ? cardShadow : `${cardShadow}, 0 0 24px ${accent}1A`,
                transform: `translateY(${(1 - enter) * 28}px) scale(${0.95 + enter * 0.05})`,
                opacity: enter,
              }}
            >
              <div
                style={{
                  width: compact ? 58 : 66,
                  height: compact ? 58 : 66,
                  borderRadius: 16,
                  backgroundColor: isLight ? `${accent}14` : `${accent}20`,
                  border: `1.5px solid ${accent}${isLight ? '40' : '66'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <TechIcon name={item.icon} color={accent} size={compact ? 30 : 34} />
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: compact ? 28 : 31, fontWeight: 700, color: theme.textPrimary, lineHeight: 1.2 }}>
                  {item.title}
                </div>
                {item.subtitle && (
                  <div style={{ fontSize: compact ? 21 : 24, color: theme.textMuted, marginTop: 4, lineHeight: 1.3 }}>
                    {item.subtitle}
                  </div>
                )}
              </div>

              {item.badge && (
                <span
                  style={{
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                    fontSize: 18,
                    fontWeight: 700,
                    padding: '6px 14px',
                    borderRadius: 10,
                    backgroundColor: isLight ? `${accent}16` : `${accent}22`,
                    border: `1px solid ${accent}${isLight ? '38' : '55'}`,
                    color: accent,
                    textTransform: 'uppercase',
                    flexShrink: 0,
                  }}
                >
                  {item.badge}
                </span>
              )}
            </div>

            {idx < items.length - 1 && (
              <div
                style={{
                  position: 'relative',
                  width: '100%',
                  height: connectorHeight,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: enter,
                }}
              >
                <svg
                  width="6"
                  height={connectorHeight}
                  viewBox={`0 0 6 ${connectorHeight}`}
                  style={{ position: 'absolute', left: '50%', transform: 'translateX(-50%)' }}
                >
                  <line
                    x1="3"
                    y1="0"
                    x2="3"
                    y2={connectorHeight}
                    stroke={theme.accentPrimary}
                    strokeWidth="3"
                    strokeDasharray="8 7"
                    strokeDashoffset={-(frame * 1.6)}
                    strokeOpacity={isLight ? '0.75' : '0.65'}
                  />
                </svg>

                <div
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: dotTop,
                    width: 14,
                    height: 14,
                    marginLeft: -7,
                    borderRadius: 999,
                    backgroundColor: theme.accentSecondary,
                    boxShadow: isLight ? `0 0 12px ${theme.accentSecondary}88` : `0 0 18px ${theme.accentSecondary}`,
                  }}
                />

                {idx === 0 && connectorText && (
                  <span
                    style={{
                      position: 'relative',
                      marginLeft: 180,
                      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                      fontSize: 18,
                      fontWeight: 700,
                      letterSpacing: '0.1em',
                      padding: '4px 12px',
                      borderRadius: 999,
                      backgroundColor: isLight ? theme.cardBg : theme.bg,
                      border: `1px solid ${cardBorder}`,
                      color: theme.accentPrimary,
                      boxShadow: isLight ? '0 4px 12px rgba(15,23,42,0.06)' : 'none',
                      textTransform: 'uppercase',
                    }}
                  >
                    {connectorText}
                  </span>
                )}
              </div>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};
