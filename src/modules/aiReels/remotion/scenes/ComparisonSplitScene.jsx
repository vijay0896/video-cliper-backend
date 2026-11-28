import React from 'react';
import { spring, useVideoConfig } from 'remotion';
import { TechIcon, resolveAccentColor } from '../components/TechIcons.jsx';

export const ComparisonSplitScene = ({ motionPlan, frame, theme }) => {
  const { fps } = useVideoConfig();
  const items = motionPlan.items || [];

  const leftItems = items.filter((it) => it.accent === 'red');
  const rightItems = items.filter((it) => it.accent !== 'red');

  // If items weren't explicitly tagged with red/non-red, split cleanly across the list
  const problemList = leftItems.length > 0 ? leftItems : items.slice(0, Math.ceil(items.length / 2));
  const solutionList = rightItems.length > 0 && leftItems.length > 0 ? rightItems : items.slice(Math.ceil(items.length / 2));

  const leftEnter = spring({ frame, fps, config: { damping: 14, stiffness: 125 } });
  const rightEnter = spring({ frame: Math.max(0, frame - 10), fps, config: { damping: 14, stiffness: 125 } });

  const renderPanel = (title, tag, accentHex, list, enter, direction) => (
    <div
      style={{
        flex: 1,
        padding: '26px 24px',
        borderRadius: 24,
        backgroundColor: theme.cardBg,
        border: `2px solid ${accentHex}66`,
        boxShadow: `0 18px 40px rgba(0, 0, 0, 0.48), 0 0 28px ${accentHex}1A`,
        transform: `translateX(${(1 - enter) * direction * 65}px)`,
        opacity: enter,
        display: 'flex',
        flexDirection: 'column',
        gap: 18,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: `1px solid ${theme.border}`, paddingBottom: 14 }}>
        <span style={{ fontSize: 28, fontWeight: 800, color: theme.textPrimary }}>{title}</span>
        <span
          style={{
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: 17,
            fontWeight: 700,
            padding: '5px 12px',
            borderRadius: 999,
            backgroundColor: `${accentHex}22`,
            color: accentHex,
          }}
        >
          {tag}
        </span>
      </div>

      {list.map((it, idx) => (
        <div
          key={idx}
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 14,
            padding: '16px 16px',
            borderRadius: 16,
            backgroundColor: 'rgba(255, 255, 255, 0.03)',
            border: `1px solid ${accentHex}33`,
          }}
        >
          <div style={{ marginTop: 2, flexShrink: 0 }}>
            <TechIcon name={it.icon} color={resolveAccentColor(it.accent, theme)} size={28} />
          </div>
          <div>
            <div style={{ fontSize: 25, fontWeight: 700, color: theme.textPrimary, lineHeight: 1.25 }}>
              {it.title}
            </div>
            {it.subtitle && (
              <div style={{ fontSize: 20, color: theme.textMuted, marginTop: 4, lineHeight: 1.3 }}>
                {it.subtitle}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22, width: '100%' }}>
      {renderPanel('Naive Approach', 'BOTTLENECK', '#EF4444', problemList, leftEnter, -1)}
      {renderPanel('Production Design', 'SCALABLE', '#10B981', solutionList, rightEnter, 1)}
    </div>
  );
};
