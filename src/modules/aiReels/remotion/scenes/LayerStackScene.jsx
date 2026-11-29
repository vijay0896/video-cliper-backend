import React from 'react';
import { spring, useVideoConfig } from 'remotion';
import { TechIcon, resolveAccentColor } from '../components/TechIcons.jsx';

export const LayerStackScene = ({ motionPlan, frame, theme }) => {
  const { fps } = useVideoConfig();
  const items = (motionPlan.items || []).slice(0, 5);
  const compact = items.length >= 4;
  const isLight = Boolean(theme.isLight);
  const cardBorder = theme.cardBorder || theme.border;
  const cardShadow = theme.cardShadow || '0 14px 30px rgba(0, 0, 0, 0.45)';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? 16 : 22, width: '100%' }}>
      {items.map((item, idx) => {
        const delay = idx * 8;
        const enter = spring({
          frame: Math.max(0, frame - delay),
          fps,
          config: { damping: 14, stiffness: 130 },
        });
        const fromLeft = idx % 2 === 0;
        const offsetX = (1 - enter) * (fromLeft ? -90 : 90);
        const accent = resolveAccentColor(item.accent, theme);

        return (
          <div
            key={idx}
            style={{
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
              gap: 20,
              padding: compact ? '20px 26px' : '26px 30px',
              borderRadius: 20,
              backgroundColor: theme.cardBg,
              border: `1.5px solid ${cardBorder}`,
              borderLeft: `8px solid ${accent}`,
              boxShadow: isLight ? cardShadow : `${cardShadow}, inset 0 0 28px ${accent}0D`,
              transform: `translateX(${offsetX}px)`,
              opacity: enter,
            }}
          >
            <div
              style={{
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                fontSize: 24,
                fontWeight: 800,
                color: accent,
                minWidth: 52,
              }}
            >
              L{idx + 1}
            </div>

            <div
              style={{
                width: compact ? 54 : 62,
                height: compact ? 54 : 62,
                borderRadius: 14,
                backgroundColor: isLight ? `${accent}14` : `${accent}1E`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <TechIcon name={item.icon} color={accent} size={compact ? 28 : 32} />
            </div>

            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: compact ? 27 : 31, fontWeight: 700, color: theme.textPrimary, lineHeight: 1.2 }}>
                {item.title}
              </div>
              {item.subtitle && (
                <div style={{ fontSize: compact ? 20 : 23, color: theme.textMuted, marginTop: 4 }}>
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
                  borderRadius: 8,
                  backgroundColor: isLight ? `${accent}16` : `${accent}20`,
                  color: accent,
                  textTransform: 'uppercase',
                  flexShrink: 0,
                }}
              >
                {item.badge}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
};
