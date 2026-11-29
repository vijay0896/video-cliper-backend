import React from 'react';
import { spring, useVideoConfig } from 'remotion';
import { TechIcon, resolveAccentColor } from '../components/TechIcons.jsx';

export const RecapScene = ({ motionPlan, frame, theme }) => {
  const { fps } = useVideoConfig();
  const items = (motionPlan.items || []).slice(0, 5);
  const compact = items.length >= 4;
  const isLight = Boolean(theme.isLight);
  const cardBorder = theme.cardBorder || theme.border;
  const cardShadow = theme.cardShadow || '0 14px 34px rgba(0, 0, 0, 0.45)';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? 16 : 22, width: '100%' }}>
      {items.map((item, idx) => {
        const enter = spring({
          frame: Math.max(0, frame - idx * 9),
          fps,
          config: { damping: 13, stiffness: 145 },
        });
        const accent = resolveAccentColor(item.accent || 'emerald', theme);

        return (
          <div
            key={idx}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 20,
              padding: compact ? '20px 24px' : '24px 28px',
              borderRadius: 22,
              backgroundColor: theme.cardBg,
              border: `1.5px solid ${isLight ? cardBorder : `${accent}55`}`,
              boxShadow: cardShadow,
              transform: `scale(${0.92 + enter * 0.08}) translateY(${(1 - enter) * 20}px)`,
              opacity: enter,
            }}
          >
            <div
              style={{
                width: compact ? 52 : 60,
                height: compact ? 52 : 60,
                borderRadius: 999,
                backgroundColor: isLight ? `${accent}16` : `${accent}24`,
                border: `2px solid ${accent}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                fontSize: 22,
                fontWeight: 800,
                color: accent,
                flexShrink: 0,
              }}
            >
              {String(idx + 1).padStart(2, '0')}
            </div>

            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: compact ? 27 : 30, fontWeight: 700, color: theme.textPrimary, lineHeight: 1.25 }}>
                {item.title}
              </div>
              {item.subtitle && (
                <div style={{ fontSize: compact ? 20 : 23, color: theme.textMuted, marginTop: 4 }}>
                  {item.subtitle}
                </div>
              )}
            </div>

            <TechIcon name={item.icon || 'check'} color={accent} size={30} />
          </div>
        );
      })}
    </div>
  );
};
