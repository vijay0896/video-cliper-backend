import React from 'react';
import { Easing, interpolate, spring, useVideoConfig } from 'remotion';
import {
  FONT_MONO,
  FONT_SANS,
  formatCounterNumber,
  getSceneBeats,
  resolveTonePalette,
} from './simulatorUtils.js';
import { BlueprintCard, TerminalHeaderBar } from './SimulatorPrimitives.jsx';

/**
 * Simulator 1: Rolling Numeric Counter + Scaled Dot-Matrix Grid + Real Impact Rows (`stat_counter`)
 */
export const StatCounterSimulator = ({ data, frame, sceneFrames, theme }) => {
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

/**
 * Simulator 2: Interactive Server / DB Cylinder + 3-Beat Load Gauge (Healthy -> Spike -> Recovery) (`resource_gauge`)
 */
export const ResourceGaugeSimulator = ({ data, frame, sceneFrames, theme }) => {
  const { fps } = useVideoConfig();
  const beats = getSceneBeats(frame, sceneFrames);

  const baseline = Math.max(4, Math.min(40, Number(data.baselinePct ?? 12)));
  const spike = Math.max(65, Math.min(100, Number(data.spikePct ?? 100)));
  const recovered = Math.max(5, Math.min(45, Number(data.recoveredPct ?? 14)));
  const recovers = data.recovers !== false;

  let currentLoad = baseline;
  if (frame < beats.beat2Start) {
    currentLoad = interpolate(beats.beat1, [0, 1], [baseline, Math.round(baseline + (spike - baseline) * 0.35)]);
  } else if (frame < beats.beat3Start) {
    currentLoad = interpolate(beats.beat2, [0, 0.75, 1], [baseline + 25, spike, spike], {
      extrapolateRight: 'clamp',
    });
  } else if (recovers) {
    currentLoad = interpolate(beats.beat3, [0, 0.65, 1], [spike, recovered, recovered], {
      extrapolateRight: 'clamp',
    });
  } else {
    currentLoad = spike;
  }

  const roundedLoad = Math.round(currentLoad);
  const isDanger = roundedLoad >= 75;
  const isWarn = roundedLoad >= 45 && roundedLoad < 75;
  const statusTone = isDanger ? 'danger' : isWarn ? 'warn' : 'ok';
  const palette = resolveTonePalette(statusTone, theme);

  const trembleX = isDanger ? Math.sin(frame * 1.45) * 4 : 0;
  const activeMetric =
    beats.beatIndex === 0
      ? data.baselineMetric || `${Math.round(roundedLoad * 40)} ${data.unit || 'QPS'}`
      : beats.beatIndex === 1 || !recovers
        ? data.spikeMetric || `${Math.round(roundedLoad * 120)} ${data.unit || 'QPS'}`
        : data.recoveredMetric || `${Math.round(roundedLoad * 85)} ${data.unit || 'QPS'}`;

  const segments = 14;
  const activeSegments = Math.max(1, Math.round((roundedLoad / 100) * segments));
  const fixPop = spring({
    frame: Math.max(0, frame - beats.beat3Start),
    fps,
    config: { damping: 14, stiffness: 150 },
  });

  const isFailOpen = /fail[- ]?open|bypass|traffic allowed/i.test(
    `${data.fixLabel || ''} ${data.fixBadge || ''} ${data.statusBadge || ''} ${data.nodeTitle || ''} ${data.nodeSubtitle || ''}`
  );
  const headerBadge =
    beats.beatIndex === 2 && isFailOpen
      ? data.statusBadge || 'FAIL-OPEN ACTIVE'
      : isDanger
        ? 'CRITICAL LOAD'
        : beats.beatIndex === 2 && recovers
          ? data.statusBadge || 'STABILIZED'
          : 'HEALTHY';
  const headerTone =
    beats.beatIndex === 2 && isFailOpen ? data.statusTone || 'warn' : statusTone;
  const beat3BannerText =
    beats.beatIndex === 2 && isFailOpen
      ? data.fixLabel || 'Cache Down — Bypassing Rate Limit (Fail-Open)'
      : beats.beatIndex === 2 && recovers
        ? data.fixLabel || 'Rate Limit + Cache Shield Activated'
        : isDanger
          ? 'Bottleneck: Unbounded Traffic Spike'
          : 'Baseline Traffic Nominal';
  const beat3FooterBadge =
    beats.beatIndex === 2 && isFailOpen
      ? data.fixBadge || 'FAIL-OPEN ACTIVE · TRAFFIC ALLOWED'
      : beats.beatIndex === 2 && recovers
        ? data.fixBadge || 'PROTECTED'
        : isDanger
          ? 'OVERLOAD'
          : 'NOMINAL';
  const beat3FooterPalette =
    beats.beatIndex === 2 && isFailOpen
      ? resolveTonePalette('warn', theme)
      : beats.beatIndex === 2 && recovers
        ? resolveTonePalette('ok', theme)
        : palette;

  return (
    <BlueprintCard
      theme={theme}
      frame={frame}
      fps={fps}
      borderColor={palette.border}
      padding="0"
      style={{ transform: `translateX(${trembleX}px)` }}
    >
      <TerminalHeaderBar
        title={data.nodeTitle || 'PRIMARY SERVER & DB CLUSTER'}
        rightBadge={headerBadge}
        rightTone={headerTone}
        theme={theme}
      />

      <div style={{ padding: '30px', display: 'flex', flexDirection: 'column', gap: 26 }}>
        {/* Top Server Cylinder Diagram + Massive Live Percentage */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
            <div
              style={{
                width: 112,
                height: 112,
                borderRadius: 24,
                backgroundColor: palette.bg,
                border: `2px solid ${palette.border}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: `0 0 28px ${palette.color}33`,
              }}
            >
              <svg width="62" height="62" viewBox="0 0 24 24" fill="none" stroke={palette.color} strokeWidth="2">
                <ellipse cx="12" cy="5" rx="8" ry="3" />
                <path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5" />
                <path d="M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3" />
              </svg>
            </div>
            <div>
              <div style={{ fontFamily: FONT_SANS, fontSize: 34, fontWeight: 800, color: theme.textPrimary }}>
                {data.nodeTitle || 'Origin Server'}
              </div>
              <div style={{ fontFamily: FONT_MONO, fontSize: 22, color: theme.textMuted, marginTop: 6 }}>
                {data.nodeSubtitle || activeMetric}
              </div>
            </div>
          </div>

          <div style={{ textAlign: 'right' }}>
            <div
              style={{
                fontFamily: FONT_MONO,
                fontSize: 66,
                fontWeight: 900,
                color: palette.color,
                lineHeight: 1,
              }}
            >
              {roundedLoad}%
            </div>
            <div
              style={{
                fontFamily: FONT_MONO,
                fontSize: 20,
                fontWeight: 700,
                color: theme.textMuted,
                marginTop: 6,
              }}
            >
              {data.unit || 'LOAD'}
            </div>
          </div>
        </div>

        {/* Segmented Telemetry Meter Bar */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', gap: 10, height: 54 }}>
            {Array.from({ length: segments }).map((_, idx) => {
              const lit = idx < activeSegments;
              const segTone = idx >= 10 ? 'danger' : idx >= 7 ? 'warn' : 'ok';
              const segColor = resolveTonePalette(segTone, theme).color;
              return (
                <div
                  key={idx}
                  style={{
                    flex: 1,
                    borderRadius: 10,
                    backgroundColor: lit ? segColor : 'rgba(255,255,255,0.08)',
                    boxShadow: lit ? `0 0 14px ${segColor}55` : 'none',
                  }}
                />
              );
            })}
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontFamily: FONT_MONO,
              fontSize: 21,
              fontWeight: 700,
              color: palette.color,
            }}
          >
            <span>THROUGHPUT: {activeMetric}</span>
            <span>THRESHOLD: 80%</span>
          </div>
        </div>

        {/* Beat 3 Activation Banner */}
        <div
          style={{
            padding: '18px 22px',
            borderRadius: 16,
            backgroundColor: beat3FooterPalette.bg,
            border: `1.5px solid ${beat3FooterPalette.border}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
            opacity: beats.beatIndex === 2 ? fixPop : 0.75,
          }}
        >
          <span style={{ fontFamily: FONT_SANS, fontSize: 25, fontWeight: 700, color: theme.textPrimary }}>
            {beat3BannerText}
          </span>
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 19,
              fontWeight: 800,
              color: beat3FooterPalette.color,
              whiteSpace: 'nowrap',
            }}
          >
            {beat3FooterBadge}
          </span>
        </div>
      </div>
    </BlueprintCard>
  );
};

/**
 * Simulator 3: Animated Before-vs-After Bar Comparison with Multiplier Callout (`bar_comparison`)
 */
export const BarComparisonSimulator = ({ data, frame, sceneFrames, theme }) => {
  const { fps } = useVideoConfig();
  const beats = getSceneBeats(frame, sceneFrames);

  const beforeVal = Math.max(1, Number(data.beforeValue) || 1300);
  const afterVal = Math.max(1, Number(data.afterValue) || 100);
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

  return (
    <BlueprintCard theme={theme} frame={frame} fps={fps} padding="0">
      <TerminalHeaderBar
        title={data.chartTitle || 'PERFORMANCE BENCHMARK COMPARISON'}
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
              {data.beforeDisplay || formatCounterNumber(beforeVal)}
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
              {data.afterDisplay || formatCounterNumber(afterVal)}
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
              top: 28,
              right: 28,
              padding: '12px 24px',
              borderRadius: 999,
              backgroundColor: greenPalette.bg,
              border: `2px solid ${greenPalette.color}`,
              boxShadow: `0 0 28px ${greenPalette.color}44`,
              fontFamily: FONT_MONO,
              fontSize: 26,
              fontWeight: 900,
              color: '#FFFFFF',
              opacity: badgePop,
              transform: `scale(${0.8 + badgePop * 0.2})`,
            }}
          >
            {data.multiplierBadge || '~10x BETTER'}
          </div>
        </div>

        {/* Column Footer Labels */}
        <div style={{ display: 'flex', justifyContent: 'space-around', gap: 48, padding: '0 36px' }}>
          <div style={{ textAlign: 'center', width: 250 }}>
            <div style={{ fontFamily: FONT_MONO, fontSize: 18, color: redPalette.color, fontWeight: 800 }}>
              BEFORE
            </div>
            <div style={{ fontFamily: FONT_SANS, fontSize: 28, fontWeight: 800, color: theme.textPrimary, marginTop: 4 }}>
              {data.beforeLabel || 'Naive Approach'}
            </div>
          </div>

          <div style={{ textAlign: 'center', width: 250 }}>
            <div style={{ fontFamily: FONT_MONO, fontSize: 18, color: greenPalette.color, fontWeight: 800 }}>
              AFTER
            </div>
            <div style={{ fontFamily: FONT_SANS, fontSize: 28, fontWeight: 800, color: theme.textPrimary, marginTop: 4 }}>
              {data.afterLabel || 'Optimized Path'}
            </div>
          </div>
        </div>
      </div>
    </BlueprintCard>
  );
};
