import React from 'react';
import { Easing, interpolate, spring, useVideoConfig } from 'remotion';
import { SystemAssetBadge } from '../SystemNodeCard.jsx';
import {
  FONT_MONO,
  FONT_SANS,
  formatCounterNumber,
  getSceneBeats,
  resolveTonePalette,
} from './simulatorUtils.js';
import { BlueprintCard, TerminalHeaderBar } from './SimulatorPrimitives.jsx';
export {
  BarComparisonChart,
  BarComparisonChart as BarComparisonSimulator,
} from './BarComparisonChart.jsx';
export { ServerConnectionVisualizer as ResourceGaugeSimulator } from '../ServerConnectionVisualizer.jsx';

/**
 * Simulator 1: Rolling Numeric Counter + Scaled Dot-Matrix Grid + Real Impact Rows (`stat_counter`)
 */
export const StatCounterSimulator = ({ data, frame, sceneFrames, theme, sceneText = '' }) => {
  const { fps } = useVideoConfig();
  const beats = getSceneBeats(frame, sceneFrames);
  const orange = theme.accentPrimary || '#F97316';

  const startVal = Number(data.startValue) || 0;
  const endVal = Number(data.endValue ?? 900000);
  const countProgress = interpolate(frame, [0, Math.max(24, beats.beat3Start)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const liveValue = Math.round(interpolate(countProgress, [0, 1], [startVal, endVal]));

  // Map dot ratio onto a dense 160-dot (16x10) visual grid for crisp mobile legibility
  const gridSlots = 160;
  const rawTotal = Math.max(10, Number(data.totalDots) || 500);
  const rawHighlight = Math.max(1, Math.min(rawTotal, Number(data.highlightDots) || 50));
  const targetLitCount = Math.max(4, Math.min(gridSlots, Math.round((rawHighlight / rawTotal) * gridSlots)));
  const revealedLitDots = Math.round(
    interpolate(frame, [6, Math.max(26, beats.beat3Start - 6)], [0, targetLitCount], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    })
  );

  const impactRows = Array.isArray(data.impactRows) ? data.impactRows.slice(0, 3) : [];
  const stateBlob = `${data.matrixTitle || ''} ${data.valueSuffix || ''} ${data.gridLabel || ''} ${data.statusBadge || ''} ${impactRows[0]?.title || ''} ${impactRows[0]?.badge || ''}`;
  const isFailOpen = /fail[- ]?open|bypass|traffic allowed/i.test(stateBlob);
  const resolvedFinalBadge =
    data.statusBadge ||
    data.peakBadge ||
    (isFailOpen ? 'FAIL-OPEN ACTIVE · TRAFFIC ALLOWED' : impactRows[0]?.badge || 'THRESHOLD HIT');
  const resolvedStreamBadge =
    data.streamBadge || (isFailOpen ? 'FAIL-OPEN MODE' : 'STREAMING');
  const resolvedFinalTone =
    data.statusTone || (isFailOpen ? 'warn' : impactRows[0]?.status || 'warn');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, width: '100%' }}>
      {/* Counter & Matrix Blueprint Card */}
      <BlueprintCard theme={theme} frame={frame} fps={fps} padding="0">
        <TerminalHeaderBar
          title={data.matrixTitle || 'LIVE TELEMETRY COUNTER'}
          rightBadge={beats.beatIndex === 2 ? resolvedFinalBadge : resolvedStreamBadge}
          rightTone={beats.beatIndex === 2 ? resolvedFinalTone : 'info'}
          theme={theme}
        />

        <div style={{ padding: '28px 30px', display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 18 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 64,
                  fontWeight: 900,
                  lineHeight: 1.05,
                  letterSpacing: '-0.02em',
                  color: orange,
                }}
              >
                {data.valuePrefix || ''}
                {formatCounterNumber(liveValue)}
              </div>
              {data.valueSuffix && (
                <div
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 22,
                    fontWeight: 800,
                    letterSpacing: '0.1em',
                    color: theme.textPrimary || '#F8FAFC',
                    textTransform: 'uppercase',
                  }}
                >
                  {data.valueSuffix}
                </div>
              )}
            </div>
            <SystemAssetBadge
              iconKey={data.iconKey}
              label={`${data.matrixTitle || ''} ${data.valueSuffix || ''}`}
              sceneText={sceneText}
              isActive={beats.beatIndex >= 1}
              isLight={Boolean(theme.isLight)}
              size={60}
            />
          </div>

          {/* 16x10 Dot Matrix Scale Visualizer */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(16, 1fr)',
              gap: 10,
              padding: '18px 20px',
              borderRadius: 16,
              backgroundColor: Boolean(theme.isLight) ? '#F8FAFC' : 'rgba(255,255,255,0.03)',
              border: `1px solid ${theme.cardBorder || 'rgba(255,255,255,0.1)'}`,
            }}
          >
            {Array.from({ length: gridSlots }).map((_, idx) => {
              const lit = idx < revealedLitDots;
              return (
                <div
                  key={idx}
                  style={{
                    width: 14,
                    height: 14,
                    borderRadius: 999,
                    backgroundColor: lit
                      ? orange
                      : Boolean(theme.isLight)
                        ? 'rgba(15, 23, 42, 0.14)'
                        : 'rgba(255, 255, 255, 0.14)',
                    boxShadow: lit ? `0 0 10px ${orange}AA` : 'none',
                  }}
                />
              );
            })}
          </div>

          {data.gridLabel && (
            <div
              style={{
                fontFamily: FONT_MONO,
                fontSize: 19,
                fontWeight: 700,
                color: theme.textMuted || '#94A3B8',
                letterSpacing: '0.04em',
              }}
            >
              {data.gridLabel}
            </div>
          )}
        </div>
      </BlueprintCard>

      {/* Real-world Impact Rows surfacing on Beat 2/3 */}
      {impactRows.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {impactRows.map((row, idx) => {
            const delay = Math.max(12, Math.round(beats.beat2Start + idx * 10));
            const rowEnter = spring({
              frame: Math.max(0, frame - delay),
              fps,
              config: { damping: 15, stiffness: 150 },
            });
            const palette = resolveTonePalette(row.status || 'danger', theme);

            return (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 16,
                  padding: '18px 24px',
                  borderRadius: 18,
                  backgroundColor: theme.cardBg || '#11161F',
                  border: `1.5px solid ${palette.border}`,
                  opacity: rowEnter,
                  transform: `translateY(${interpolate(rowEnter, [0, 1], [16, 0])}px)`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
                  <SystemAssetBadge
                    iconKey={row.iconKey}
                    label={`${row.title} ${row.subtitle || ''}`}
                    sceneText={sceneText}
                    isActive={row.status === 'warn' || row.status === 'danger'}
                    isCompleted={row.status === 'ok'}
                    isLight={Boolean(theme.isLight)}
                    size={44}
                  />
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontFamily: FONT_SANS,
                        fontSize: 29,
                        fontWeight: 800,
                        color: theme.textPrimary,
                      }}
                    >
                      {row.title}
                    </div>
                    {row.subtitle && (
                      <div style={{ fontSize: 22, color: theme.textMuted, marginTop: 4 }}>
                        {row.subtitle}
                      </div>
                    )}
                  </div>
                </div>
                {row.badge && (
                  <span
                    style={{
                      padding: '8px 16px',
                      borderRadius: 10,
                      backgroundColor: palette.bg,
                      border: `1.5px solid ${palette.border}`,
                      fontFamily: FONT_MONO,
                      fontSize: 20,
                      fontWeight: 800,
                      color: palette.color,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {row.badge}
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
