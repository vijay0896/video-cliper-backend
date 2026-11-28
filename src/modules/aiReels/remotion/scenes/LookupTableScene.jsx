import React from 'react';
import { spring, useVideoConfig } from 'remotion';
import { TechIcon, resolveAccentColor } from '../components/TechIcons.jsx';

export const LookupTableScene = ({ motionPlan, frame, theme }) => {
  const { fps } = useVideoConfig();
  const items = (motionPlan.items || []).slice(0, 5);

  const containerEnter = spring({
    frame,
    fps,
    config: { damping: 16, stiffness: 120 },
  });

  // Cycle active highlighted row gently as scene plays
  const activeStep = Math.min(
    items.length - 1,
    Math.floor(Math.max(0, frame - 10) / 22) % Math.max(1, items.length)
  );

  return (
    <div
      style={{
        width: '100%',
        borderRadius: 24,
        backgroundColor: theme.cardBg,
        border: `1.5px solid ${theme.border}`,
        boxShadow: '0 22px 50px rgba(0, 0, 0, 0.55)',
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
          padding: '18px 26px',
          backgroundColor: 'rgba(255, 255, 255, 0.03)',
          borderBottom: `1px solid ${theme.border}`,
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
          fontSize: 20,
          letterSpacing: '0.1em',
          color: theme.textMuted,
          textTransform: 'uppercase',
        }}
      >
        <span>KEY / RECORD</span>
        <span>TARGET / STATUS</span>
      </div>

      {/* Animated Rows */}
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {items.map((item, idx) => {
          const rowEnter = spring({
            frame: Math.max(0, frame - idx * 6),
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
                gap: 18,
                padding: items.length >= 4 ? '20px 26px' : '24px 26px',
                borderBottom: idx < items.length - 1 ? `1px solid ${theme.border}` : 'none',
                backgroundColor: isHighlighted ? `${accent}18` : 'transparent',
                boxShadow: isHighlighted ? `inset 5px 0 0 ${accent}` : 'none',
                opacity: rowEnter,
              }}
            >
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 12,
                  backgroundColor: `${accent}1F`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <TechIcon name={item.icon} color={accent} size={26} />
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                    fontSize: 26,
                    fontWeight: 700,
                    color: isHighlighted ? accent : theme.textPrimary,
                  }}
                >
                  {item.title}
                </div>
                {item.subtitle && (
                  <div style={{ fontSize: 21, color: theme.textMuted, marginTop: 3 }}>
                    {item.subtitle}
                  </div>
                )}
              </div>

              <span
                style={{
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  fontSize: 19,
                  fontWeight: 700,
                  padding: '6px 14px',
                  borderRadius: 8,
                  backgroundColor: isHighlighted ? accent : `${accent}20`,
                  color: isHighlighted ? theme.bg : accent,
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
