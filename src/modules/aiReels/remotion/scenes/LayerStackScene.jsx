import React from 'react';
import { spring, useVideoConfig } from 'remotion';
import { TechIcon, resolveAccentColor } from '../components/TechIcons.jsx';
import { getCardStaggerFrame } from '../stagger.js';

export const LayerStackScene = ({ motionPlan, frame, sceneFrames = 180, theme }) => {
  const { fps } = useVideoConfig();
  const items = (motionPlan.items || []).slice(0, 5);
  const compact = items.length >= 4;
  const isLight = Boolean(theme.isLight);
  const cardBorder = theme.cardBorder || theme.border;
  const cardShadow = theme.cardShadow || '0 14px 30px rgba(0, 0, 0, 0.45)';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? 18 : 26, width: '100%' }}>
      {items.map((item, idx) => {
        const delay = getCardStaggerFrame(idx, items.length, sceneFrames);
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
              gap: 22,
              padding: compact ? '22px 30px' : '30px 36px',
              borderRadius: 22,
              backgroundColor: theme.cardBg,
              border: `1.5px solid ${cardBorder}`,
              borderLeft: `9px solid ${accent}`,
              boxShadow: isLight ? cardShadow : `${cardShadow}, inset 0 0 28px ${accent}0D`,
              transform: `translateX(${offsetX}px)`,
              opacity: enter,
            }}
          >
            <div
              style={{
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                fontSize: 28,
                fontWeight: 800,
                color: accent,
                minWidth: 56,
              }}
            >
              L{idx + 1}
            </div>

            <div
              style={{
                width: compact ? 62 : 72,
                height: compact ? 62 : 72,
                borderRadius: 16,
                backgroundColor: isLight ? `${accent}14` : `${accent}1E`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <TechIcon name={item.icon} color={accent} size={compact ? 33 : 38} />
            </div>

            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: compact ? 31 : 36, fontWeight: 700, color: theme.textPrimary, lineHeight: 1.2 }}>
                {item.title}
              </div>
              {item.subtitle && (
                <div style={{ fontSize: compact ? 24 : 27, color: theme.textMuted, marginTop: 5 }}>
                  {item.subtitle}
                </div>
              )}
            </div>

            {item.badge && (
              <span
                style={{
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  fontSize: 21,
                  fontWeight: 700,
                  padding: '8px 16px',
                  borderRadius: 10,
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
