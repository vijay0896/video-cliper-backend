import React from 'react';
import { interpolate, spring, useVideoConfig } from 'remotion';
import { SystemNodeCard } from './SystemNodeCard.jsx';
import {
  FONT_MONO,
  FONT_SANS,
  getSceneBeats,
  resolveTonePalette,
} from './simulators/simulatorUtils.js';
import { BlueprintCard, TerminalHeaderBar } from './simulators/SimulatorPrimitives.jsx';

/**
 * Interactive Server / DB Connection & Load Visualizer (`resource_gauge` / `ServerConnectionVisualizer`)
 * using Eraser.io-style `SystemNodeCard`s linked by a curved orthogonal SVG connector + animated packet dot
 * paired with a 3-beat load meter (Healthy -> Spike -> Recovery / Fail-Open).
 */
export const ServerConnectionVisualizer = ({ data = {}, frame = 0, sceneFrames = 180, theme = {}, sceneText = '' }) => {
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

  const pktT = ((frame % 36) / 36);
  const pktX = interpolate(pktT, [0, 1], [180, 560]);
  const pktY = 58 - Math.sin(pktT * Math.PI) * 22;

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

      <div style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 22 }}>
        {/* Connected Client -> Origin Blueprint Nodes */}
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 40 }}>
          <svg
            width="100%"
            height="116"
            viewBox="0 0 756 116"
            style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 1 }}
          >
            <path
              d="M 290 58 C 350 28, 410 28, 470 58"
              fill="none"
              stroke={palette.color}
              strokeWidth={3.5}
              strokeDasharray="8 6"
              strokeDashoffset={-frame * (isDanger ? 4 : 2.2)}
            />
            <circle cx={pktX} cy={pktY} r={11} fill={`${palette.color}38`} />
            <circle cx={pktX} cy={pktY} r={6} fill={palette.color} stroke="#FFFFFF" strokeWidth={2} />
          </svg>

          <div style={{ width: 295, zIndex: 2 }}>
            <SystemNodeCard
              label="Incoming Traffic"
              subtitle={activeMetric}
              badge={isDanger ? 'BURST' : 'STREAM'}
              iconKey={data.clientIconKey || 'load-balancer'}
              icon="globe"
              sceneText={sceneText}
              theme={theme}
              state={isDanger ? 'active' : 'completed'}
            />
          </div>

          <div style={{ width: 315, zIndex: 2 }}>
            <SystemNodeCard
              label={data.nodeTitle || 'Origin Server'}
              subtitle={data.nodeSubtitle || `${roundedLoad}% ${data.unit || 'LOAD'}`}
              badge={`${roundedLoad}% ${data.unit || 'LOAD'}`}
              iconKey={data.iconKey || 'database-sql'}
              icon="database"
              sceneText={sceneText}
              theme={theme}
              state={isDanger ? 'active' : 'completed'}
            />
          </div>
        </div>

        {/* Segmented Telemetry Meter Bar */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', gap: 10, height: 48 }}>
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
              fontSize: 20,
              fontWeight: 700,
              color: palette.color,
            }}
          >
            <span>THROUGHPUT: {activeMetric}</span>
            <span>LOAD: {roundedLoad}%</span>
          </div>
        </div>

        {/* Beat 3 Activation Banner */}
        <div
          style={{
            padding: '16px 20px',
            borderRadius: 16,
            backgroundColor: beat3FooterPalette.bg,
            border: `1.5px solid ${beat3FooterPalette.border}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
            opacity: beats.beatIndex === 2 ? fixPop : 0.78,
          }}
        >
          <span style={{ fontFamily: FONT_SANS, fontSize: 23, fontWeight: 700, color: theme.textPrimary }}>
            {beat3BannerText}
          </span>
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 18,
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
