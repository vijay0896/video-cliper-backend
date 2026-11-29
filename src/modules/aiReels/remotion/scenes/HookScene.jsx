import React from 'react';
import { interpolate, spring, useVideoConfig } from 'remotion';
import { TechIcon, resolveAccentColor } from '../components/TechIcons.jsx';

export const HookScene = ({ motionPlan, frame, theme }) => {
  const { fps } = useVideoConfig();
  const items = (motionPlan.items || []).slice(0, 4);
  const isLight = Boolean(theme.isLight);
  const cardBorder = theme.cardBorder || theme.border;
  const cardShadow = theme.cardShadow || '0 12px 32px rgba(0,0,0,0.4)';

  const heroEnter = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 120 },
  });

  const glowPulse = interpolate(Math.sin(frame / 10), [-1, 1], [0.16, 0.36]);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 24,
        width: '100%',
      }}
    >
      {/* Hero Focal Card */}
      <div
        style={{
          position: 'relative',
          padding: '38px 34px',
          borderRadius: 28,
          backgroundColor: theme.cardBg,
          border: `2px solid ${theme.accentPrimary}`,
          boxShadow: isLight
            ? `0 16px 40px rgba(15, 23, 42, 0.10), 0 0 28px rgba(37, 99, 235, 0.10)`
            : `0 24px 60px rgba(0,0,0,0.55), 0 0 46px rgba(56, 189, 248, ${glowPulse})`,
          transform: `translateY(${(1 - heroEnter) * 40}px) scale(${0.94 + heroEnter * 0.06})`,
          opacity: heroEnter,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 5,
            background: `linear-gradient(90deg, ${theme.accentPrimary}, ${theme.accentSecondary})`,
          }}
        />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 22 }}>
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: 20,
              backgroundColor: isLight ? `${theme.accentPrimary}14` : `${theme.accentPrimary}1F`,
              border: `1.5px solid ${theme.accentPrimary}${isLight ? '38' : '55'}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <TechIcon name={items[0]?.icon || 'rocket'} color={theme.accentPrimary} size={40} />
          </div>

          <span
            style={{
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              fontSize: 22,
              fontWeight: 700,
              letterSpacing: '0.12em',
              padding: '10px 18px',
              borderRadius: 999,
              backgroundColor: isLight ? `${theme.accentSecondary}16` : `${theme.accentSecondary}22`,
              border: `1px solid ${theme.accentSecondary}${isLight ? '44' : '66'}`,
              color: theme.accentSecondary,
              textTransform: 'uppercase',
            }}
          >
            {items[0]?.badge || motionPlan.pillTag || 'DEEP DIVE'}
          </span>
        </div>

        <div
          style={{
            fontSize: 40,
            fontWeight: 800,
            color: theme.textPrimary,
            lineHeight: 1.2,
            marginBottom: 10,
          }}
        >
          {items[0]?.title || motionPlan.headline}
        </div>
        {items[0]?.subtitle && (
          <div
            style={{
              fontSize: 28,
              fontWeight: 500,
              color: theme.textMuted,
              lineHeight: 1.35,
            }}
          >
            {items[0].subtitle}
          </div>
        )}
      </div>

      {/* Supporting Stat / Impact Cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        {items.slice(1).map((item, idx) => {
          const cardEnter = spring({
            frame: Math.max(0, frame - (idx + 1) * 9),
            fps,
            config: { damping: 14, stiffness: 130 },
          });
          const itemAccent = resolveAccentColor(item.accent, theme);

          return (
            <div
              key={idx}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 22,
                padding: '24px 28px',
                borderRadius: 22,
                backgroundColor: theme.cardBg,
                border: `1.5px solid ${isLight ? cardBorder : `${itemAccent}44`}`,
                boxShadow: cardShadow,
                transform: `translateY(${(1 - cardEnter) * 32}px)`,
                opacity: cardEnter,
              }}
            >
              <div
                style={{
                  width: 60,
                  height: 60,
                  borderRadius: 16,
                  backgroundColor: isLight ? `${itemAccent}14` : `${itemAccent}1F`,
                  border: `1px solid ${itemAccent}${isLight ? '38' : '55'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <TechIcon name={item.icon} color={itemAccent} size={32} />
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 30, fontWeight: 700, color: theme.textPrimary, lineHeight: 1.25 }}>
                  {item.title}
                </div>
                {item.subtitle && (
                  <div style={{ fontSize: 23, color: theme.textMuted, marginTop: 4, lineHeight: 1.3 }}>
                    {item.subtitle}
                  </div>
                )}
              </div>

              {item.badge && (
                <span
                  style={{
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                    fontSize: 19,
                    fontWeight: 700,
                    padding: '7px 14px',
                    borderRadius: 10,
                    backgroundColor: isLight ? `${itemAccent}18` : `${itemAccent}22`,
                    color: itemAccent,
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
    </div>
  );
};
