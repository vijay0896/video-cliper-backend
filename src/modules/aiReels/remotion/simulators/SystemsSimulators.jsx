import React from 'react';
import { interpolate, spring, useVideoConfig } from 'remotion';
import { SystemAssetBadge } from '../SystemNodeCard.jsx';
import { FONT_MONO, FONT_SANS, getSceneBeats, resolveTonePalette } from './simulatorUtils.js';
import { BlueprintCard, TerminalHeaderBar } from './SimulatorPrimitives.jsx';

/**
 * Simulator 4: Monospace SQL / Spreadsheet Table with dynamic cell highlights,
 * animated strikethroughs, reference tags, and before->after metric transition (`live_data_table`)
 */
export const LiveDataTableSimulator = ({ data, frame, sceneFrames, theme, sceneText = '' }) => {
  const { fps } = useVideoConfig();
  const beats = getSceneBeats(frame, sceneFrames);
  const orange = theme.accentPrimary || '#F97316';
  const emerald = theme.accentSecondary || '#10B981';
  const red = theme.accentDanger || '#EF4444';
  const isLight = Boolean(theme.isLight);

  const columns = Array.isArray(data.columns) && data.columns.length > 0
    ? data.columns.slice(0, 4)
    : ['id', 'record', 'state'];

  const rows = Array.isArray(data.rows) && data.rows.length > 0
    ? data.rows.slice(0, 5)
    : [
        { cells: ['01', 'row_alpha', 'ACTIVE'], highlight: false },
        { cells: ['02', 'row_dup', 'COPY'], strike: true, refArrow: '↑ FK REF' },
      ];

  const strikeSweep = interpolate(frame, [beats.beat2Start, beats.beat2Start + 24], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const metricPop = spring({
    frame: Math.max(0, frame - beats.beat3Start),
    fps,
    config: { damping: 14, stiffness: 150 },
  });

  const metricAfterShow = beats.beatIndex === 2 && Boolean(data.metricAfter);

  return (
    <BlueprintCard theme={theme} frame={frame} fps={fps} padding="0">
      <TerminalHeaderBar
        title={data.tableTitle || 'ledger_records.sql'}
        rightBadge={metricAfterShow ? data.metricAfter : data.metricBefore || `${rows.length} ROWS`}
        rightTone={metricAfterShow ? 'ok' : 'warn'}
        theme={theme}
      />

      <div style={{ padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Matched System Architecture Badge Strip */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            padding: '10px 14px',
            borderRadius: 12,
            backgroundColor: isLight ? '#F8FAFC' : 'rgba(255,255,255,0.03)',
            border: `1px solid ${theme.cardBorder || 'rgba(255,255,255,0.1)'}`,
          }}
        >
          <SystemAssetBadge
            iconKey={data.iconKey}
            label={`${data.tableTitle || ''} ${columns.join(' ')}`}
            sceneText={sceneText}
            isActive={beats.beatIndex >= 1}
            isLight={isLight}
            size={42}
          />
          <div style={{ fontFamily: FONT_MONO, fontSize: 18, fontWeight: 700, color: theme.textPrimary }}>
            {data.tableTitle || 'LIVE DATA STORE'} · {rows.length} ACTIVE RECORDS
          </div>
        </div>

        {/* Column Header Row */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))`,
            gap: 12,
            padding: '12px 18px',
            borderRadius: 12,
            backgroundColor: isLight ? '#F1F5F9' : 'rgba(255,255,255,0.04)',
            border: `1px solid ${theme.cardBorder || 'rgba(255,255,255,0.1)'}`,
          }}
        >
          {columns.map((col, idx) => (
            <div
              key={idx}
              style={{
                fontFamily: FONT_MONO,
                fontSize: 19,
                fontWeight: 800,
                color: theme.textMuted || '#94A3B8',
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {col}
            </div>
          ))}
        </div>

        {/* Dynamic Rows */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {rows.map((row, rIdx) => {
            const delay = Math.round(rIdx * 5);
            const rowEnter = spring({
              frame: Math.max(0, frame - delay),
              fps,
              config: { damping: 16, stiffness: 145 },
            });
            const isStrikeActive = Boolean(row.strike) && beats.beatIndex >= 1;
            const isHighlightActive = Boolean(row.highlight) && beats.beatIndex >= 1;
            const cells = Array.isArray(row.cells) ? row.cells.slice(0, columns.length) : [];

            const rowBorder = isStrikeActive
              ? `${red}88`
              : isHighlightActive
                ? `${orange}99`
                : theme.cardBorder || 'rgba(255,255,255,0.1)';

            const rowBg = isStrikeActive
              ? 'rgba(239, 68, 68, 0.10)'
              : isHighlightActive
                ? `${orange}18`
                : 'transparent';

            return (
              <div
                key={rIdx}
                style={{
                  position: 'relative',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  padding: '15px 18px',
                  borderRadius: 14,
                  backgroundColor: rowBg,
                  border: `1.5px solid ${rowBorder}`,
                  opacity: rowEnter,
                  transform: `translateY(${interpolate(rowEnter, [0, 1], [10, 0])}px)`,
                }}
              >
                <div
                  style={{
                    position: 'relative',
                    display: 'grid',
                    gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))`,
                    gap: 12,
                    alignItems: 'center',
                  }}
                >
                  {cells.map((val, cIdx) => (
                    <span
                      key={cIdx}
                      style={{
                        fontFamily: FONT_MONO,
                        fontSize: 22,
                        fontWeight: cIdx === 0 || isHighlightActive ? 800 : 600,
                        color: isStrikeActive
                          ? '#FCA5A5'
                          : isHighlightActive
                            ? orange
                            : theme.textPrimary,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {val}
                    </span>
                  ))}

                  {/* Animated Red Strikethrough Bar on Duplicate / Obsolete Rows */}
                  {isStrikeActive && (
                    <div
                      style={{
                        position: 'absolute',
                        left: 0,
                        top: '50%',
                        height: 3,
                        width: `${Math.round(strikeSweep * 100)}%`,
                        backgroundColor: red,
                        boxShadow: `0 0 10px ${red}`,
                        transform: 'translateY(-50%)',
                      }}
                    />
                  )}
                </div>

                {/* Inline Foreign Key / Copy Pointer Badge */}
                {row.refArrow && beats.beatIndex >= 1 && (
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '4px 12px',
                        borderRadius: 999,
                        backgroundColor: isStrikeActive ? 'rgba(239, 68, 68, 0.16)' : `${emerald}20`,
                        border: `1px dashed ${isStrikeActive ? red : emerald}`,
                        fontFamily: FONT_MONO,
                        fontSize: 17,
                        fontWeight: 800,
                        color: isStrikeActive ? '#FCA5A5' : emerald,
                      }}
                    >
                      {row.refArrow}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Before -> After Live Footprint Pill */}
        {(data.metricBefore || data.metricAfter) && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '16px 20px',
              borderRadius: 14,
              backgroundColor: metricAfterShow ? 'rgba(16, 185, 129, 0.14)' : 'rgba(255,255,255,0.04)',
              border: `1.5px solid ${metricAfterShow ? `${emerald}88` : theme.cardBorder || 'rgba(255,255,255,0.12)'}`,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 22,
                  fontWeight: 800,
                  color: metricAfterShow ? theme.textMuted : orange,
                  textDecoration: metricAfterShow ? 'line-through' : 'none',
                }}
              >
                {data.metricBefore || 'BEFORE'}
              </span>
              {data.metricAfter && (
                <>
                  <span style={{ fontSize: 24, color: emerald, fontWeight: 900 }}>→</span>
                  <span
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 26,
                      fontWeight: 900,
                      color: emerald,
                      opacity: beats.beatIndex >= 2 ? metricPop : 0.45,
                    }}
                  >
                    {data.metricAfter}
                  </span>
                </>
              )}
            </div>
            <span style={{ fontFamily: FONT_MONO, fontSize: 18, fontWeight: 800, color: metricAfterShow ? emerald : theme.textMuted }}>
              {metricAfterShow ? 'OPTIMIZED' : 'SCANNING'}
            </span>
          </div>
        )}
      </div>
    </BlueprintCard>
  );
};

const RollingRackView = ({ data, frame, beats, theme }) => {
  const { fps } = useVideoConfig();
  const count = Math.max(6, Math.min(10, Number(data.nodeCount) || 8));
  const cols = count <= 6 ? 3 : 4;
  const oldLabel = data.oldLabel || 'v1';
  const newLabel = data.newLabel || 'v2';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${cols}, 1fr)`,
          gap: 16,
        }}
      >
        {Array.from({ length: count }).map((_, idx) => {
          const flipFrame = beats.beat2Start + Math.round((idx / count) * (beats.beat3Start - beats.beat2Start + 18));
          const isNew = frame >= flipFrame;
          const isDraining = frame >= flipFrame - 10 && !isNew;
          const palette = resolveTonePalette(isNew ? 'ok' : isDraining ? 'warn' : 'info', theme);
          const pop = spring({
            frame: Math.max(0, frame - idx * 3),
            fps,
            config: { damping: 14, stiffness: 150 },
          });

          return (
            <div
              key={idx}
              style={{
                padding: '18px 14px',
                borderRadius: 16,
                backgroundColor: isNew ? palette.bg : 'rgba(255,255,255,0.03)',
                border: `2px solid ${palette.border}`,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
                opacity: pop,
                boxShadow: isNew ? `0 0 18px ${palette.color}33` : 'none',
              }}
            >
              <span style={{ fontFamily: FONT_MONO, fontSize: 16, fontWeight: 700, color: theme.textMuted }}>
                NODE-{String(idx + 1).padStart(2, '0')}
              </span>
              <span style={{ fontFamily: FONT_MONO, fontSize: 30, fontWeight: 900, color: palette.color }}>
                {isNew ? newLabel : oldLabel}
              </span>
              <span style={{ fontFamily: FONT_MONO, fontSize: 15, fontWeight: 800, color: theme.textPrimary }}>
                {isNew ? '✓ LIVE' : isDraining ? 'DRAINING' : 'ACTIVE'}
              </span>
            </div>
          );
        })}
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          padding: '14px 20px',
          borderRadius: 14,
          backgroundColor: 'rgba(255,255,255,0.04)',
          fontFamily: FONT_MONO,
          fontSize: 20,
          fontWeight: 800,
          color: theme.textPrimary,
        }}
      >
        <span>ZERO DOWNTIME ROLLOUT</span>
        <span style={{ color: '#10B981' }}>
          {Array.from({ length: count }).filter((_, i) => frame >= beats.beat2Start + Math.round((i / count) * (beats.beat3Start - beats.beat2Start + 18))).length} / {count} {newLabel}
        </span>
      </div>
    </div>
  );
};

const BlueGreenView = ({ data, frame, beats, theme }) => {
  const switchedToGreen = beats.beatIndex >= 1;
  const blueLabel = data.oldLabel || 'BLUE v1';
  const greenLabel = data.newLabel || 'GREEN v2';
  const blueColor = '#38BDF8';
  const greenColor = '#10B981';

  const switchProgress = interpolate(
    frame,
    [beats.beat2Start, beats.beat2Start + 18],
    [0, 1],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 26, padding: '8px 0' }}>
      {/* Load Balancer Traffic Toggle Switch */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '18px 26px',
          borderRadius: 18,
          backgroundColor: 'rgba(255,255,255,0.04)',
          border: `1.5px solid ${switchedToGreen ? `${greenColor}88` : `${blueColor}88`}`,
        }}
      >
        <span style={{ fontFamily: FONT_MONO, fontSize: 21, fontWeight: 800, color: theme.textPrimary }}>
          ROUTER SWITCH
        </span>

        <div
          style={{
            position: 'relative',
            width: 240,
            height: 48,
            borderRadius: 999,
            backgroundColor: '#090C10',
            border: `2px solid ${switchedToGreen ? greenColor : blueColor}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-around',
          }}
        >
          <div
            style={{
              position: 'absolute',
              left: 4 + switchProgress * 116,
              width: 112,
              height: 36,
              borderRadius: 999,
              backgroundColor: switchedToGreen ? greenColor : blueColor,
            }}
          />
          <span style={{ zIndex: 2, fontFamily: FONT_MONO, fontSize: 18, fontWeight: 900, color: switchedToGreen ? '#94A3B8' : '#090C10' }}>
            BLUE
          </span>
          <span style={{ zIndex: 2, fontFamily: FONT_MONO, fontSize: 18, fontWeight: 900, color: switchedToGreen ? '#090C10' : '#94A3B8' }}>
            GREEN
          </span>
        </div>
      </div>

      {/* Twin Stacks + Animated Traffic Packets */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 22 }}>
        {[
          { label: blueLabel, color: blueColor, active: !switchedToGreen, role: switchedToGreen ? 'HOT STANDBY' : '100% TRAFFIC' },
          { label: greenLabel, color: greenColor, active: switchedToGreen, role: switchedToGreen ? '100% TRAFFIC' : 'WARM STANDBY' },
        ].map((env, idx) => (
          <div
            key={idx}
            style={{
              padding: '26px 22px',
              borderRadius: 20,
              backgroundColor: env.active ? `${env.color}18` : 'rgba(255,255,255,0.02)',
              border: `2px solid ${env.active ? env.color : 'rgba(255,255,255,0.12)'}`,
              boxShadow: env.active ? `0 0 28px ${env.color}33` : 'none',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 14,
            }}
          >
            <div style={{ display: 'flex', gap: 10 }}>
              {[0, 1, 2].map((dot) => (
                <span
                  key={dot}
                  style={{
                    width: 14,
                    height: 14,
                    borderRadius: 999,
                    backgroundColor: env.active ? env.color : '#334155',
                    opacity: env.active ? 0.5 + 0.5 * Math.sin(frame / 4 + dot * 1.4) : 0.4,
                  }}
                />
              ))}
            </div>
            <div style={{ fontFamily: FONT_MONO, fontSize: 32, fontWeight: 900, color: env.active ? '#FFFFFF' : theme.textMuted }}>
              {env.label}
            </div>
            <span
              style={{
                padding: '6px 14px',
                borderRadius: 999,
                backgroundColor: env.active ? env.color : 'rgba(255,255,255,0.08)',
                fontFamily: FONT_MONO,
                fontSize: 17,
                fontWeight: 900,
                color: env.active ? '#090C10' : theme.textMuted,
              }}
            >
              {env.role}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

const CanaryGridView = ({ frame, sceneFrames, theme }) => {
  const progress = Math.max(0, Math.min(1, frame / Math.max(45, sceneFrames)));
  const orange = theme.accentPrimary || '#F97316';
  const emerald = theme.accentSecondary || '#10B981';

  let stagePct = 1;
  if (progress >= 0.72) stagePct = 100;
  else if (progress >= 0.48) stagePct = 50;
  else if (progress >= 0.22) stagePct = 10;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: 10 }}>
          {[1, 10, 50, 100].map((step) => {
            const active = stagePct === step;
            return (
              <span
                key={step}
                style={{
                  padding: '6px 14px',
                  borderRadius: 10,
                  backgroundColor: active ? `${orange}28` : 'rgba(255,255,255,0.04)',
                  border: `1.5px solid ${active ? orange : 'rgba(255,255,255,0.12)'}`,
                  fontFamily: FONT_MONO,
                  fontSize: 20,
                  fontWeight: 900,
                  color: active ? orange : theme.textMuted,
                }}
              >
                {step}%
              </span>
            );
          })}
        </div>

        <span style={{ fontFamily: FONT_MONO, fontSize: 34, fontWeight: 900, color: stagePct === 100 ? emerald : orange }}>
          {stagePct}% LIVE
        </span>
      </div>

      {/* 10x10 100-Dot Rollout Cluster */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(10, 1fr)',
          gap: 12,
          padding: '20px 28px',
          borderRadius: 18,
          backgroundColor: 'rgba(255,255,255,0.03)',
          border: `1px solid ${theme.cardBorder || 'rgba(255,255,255,0.12)'}`,
        }}
      >
        {Array.from({ length: 100 }).map((_, idx) => {
          const lit = idx < stagePct;
          const color = stagePct === 100 ? emerald : orange;
          return (
            <div
              key={idx}
              style={{
                width: 22,
                height: 22,
                borderRadius: 999,
                margin: '0 auto',
                backgroundColor: lit ? color : 'rgba(255,255,255,0.12)',
                boxShadow: lit ? `0 0 12px ${color}88` : 'none',
              }}
            />
          );
        })}
      </div>
    </div>
  );
};

/**
 * Simulator 5: Multi-variant Cluster Topology (`rolling_rack`, `blue_green`, `canary_grid`) (`node_cluster`)
 */
export const NodeClusterSimulator = ({ data, frame, sceneFrames, theme }) => {
  const { fps } = useVideoConfig();
  const beats = getSceneBeats(frame, sceneFrames);
  const variant = ['blue_green', 'canary_grid', 'rolling_rack'].includes(data.variant)
    ? data.variant
    : 'rolling_rack';

  return (
    <BlueprintCard theme={theme} frame={frame} fps={fps} padding="0">
      <TerminalHeaderBar
        title={data.clusterTitle || 'PRODUCTION FLEET ORCHESTRATOR'}
        rightBadge={beats.beatIndex === 2 ? 'VERIFIED' : variant.replace('_', ' ').toUpperCase()}
        rightTone={beats.beatIndex === 2 ? 'ok' : 'info'}
        theme={theme}
      />

      <div style={{ padding: '28px 30px' }}>
        {variant === 'blue_green' ? (
          <BlueGreenView data={data} frame={frame} beats={beats} theme={theme} />
        ) : variant === 'canary_grid' ? (
          <CanaryGridView frame={frame} sceneFrames={sceneFrames} theme={theme} />
        ) : (
          <RollingRackView data={data} frame={frame} beats={beats} theme={theme} />
        )}
      </div>
    </BlueprintCard>
  );
};
