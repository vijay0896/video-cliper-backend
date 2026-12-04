import React from 'react';
import { interpolate, spring, useVideoConfig } from 'remotion';
import { SystemNodeCard } from './SystemNodeCard.jsx';
import { FONT_MONO, getSceneBeats } from './simulators/simulatorUtils.js';
import { BlueprintCard, TerminalHeaderBar } from './simulators/SimulatorPrimitives.jsx';

const CARD_W = 340;
const CARD_H = 112;
const ROW_GAP = 42;
const CONTAINER_W = 772;
const PAD_X = 16;
const PAD_Y = 18;

const formatStepText = (val) => String(val || '').replace(/\b(0*1)\s+STEPS\b/gi, '$1 STEP');

const getNodeRect = (idx) => {
  const row = Math.floor(idx / 2);
  const colInRow = idx % 2;
  const visualCol = row % 2 === 0 ? colInRow : 1 - colInRow;
  const x = visualCol === 0 ? PAD_X : CONTAINER_W - PAD_X - CARD_W;
  const y = PAD_Y + row * (CARD_H + ROW_GAP);
  return {
    x,
    y,
    cx: x + CARD_W / 2,
    cy: y + CARD_H / 2,
  };
};

const buildOrthogonalCurvePath = (start, end) => {
  const dx = Math.abs(end.cx - start.cx);
  if (dx < 8) {
    return `M ${start.cx} ${start.cy} C ${start.cx + 28} ${(start.cy + end.cy) / 2}, ${end.cx + 28} ${(start.cy + end.cy) / 2}, ${end.cx} ${end.cy}`;
  }
  const midX = (start.cx + end.cx) / 2;
  return `M ${start.cx} ${start.cy} C ${midX} ${start.cy}, ${midX} ${end.cy}, ${end.cx} ${end.cy}`;
};

const sampleConnectorPoint = (start, end, t) => {
  const dx = Math.abs(end.cx - start.cx);
  if (dx < 8) {
    const inv = 1 - t;
    const ctrlX = start.cx + 28;
    const midY = (start.cy + end.cy) / 2;
    const px = inv * inv * inv * start.cx + 3 * inv * inv * t * ctrlX + 3 * inv * t * t * ctrlX + t * t * t * end.cx;
    const py = inv * inv * inv * start.cy + 3 * inv * inv * t * midY + 3 * inv * t * t * midY + t * t * t * end.cy;
    return { x: px, y: py };
  }
  const inv = 1 - t;
  const midX = (start.cx + end.cx) / 2;
  const px = inv * inv * inv * start.cx + 3 * inv * inv * t * midX + 3 * inv * t * t * midX + t * t * t * end.cx;
  const py = inv * inv * inv * start.cy + 3 * inv * inv * t * start.cy + 3 * inv * t * t * end.cy + t * t * t * end.cy;
  return { x: px, y: py };
};

/**
 * Interactive SVG + React multi-hop node-routing visualizer (`architecture_flow`, up to 5 connected nodes).
 * Uses Eraser.io-style `SystemNodeCard` white blueprint nodes, curved orthogonal SVG connectors,
 * progressive active orange (`#F97316`) / visited emerald (`#10B981`) states, and Return IP trace.
 */
export const ArchitectureFlowGraph = ({ data = {}, frame = 0, sceneFrames = 180, theme = {}, sceneText = '' }) => {
  const { fps } = useVideoConfig();
  const beats = getSceneBeats(frame, sceneFrames);
  const orange = theme.accentPrimary || '#F97316';
  const emerald = theme.accentSecondary || '#10B981';

  const rawNodes =
    Array.isArray(data.nodes) && data.nodes.length >= 2
      ? data.nodes.slice(0, 5)
      : [
          { id: 'browser', label: 'Browser', subtitle: 'google.com?', iconKey: 'browser', badge: 'QUERY' },
          { id: 'resolver', label: 'DNS Resolver', subtitle: 'ISP Recursive', iconKey: 'dns-server', badge: 'LOOKUP' },
          { id: 'root', label: 'Root (.)', subtitle: '.com Referral', iconKey: 'root-server', badge: 'REFERRAL' },
          { id: 'tld', label: 'TLD (.com)', subtitle: 'NS Lookup', iconKey: 'tld-server', badge: 'TLD' },
          { id: 'auth', label: 'Auth (google.com)', subtitle: 'Final IP Record', iconKey: 'auth-server', badge: '142.250.190.46' },
        ];

  const rows = Math.ceil(rawNodes.length / 2);
  const containerH = PAD_Y * 2 + rows * CARD_H + Math.max(0, rows - 1) * ROW_GAP;
  const rects = rawNodes.map((_, idx) => getNodeRect(idx));

  const forwardT = interpolate(beats.progress, [0.03, 0.68], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const returnT = interpolate(beats.progress, [0.7, 0.96], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const hopCount = Math.max(1, rawNodes.length - 1);
  const fwdPos = forwardT * hopCount;
  const activeFwdIdx = Math.min(rawNodes.length - 1, Math.floor(fwdPos + 0.12));

  const retPos = (1 - returnT) * hopCount;
  const activeRetIdx = Math.max(0, Math.round(retPos));

  const isReturning = beats.beatIndex === 2;
  const activeNodeIdx = isReturning ? activeRetIdx : activeFwdIdx;

  const segFloat = isReturning ? retPos : fwdPos;
  const segIdx = Math.min(hopCount - 1, Math.max(0, Math.floor(segFloat)));
  const segLocal = segFloat - segIdx;
  const packetPt = sampleConnectorPoint(
    rects[segIdx],
    rects[Math.min(rects.length - 1, segIdx + 1)],
    segLocal
  );
  const packetColor = isReturning ? emerald : orange;

  const returnIpText = formatStepText(
    data.responseBadge || rawNodes[rawNodes.length - 1]?.badge || '142.250.190.46'
  );
  const headerBadge = isReturning
    ? returnIpText
    : formatStepText(rawNodes[activeFwdIdx]?.badge || 'ROUTING');

  return (
    <BlueprintCard theme={theme} frame={frame} fps={fps} padding="0">
      <TerminalHeaderBar
        title={data.flowTitle || 'MULTI-HOP ARCHITECTURE FLOW'}
        rightBadge={headerBadge}
        rightTone={isReturning ? 'ok' : 'info'}
        theme={theme}
      />

      <div style={{ padding: '18px 24px' }}>
        <div style={{ position: 'relative', width: CONTAINER_W, height: containerH }}>
          {/* Curved Orthogonal SVG Connectors */}
          <svg
            width={CONTAINER_W}
            height={containerH}
            viewBox={`0 0 ${CONTAINER_W} ${containerH}`}
            style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 1 }}
          >
            {rects.slice(0, -1).map((start, idx) => {
              const end = rects[idx + 1];
              const traversedFwd = forwardT * hopCount >= idx + 0.05;
              const traversedRet = isReturning && retPos <= idx + 0.95;
              const strokeColor = traversedRet
                ? emerald
                : traversedFwd
                  ? idx === activeFwdIdx - 1 || idx === activeFwdIdx
                    ? orange
                    : `${emerald}BB`
                  : 'rgba(148, 163, 184, 0.35)';

              const dashOffset = isReturning ? frame * 2.5 : -frame * 2.5;

              return (
                <path
                  key={`edge-${idx}`}
                  d={buildOrthogonalCurvePath(start, end)}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={traversedFwd || traversedRet ? 4 : 2.5}
                  strokeDasharray="10 7"
                  strokeDashoffset={traversedFwd || traversedRet ? dashOffset : 0}
                  strokeLinecap="round"
                />
              );
            })}

            {/* Animated Glowing Packet Dot */}
            <circle cx={packetPt.x} cy={packetPt.y} r={15} fill={`${packetColor}38`} />
            <circle cx={packetPt.x} cy={packetPt.y} r={8} fill={packetColor} stroke="#FFFFFF" strokeWidth={2} />
          </svg>

          {/* Eraser.io-Style White Blueprint SystemNodeCards */}
          {rawNodes.map((node, idx) => {
            const rect = rects[idx];
            const isActive = idx === activeNodeIdx;
            const isAlreadyVisited = isReturning ? idx >= activeRetIdx : idx < activeFwdIdx;
            const nodeState = isActive ? 'active' : isAlreadyVisited ? 'completed' : 'idle';

            const enter = spring({
              frame: Math.max(0, frame - idx * 4),
              fps,
              config: { damping: 15, stiffness: 145 },
            });

            return (
              <div
                key={node.id || idx}
                style={{
                  position: 'absolute',
                  left: rect.x,
                  top: rect.y,
                  width: CARD_W,
                  height: CARD_H,
                  zIndex: isActive ? 5 : 2,
                  opacity: enter * (isActive ? 1 : isAlreadyVisited ? 0.92 : 0.76),
                }}
              >
                <SystemNodeCard
                  label={node.label}
                  subtitle={formatStepText(node.subtitle)}
                  badge={formatStepText(node.badge)}
                  iconKey={node.iconKey || node.icon}
                  icon={node.icon}
                  sceneText={sceneText}
                  theme={theme}
                  state={nodeState}
                  style={{ width: '100%', height: '100%' }}
                />
              </div>
            );
          })}
        </div>

        {/* Dedicated Zero-Overlap Return / Hop Status Footer Bar */}
        <div
          style={{
            marginTop: 14,
            padding: '12px 18px',
            borderRadius: 12,
            backgroundColor: isReturning ? 'rgba(16, 185, 129, 0.12)' : 'rgba(249, 115, 22, 0.08)',
            border: `1.5px solid ${isReturning ? emerald : `${orange}55`}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 17,
              fontWeight: 700,
              color: theme.textPrimary,
            }}
          >
            {isReturning
              ? `← ${returnIpText} returned to ${rawNodes[0]?.label || 'Client'}`
              : `Hop ${Math.min(rawNodes.length, activeFwdIdx + 1)} / ${rawNodes.length} · ${rawNodes[activeFwdIdx]?.label || ''}`}
          </span>
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 16,
              fontWeight: 800,
              color: isReturning ? emerald : orange,
              whiteSpace: 'nowrap',
            }}
          >
            {isReturning ? returnIpText : rawNodes[activeFwdIdx]?.badge || 'ROUTING'}
          </span>
        </div>
      </div>
    </BlueprintCard>
  );
};
