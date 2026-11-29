import React from 'react';
import { interpolate, spring, useVideoConfig } from 'remotion';
import { TechIcon, resolveAccentColor } from '../components/TechIcons.jsx';
import { getCardStaggerFrame } from '../stagger.js';

export const HookScene = ({ motionPlan, frame, sceneFrames = 180, theme }) => {
  const { fps } = useVideoConfig();
  const items = (motionPlan.items || []).slice(0, 4);
  const compact = items.length >= 4;
  const isLight = Boolean(theme.isLight);
  const cardBorder = theme.cardBorder || theme.border;
  const cardShadow = theme.cardShadow || '0 14px 36px rgba(0,0,0,0.42)';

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
        gap: compact ? 20 : 26,
        width: '100%',
      }}
    >
      {/* Hero Focal Card */}
      <div
        style={{
          position: 'relative',
          padding: compact ? '34px 36px' : '44px 40px',
          borderRadius: 28,
          backgroundColor: theme.cardBg,
          border: `2px solid ${theme.accentPrimary}`,
          boxShadow: isLight
            ? '0 16px 40px rgba(15, 23, 42, 0.10), 0 0 28px rgba(37, 99, 235, 0.10)'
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
            height: 6,
            background: `linear-gradient(90deg, ${theme.accentPrimary}, ${theme.accentSecondary})`,
          }}
        />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 22 }}>
          <div
            style={{
              width: 82,
              height: 82,
              borderRadius: 22,
              backgroundColor: isLight ? `${theme.accentPrimary}14` : `${theme.accentPrimary}1F`,
              border: `1.5px solid ${theme.accentPrimary}${isLight ? '38' : '55'}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <TechIcon name={items[0]?.icon || 'rocket'} color={theme.accentPrimary} size={46} />
          </div>

          <span
            style={{
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              fontSize: 24,
              fontWeight: 700,
              letterSpacing: '0.12em',
              padding: '10px 20px',
              borderRadius: 999,
              backgroundColor: isLight ? `${theme.accentSecondary}16` : `${theme.accentSecondary}22`,
              border: `1px solid ${theme.accentSecondary}${isLight ? '44' : '66'}`,
              color: theme.accentSecondary,
              textTransform: 'uppercase',
            }}
          >
            {items[0]?.badge || motionPlan.pillTag || 'REAL SCENARIO'}
          </span>
        </div>

        <div
          style={{
            fontSize: 46,
            fontWeight: 800,
            color: theme.textPrimary,
            lineHeight: 1.18,
            marginBottom: 12,
          }}
        >
          {items[0]?.title || motionPlan.headline}
        </div>
        {items[0]?.subtitle && (
          <div
            style={{
              fontSize: 32,
              fontWeight: 500,
              color: theme.textMuted,
              lineHeight: 1.32,
            }}
          >
            {items[0].subtitle}
          </div>
        )}
      </div>

      {/* Supporting Stat / Impact Cards */}
      {items.length > 1 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? 16 : 22 }}>
          {items.slice(1).map((item, idx) => {
            const delay = getCardStaggerFrame(idx + 1, items.length, sceneFrames);
            const cardEnter = spring({
              frame: Math.max(0, frame - delay),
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
                  gap: 24,
                  padding: compact ? '24px 30px' : '28px 34px',
                  borderRadius: 24,
                  backgroundColor: theme.cardBg,
                  border: `1.5px solid ${isLight ? cardBorder : `${itemAccent}44`}`,
                  boxShadow: cardShadow,
                  transform: `translateY(${(1 - cardEnter) * 32}px)`,
                  opacity: cardEnter,
                }}
              >
                <div
                  style={{
                    width: 68,
                    height: 68,
                    borderRadius: 18,
                    backgroundColor: isLight ? `${itemAccent}14` : `${itemAccent}1F`,
                    border: `1px solid ${itemAccent}${isLight ? '38' : '55'}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <TechIcon name={item.icon} color={itemAccent} size={36} />
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 35, fontWeight: 700, color: theme.textPrimary, lineHeight: 1.22 }}>
                    {item.title}
                  </div>
                  {item.subtitle && (
                    <div style={{ fontSize: 27, color: theme.textMuted, marginTop: 5, lineHeight: 1.3 }}>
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
                      borderRadius: 12,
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
      )}
    </div>
  );
};
