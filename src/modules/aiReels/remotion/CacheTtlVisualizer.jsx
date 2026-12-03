import React from 'react';
import { interpolate, spring, useVideoConfig } from 'remotion';
import { SystemNodeCard } from './SystemNodeCard.jsx';
import {
  FONT_MONO,
  getSceneBeats,
  resolveTonePalette,
} from './simulators/simulatorUtils.js';
import { BlueprintCard, TerminalHeaderBar } from './simulators/SimulatorPrimitives.jsx';

/**
 * Live Cache & TTL Countdown Visualizer (`cache_ttl`) featuring Eraser.io-style `SystemNodeCard`s
 * linked by an animated curved orthogonal SVG connector + circular/linear TTL gauge.
 * Beat 1 (0-35%): CACHE HIT · 2ms (green instant return).
 * Beat 2 (35-70%): TTL COUNTDOWN ACTIVE (circular + linear timer draining).
 * Beat 3 (70-100%): TTL EXPIRED · REFRESHING (triggers fresh lookup to Origin node).
 */
export const CacheTtlVisualizer = ({ data = {}, frame = 0, sceneFrames = 180, theme = {}, sceneText = '' }) => {
  const { fps } = useVideoConfig();
  const beats = getSceneBeats(frame, sceneFrames);

  const initialTtl = Math.max(10, Number(data.initialTtlSec) || 300);
  const midTtl = Math.max(1, Math.min(initialTtl - 1, Number(data.midTtlSec) || Math.round(initialTtl * 0.4)));
  const hitLatency = data.hitLatency || '2ms';
  const cacheKey = data.cacheKey || 'google.com';
  const cacheValue = data.cacheValue || '142.250.190.46';
  const refreshSource = data.refreshSource || 'Auth Server';

  let currentTtl = initialTtl;
  if (beats.beatIndex === 0) {
    currentTtl = Math.round(interpolate(beats.beat1, [0, 1], [initialTtl, Math.round(initialTtl * 0.88)]));
  } else if (beats.beatIndex === 1) {
    currentTtl = Math.round(interpolate(beats.beat2, [0, 0.55, 1], [Math.round(initialTtl * 0.88), midTtl, 1]));
  } else {
    currentTtl = 0;
  }

  const ratio = Math.max(0, Math.min(1, currentTtl / initialTtl));
  const ringRadius = 60;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const dashOffset = ringCircumference * (1 - ratio);

  const stageTone = beats.beatIndex === 0 ? 'ok' : beats.beatIndex === 1 ? 'warn' : 'danger';
  const stagePalette = resolveTonePalette(stageTone, theme);
  const emerald = theme.accentSecondary || '#10B981';
  const orange = theme.accentPrimary || '#F97316';

  const headerBadge =
    beats.beatIndex === 0
      ? `CACHE HIT · ${hitLatency}`
      : beats.beatIndex === 1
        ? 'TTL COUNTDOWN ACTIVE'
        : 'TTL EXPIRED · REFRESHING';

  const statusPop = spring({
    frame: Math.max(0, frame - (beats.beatIndex === 2 ? beats.beat3Start : beats.beatIndex === 1 ? beats.beat2Start : 2)),
    fps,
    config: { damping: 14, stiffness: 155 },
  });

  const isRefreshing = beats.beatIndex === 2;
  const packetT = isRefreshing ? (beats.beat3 * 1.4) % 1 : 0;
  const pktX = interpolate(packetT, [0, 1], [170, 580]);
  const pktY = 58 - Math.sin(packetT * Math.PI) * 24;

  return (
    <BlueprintCard theme={theme} frame={frame} fps={fps} borderColor={stagePalette.border} padding="0">
      <TerminalHeaderBar
        title={data.cacheTitle || 'CACHE & TTL STORE'}
        rightBadge={headerBadge}
        rightTone={stageTone}
        theme={theme}
      />

      <div style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 20 }}>
        {/* Connected Cache <-> Origin Blueprint Nodes */}
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 60 }}>
          <svg
            width="100%"
            height="116"
            viewBox="0 0 756 116"
            style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 1 }}
          >
            <path
              d="M 280 58 C 350 28, 410 28, 476 58"
              fill="none"
              stroke={isRefreshing ? orange : 'rgba(148, 163, 184, 0.3)'}
              strokeWidth={isRefreshing ? 3.5 : 2}
              strokeDasharray="8 6"
              strokeDashoffset={isRefreshing ? -frame * 2.4 : 0}
            />
            {isRefreshing && (
              <>
                <circle cx={pktX} cy={pktY} r={12} fill={`${orange}33`} />
                <circle cx={pktX} cy={pktY} r={6.5} fill={orange} stroke="#FFFFFF" strokeWidth={2} />
              </>
            )}
          </svg>

          <div style={{ width: 320, zIndex: 2 }}>
            <SystemNodeCard
              label={cacheKey}
              subtitle={cacheValue}
              badge={beats.beatIndex === 0 ? `HIT · ${hitLatency}` : `${currentTtl}s TTL`}
              iconKey={data.iconKey || 'redis'}
              icon="cpu"
              sceneText={sceneText}
              theme={theme}
              state={beats.beatIndex === 0 ? 'completed' : 'active'}
            />
          </div>

          <div style={{ width: 320, zIndex: 2 }}>
            <SystemNodeCard
              label={refreshSource}
              subtitle={isRefreshing ? 'Refreshing Expired Key' : 'Standby Origin'}
              badge={isRefreshing ? 'REFRESHING' : 'BYPASSED'}
              iconKey={data.refreshIconKey || 'auth-server'}
              icon="database"
              sceneText={sceneText}
              theme={theme}
              state={isRefreshing ? 'active' : 'idle'}
            />
          </div>
        </div>

        {/* Circular Countdown Ring + Status Details */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 20 }}>
          <div
            style={{
              flex: 1,
              padding: '18px 22px',
              borderRadius: 16,
              backgroundColor: Boolean(theme.isLight) ? '#F8FAFC' : 'rgba(255,255,255,0.03)',
              border: `1.5px solid ${theme.cardBorder || 'rgba(255,255,255,0.12)'}`,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ fontFamily: FONT_MONO, fontSize: 17, fontWeight: 700, color: theme.textMuted }}>
              RECORD: {cacheKey} → {cacheValue}
            </div>
            <div
              style={{
                padding: '10px 14px',
                borderRadius: 10,
                backgroundColor: stagePalette.bg,
                border: `1px solid ${stagePalette.border}`,
                fontFamily: FONT_MONO,
                fontSize: 18,
                fontWeight: 800,
                color: stagePalette.color,
                opacity: statusPop,
              }}
            >
              {beats.beatIndex === 0
                ? `INSTANT RETURN (${hitLatency}) · ORIGIN SKIPPED`
                : beats.beatIndex === 1
                  ? `VALID FOR ${currentTtl}s MORE`
                  : `FETCHING FRESH → ${refreshSource}`}
            </div>
          </div>

          <div
            style={{
              width: 154,
              height: 154,
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <svg width="154" height="154" viewBox="0 0 154 154">
              <circle cx="77" cy="77" r={ringRadius} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="11" />
              <circle
                cx="77"
                cy="77"
                r={ringRadius}
                fill="none"
                stroke={stagePalette.color}
                strokeWidth="11"
                strokeDasharray={ringCircumference}
                strokeDashoffset={dashOffset}
                strokeLinecap="round"
                transform="rotate(-90 77 77)"
              />
            </svg>
            <div style={{ position: 'absolute', textAlign: 'center' }}>
              <div style={{ fontFamily: FONT_MONO, fontSize: 34, fontWeight: 900, color: stagePalette.color, lineHeight: 1 }}>
                {currentTtl}s
              </div>
              <div style={{ fontFamily: FONT_MONO, fontSize: 14, fontWeight: 800, color: theme.textMuted, marginTop: 3 }}>
                TTL LEFT
              </div>
            </div>
          </div>
        </div>

        {/* Linear TTL Progress Bar */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div
            style={{
              height: 16,
              borderRadius: 999,
              backgroundColor: 'rgba(255,255,255,0.08)',
              overflow: 'hidden',
              border: `1px solid ${theme.cardBorder || 'rgba(255,255,255,0.12)'}`,
            }}
          >
            <div
              style={{
                width: `${Math.round(ratio * 100)}%`,
                height: '100%',
                borderRadius: 999,
                backgroundColor: stagePalette.color,
                boxShadow: `0 0 16px ${stagePalette.color}88`,
              }}
            />
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontFamily: FONT_MONO,
              fontSize: 17,
              fontWeight: 800,
              color: theme.textMuted,
            }}
          >
            <span style={{ color: emerald }}>01 · HIT ({hitLatency})</span>
            <span style={{ color: beats.beatIndex === 1 ? stagePalette.color : theme.textMuted }}>
              02 · TTL ({initialTtl}s → {midTtl}s)
            </span>
            <span style={{ color: beats.beatIndex === 2 ? stagePalette.color : theme.textMuted }}>
              03 · EXPIRED (0s)
            </span>
          </div>
        </div>
      </div>
    </BlueprintCard>
  );
};
