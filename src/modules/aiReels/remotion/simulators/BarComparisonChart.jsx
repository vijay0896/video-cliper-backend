import React from 'react';
import { spring, useVideoConfig } from 'remotion';
import { SystemAssetBadge } from '../SystemNodeCard.jsx';
import { FONT_MONO, FONT_SANS, getSceneBeats, resolveTonePalette } from './simulatorUtils.js';
import { BlueprintCard, TerminalHeaderBar } from './SimulatorPrimitives.jsx';

const formatBarNumber = (num) => {
  const val = Number(num);
  if (!Number.isFinite(val)) return '0';
  return Number.isInteger(val)
    ? val.toLocaleString('en-IN')
    : val.toLocaleString('en-IN', { maximumFractionDigits: 2 });
};

/**
 * Resolves the formatted readout above each comparison bar using explicit display strings
 * or numeric value + dynamic unit (`beforeUnit` / `afterUnit`), without hardcoding `'ms'`.
 */
const formatBarReadout = (explicitDisplay, value, unit) => {
  const rawDisplay = String(explicitDisplay || '').trim();
  const rawUnit = String(unit || '').trim();

  if (rawDisplay) {
    if (rawUnit && /^\d[\d,.]*$/.test(rawDisplay)) {
      const compactUnit = rawUnit.startsWith('/') || /^(ms|s|k\/s|m|mb|gb|x|%)$/i.test(rawUnit);
      return `${rawDisplay}${compactUnit ? '' : ' '}${rawUnit}`;
    }
    return rawDisplay;
  }

  const formattedVal = formatBarNumber(value);
  if (!rawUnit) return formattedVal;
  const compactUnit = rawUnit.startsWith('/') || /^(ms|s|k\/s|m|mb|gb|x|%)$/i.test(rawUnit);
  return `${formattedVal}${compactUnit ? '' : ' '}${rawUnit}`;
};

/**
 * Simulator 3: Animated Before-vs-After Bar Comparison with dynamic `metricTitle`,
 * explicit `beforeUnit`/`afterUnit`, and spring-pop multiplier callout (`bar_comparison`).
 */
export const BarComparisonChart = ({ data = {}, frame = 0, sceneFrames = 180, theme = {}, sceneText = '' }) => {
  const { fps } = useVideoConfig();
  const beats = getSceneBeats(frame, sceneFrames);

  const parsedBefore = Number(data.beforeValue);
  const parsedAfter = Number(data.afterValue);
  const beforeVal = Number.isFinite(parsedBefore) && parsedBefore > 0 ? parsedBefore : 100;
  const afterVal = Number.isFinite(parsedAfter) && parsedAfter > 0 ? parsedAfter : 10;
  const maxVal = Math.max(beforeVal, afterVal);

  const beforePct = Math.max(12, Math.round((beforeVal / maxVal) * 100));
  const afterPct = Math.max(8, Math.round((afterVal / maxVal) * 100));

  const redAnim = spring({
    frame: Math.max(0, frame - 6),
    fps,
    config: { damping: 15, stiffness: 110 },
  });
  const greenAnim = spring({
    frame: Math.max(0, frame - beats.beat2Start),
    fps,
    config: { damping: 14, stiffness: 120 },
  });
  const badgePop = spring({
    frame: Math.max(0, frame - beats.beat3Start),
    fps,
    config: { damping: 12, stiffness: 170 },
  });

  const maxBarPx = 360;
  const redHeight = Math.round(((beforePct / 100) * maxBarPx) * redAnim);
  const greenHeight = Math.round(((afterPct / 100) * maxBarPx) * greenAnim);

  const redPalette = resolveTonePalette('danger', theme);
  const greenPalette = resolveTonePalette('ok', theme);

  const headerTitle = String(data.metricTitle || data.chartTitle || '').trim() || 'COMPARISON';
  const beforeText = formatBarReadout(data.beforeDisplay, beforeVal, data.beforeUnit);
  const afterText = formatBarReadout(data.afterDisplay, afterVal, data.afterUnit);

  return (
    <BlueprintCard theme={theme} frame={frame} fps={fps} padding="0">
      <TerminalHeaderBar
        title={headerTitle}
        rightBadge={beats.beatIndex === 2 ? data.multiplierBadge || '~10x FASTER' : 'BENCHMARK'}
        rightTone={beats.beatIndex === 2 ? 'ok' : 'info'}
        theme={theme}
      />

      <div style={{ padding: '32px 34px', display: 'flex', flexDirection: 'column', gap: 26 }}>
        {/* Bar Plot Arena */}
        <div
          style={{
            position: 'relative',
            height: 460,
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-around',
            gap: 48,
            padding: '24px 36px 20px',
            borderRadius: 18,
            backgroundColor: Boolean(theme.isLight) ? '#F8FAFC' : 'rgba(255,255,255,0.02)',
            borderBottom: `2px solid ${theme.cardBorder || 'rgba(255,255,255,0.16)'}`,
          }}
        >
          {/* Red Before Bar */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 250 }}>
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: 32,
                fontWeight: 900,
                color: redPalette.color,
                marginBottom: 12,
                opacity: redAnim,
              }}
            >
              {beforeText}
            </span>
            <div
              style={{
                width: '100%',
                height: Math.max(24, redHeight),
                borderRadius: '18px 18px 6px 6px',
                background: `linear-gradient(180deg, ${redPalette.color} 0%, ${redPalette.bg} 100%)`,
                border: `2px solid ${redPalette.border}`,
                boxShadow: `0 0 28px ${redPalette.color}33`,
              }}
            />
          </div>

          {/* Green After Bar */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 250 }}>
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: 32,
                fontWeight: 900,
                color: greenPalette.color,
                marginBottom: 12,
                opacity: greenAnim,
              }}
            >
              {afterText}
            </span>
            <div
              style={{
                width: '100%',
                height: Math.max(20, greenHeight),
                borderRadius: '18px 18px 6px 6px',
                background: `linear-gradient(180deg, ${greenPalette.color} 0%, ${greenPalette.bg} 100%)`,
                border: `2px solid ${greenPalette.border}`,
                boxShadow: `0 0 28px ${greenPalette.color}33`,
              }}
            />
          </div>

          {/* Floating Multiplier Badge Pill */}
          <div
            style={{
              position: 'absolute',
              top: 22,
              right: 24,
              padding: '10px 20px',
              borderRadius: 999,
              backgroundColor: greenPalette.bg,
              border: `2px solid ${greenPalette.color}`,
              boxShadow: `0 0 22px ${greenPalette.color}33`,
              fontFamily: FONT_MONO,
              fontSize: 22,
              fontWeight: 900,
              color: greenPalette.color,
              opacity: badgePop,
              transform: `scale(${0.85 + badgePop * 0.15})`,
            }}
          >
            {data.multiplierBadge || '~10x BETTER'}
          </div>
        </div>

        {/* Column Footer Labels */}
        <div style={{ display: 'flex', justifyContent: 'space-around', gap: 48, padding: '0 36px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, width: 270 }}>
            <SystemAssetBadge
              iconKey={data.beforeIconKey}
              label={data.beforeLabel || 'Before'}
              sceneText={sceneText}
              isLight={Boolean(theme.isLight)}
              size={44}
            />
            <div style={{ textAlign: 'left', minWidth: 0 }}>
              <div style={{ fontFamily: FONT_MONO, fontSize: 18, color: redPalette.color, fontWeight: 800 }}>
                BEFORE
              </div>
              <div style={{ fontFamily: FONT_SANS, fontSize: 26, fontWeight: 800, color: theme.textPrimary, marginTop: 2 }}>
                {data.beforeLabel || 'Naive Approach'}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, width: 270 }}>
            <SystemAssetBadge
              iconKey={data.afterIconKey}
              label={data.afterLabel || 'After'}
              sceneText={sceneText}
              isCompleted
              isLight={Boolean(theme.isLight)}
              size={44}
            />
            <div style={{ textAlign: 'left', minWidth: 0 }}>
              <div style={{ fontFamily: FONT_MONO, fontSize: 18, color: greenPalette.color, fontWeight: 800 }}>
                AFTER
              </div>
              <div style={{ fontFamily: FONT_SANS, fontSize: 26, fontWeight: 800, color: theme.textPrimary, marginTop: 2 }}>
                {data.afterLabel || 'Optimized Path'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </BlueprintCard>
  );
};
