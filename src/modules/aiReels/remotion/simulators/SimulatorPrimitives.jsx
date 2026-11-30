import React from 'react';
import { interpolate, spring } from 'remotion';
import { FONT_MONO, resolveTonePalette } from './simulatorUtils.js';

/**
 * Shared Dark-Blueprint surface card container with subtle top border and spring entrance.
 */
export const BlueprintCard = ({
  theme,
  frame = 0,
  fps = 30,
  delay = 0,
  borderColor,
  padding = '32px 34px',
  style = {},
  children,
}) => {
  const enter = spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: { damping: 16, stiffness: 135 },
  });

  const isLight = Boolean(theme.isLight);
  const resolvedBorder = borderColor || theme.cardBorder || 'rgba(255, 255, 255, 0.12)';

  return (
    <div
      style={{
        width: '100%',
        borderRadius: 22,
        backgroundColor: theme.cardBg || '#11161F',
        border: `1.5px solid ${resolvedBorder}`,
        boxShadow: isLight
          ? '0 14px 32px rgba(15, 23, 42, 0.08)'
          : '0 22px 54px rgba(0, 0, 0, 0.65)',
        padding,
        opacity: enter,
        transform: `translateY(${interpolate(enter, [0, 1], [20, 0])}px) scale(${0.97 + enter * 0.03})`,
        overflow: 'hidden',
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/**
 * Shared dark macOS-style simulator chrome top bar.
 */
export const TerminalHeaderBar = ({ title, rightBadge, rightTone = 'info', theme }) => {
  const isLight = Boolean(theme.isLight);
  const palette = resolveTonePalette(rightTone, theme);

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 14,
        padding: '16px 24px',
        backgroundColor: isLight ? '#F1F5F9' : 'rgba(255, 255, 255, 0.03)',
        borderBottom: `1px solid ${theme.cardBorder || 'rgba(255, 255, 255, 0.12)'}`,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
        <span style={{ width: 12, height: 12, borderRadius: 999, backgroundColor: '#EF4444' }} />
        <span style={{ width: 12, height: 12, borderRadius: 999, backgroundColor: '#F59E0B' }} />
        <span style={{ width: 12, height: 12, borderRadius: 999, backgroundColor: '#10B981' }} />
        {title && (
          <span
            style={{
              marginLeft: 8,
              fontFamily: FONT_MONO,
              fontSize: 21,
              fontWeight: 700,
              color: theme.textMuted || '#94A3B8',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {title}
          </span>
        )}
      </div>

      {rightBadge && (
        <span
          style={{
            padding: '6px 14px',
            borderRadius: 999,
            backgroundColor: palette.bg,
            border: `1.5px solid ${palette.border}`,
            fontFamily: FONT_MONO,
            fontSize: 18,
            fontWeight: 800,
            color: palette.color,
            whiteSpace: 'nowrap',
          }}
        >
          {rightBadge}
        </span>
      )}
    </div>
  );
};
