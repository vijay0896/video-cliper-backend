import React from 'react';
import { spring, useVideoConfig } from 'remotion';
import { TechIcon, resolveAccentColor } from '../components/TechIcons.jsx';

export const ComparisonSplitScene = ({ motionPlan, frame, theme }) => {
  const { fps } = useVideoConfig();
  const isLight = Boolean(theme.isLight);

  let problemList = Array.isArray(motionPlan.problemItems) ? motionPlan.problemItems : [];
  let solutionList = Array.isArray(motionPlan.solutionItems) ? motionPlan.solutionItems : [];

  if (problemList.length === 0 || solutionList.length === 0) {
    const items = motionPlan.items || [];
    const redItems = items.filter((it) => it.accent === 'red');
    const nonRedItems = items.filter((it) => it.accent !== 'red');

    if (redItems.length > 0 && nonRedItems.length > 0) {
      problemList = redItems;
      solutionList = nonRedItems;
    } else {
      const mid = Math.max(1, Math.floor(items.length / 2));
      problemList = items.slice(0, mid);
      solutionList = items.slice(mid);
    }
  }

  // Strictly prevent any identical item titles from appearing in both panels
  const problemTitles = new Set(problemList.map((it) => String(it.title || '').toLowerCase().trim()));
  solutionList = solutionList.filter(
    (it) => !problemTitles.has(String(it.title || '').toLowerCase().trim())
  );

  const leftEnter = spring({ frame, fps, config: { damping: 14, stiffness: 125 } });
  const rightEnter = spring({ frame: Math.max(0, frame - 10), fps, config: { damping: 14, stiffness: 125 } });

  const problemAccent = isLight ? '#DC2626' : '#EF4444';
  const problemBg = isLight ? '#FEF2F2' : theme.cardBg;
  const problemItemBg = isLight ? '#FFFFFF' : 'rgba(255, 255, 255, 0.03)';
  const problemItemBorder = isLight ? '#FECACA' : '#EF444433';

  const solutionAccent = isLight ? '#059669' : '#10B981';
  const solutionBg = isLight ? '#ECFDF5' : theme.cardBg;
  const solutionItemBg = isLight ? '#FFFFFF' : 'rgba(255, 255, 255, 0.03)';
  const solutionItemBorder = isLight ? '#A7F3D0' : '#10B98133';

  const renderPanel = ({
    title,
    tag,
    panelBg,
    accentHex,
    itemBg,
    itemBorder,
    list,
    enter,
    direction,
    defaultAccent,
  }) => (
    <div
      style={{
        flex: 1,
        padding: '26px 24px',
        borderRadius: 24,
        backgroundColor: panelBg,
        border: `2px solid ${isLight ? accentHex : `${accentHex}66`}`,
        boxShadow: isLight
          ? '0 12px 28px rgba(15, 23, 42, 0.08)'
          : `0 18px 40px rgba(0, 0, 0, 0.48), 0 0 28px ${accentHex}1A`,
        transform: `translateX(${(1 - enter) * direction * 65}px)`,
        opacity: enter,
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: `1px solid ${isLight ? itemBorder : theme.border}`,
          paddingBottom: 14,
        }}
      >
        <span style={{ fontSize: 28, fontWeight: 800, color: theme.textPrimary }}>{title}</span>
        <span
          style={{
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: 17,
            fontWeight: 700,
            padding: '5px 12px',
            borderRadius: 999,
            backgroundColor: isLight ? `${accentHex}1A` : `${accentHex}22`,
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
            padding: '16px 18px',
            borderRadius: 16,
            backgroundColor: itemBg,
            border: `1px solid ${itemBorder}`,
          }}
        >
          <div style={{ marginTop: 2, flexShrink: 0 }}>
            <TechIcon
              name={it.icon}
              color={resolveAccentColor(it.accent || defaultAccent, theme)}
              size={28}
            />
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
      {renderPanel({
        title: 'Naive Approach',
        tag: 'BOTTLENECK',
        panelBg: problemBg,
        accentHex: problemAccent,
        itemBg: problemItemBg,
        itemBorder: problemItemBorder,
        list: problemList,
        enter: leftEnter,
        direction: -1,
        defaultAccent: 'red',
      })}
      {renderPanel({
        title: 'Production Design',
        tag: 'SCALABLE',
        panelBg: solutionBg,
        accentHex: solutionAccent,
        itemBg: solutionItemBg,
        itemBorder: solutionItemBorder,
        list: solutionList,
        enter: rightEnter,
        direction: 1,
        defaultAccent: 'emerald',
      })}
    </div>
  );
};
