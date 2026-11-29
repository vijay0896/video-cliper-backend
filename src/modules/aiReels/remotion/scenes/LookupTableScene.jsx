import React from 'react';
import { spring, useVideoConfig } from 'remotion';
import { TechIcon, resolveAccentColor } from '../components/TechIcons.jsx';
import { getCardStaggerFrame } from '../stagger.js';

export const LookupTableScene = ({ motionPlan, frame, sceneFrames = 180, theme }) => {
  const { fps } = useVideoConfig();
  const items = (motionPlan.items || []).slice(0, 5);
  const compact = items.length >= 4;
  const isLight = Boolean(theme.isLight);
  const cardBorder = theme.cardBorder || theme.border;
  const cardShadow = theme.cardShadow || '0 22px 50px rgba(0, 0, 0, 0.55)';

  const containerEnter = spring({
    frame,
    fps,
    config: { damping: 16, stiffness: 120 },
  });

  const stepFrames = Math.max(18, Math.round((sceneFrames * 0.78) / Math.max(1, items.length)));
  const activeStep = Math.min(
    items.length - 1,
    Math.floor(Math.max(0, frame - 8) / stepFrames) % Math.max(1, items.length)
  );

  return (
    <div
      style={{
        width: '100%',
        borderRadius: 26,
        backgroundColor: theme.cardBg,
        border: `1.5px solid ${cardBorder}`,
        boxShadow: cardShadow,
        overflow: 'hidden',
        transform: `translateY(${(1 - containerEnter) * 32}px)`,
        opacity: containerEnter,
      }}
    >
      {/* Table Top Chrome */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '22px 32px',
          backgroundColor: isLight ? '#F1F5F9' : 'rgba(255, 255, 255, 0.03)',
          borderBottom: `1px solid ${cardBorder}`,
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
          fontSize: 23,
          letterSpacing: '0.1em',
          color: theme.textMuted,
          textTransform: 'uppercase',
          fontWeight: isLight ? 700 : 500,
        }}
      >
        <span>KEY / RECORD</span>
        <span>TARGET / STATUS</span>
      </div>

      {/* Animated Rows */}
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {items.map((item, idx) => {
          const delay = getCardStaggerFrame(idx, items.length, sceneFrames);
          const rowEnter = spring({
            frame: Math.max(0, frame - delay),
            fps,
            config: { damping: 15, stiffness: 140 },
          });
          const isHighlighted = idx === activeStep;
          const accent = resolveAccentColor(item.accent, theme);

          return (
            <div
              key={idx}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 20,
                padding: compact ? '22px 30px' : '28px 32px',
                borderBottom: idx < items.length - 1 ? `1px solid ${cardBorder}` : 'none',
                backgroundColor: isHighlighted ? `${accent}${isLight ? '12' : '18'}` : 'transparent',
                boxShadow: isHighlighted ? `inset 7px 0 0 ${accent}` : 'none',
                opacity: rowEnter,
              }}
            >
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 14,
                  backgroundColor: isLight ? `${accent}14` : `${accent}1F`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <TechIcon name={item.icon} color={accent} size={31} />
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                    fontSize: 31,
                    fontWeight: 700,
                    color: isHighlighted ? accent : theme.textPrimary,
                  }}
                >
                  {item.title}
                </div>
                {item.subtitle && (
                  <div style={{ fontSize: 25, color: theme.textMuted, marginTop: 4 }}>
                    {item.subtitle}
                  </div>
                )}
              </div>

              <span
                style={{
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  fontSize: 22,
                  fontWeight: 700,
                  padding: '8px 16px',
                  borderRadius: 10,
                  backgroundColor: isHighlighted ? accent : `${accent}1C`,
                  color: isHighlighted ? (isLight ? '#FFFFFF' : theme.bg) : accent,
                  textTransform: 'uppercase',
                  flexShrink: 0,
                }}
              >
                {item.badge || (isHighlighted ? 'MATCHED' : 'INDEX')}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
