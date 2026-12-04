import React from 'react';
import { interpolate, spring, useVideoConfig } from 'remotion';
import { FONT_MONO, getSceneBeats, resolveTonePalette } from './simulatorUtils.js';
import { BlueprintCard, TerminalHeaderBar } from './SimulatorPrimitives.jsx';

/**
 * Interactive Token Bucket + Live 200/429 Request Log Simulator (`token_bucket`),
 * modeled directly after `ref/video.MP4` (U-bucket holding glowing token coins + req #1..#4 log + 429 HTTP banner).
 */
export const TokenBucketSimulator = ({ data = {}, frame = 0, sceneFrames = 180, theme = {} }) => {
  const { fps } = useVideoConfig();
  const beats = getSceneBeats(frame, sceneFrames);
  const isLight = Boolean(theme.isLight);
  const orange = theme.accentPrimary || '#F97316';
  const emerald = theme.accentSecondary || '#10B981';
  const red = theme.accentDanger || '#EF4444';

  const capacity = Math.max(2, Math.min(8, Number(data.capacity) || 3));
  const refillRate = data.refillLabel || 'REFILL 1 / MIN';
  const requests =
    Array.isArray(data.requests) && data.requests.length > 0
      ? data.requests.slice(0, 5)
      : [
          { label: 'req #1 -> 200 OK', allowed: true },
          { label: 'req #2 -> 200 OK', allowed: true },
          { label: 'req #3 -> 200 OK', allowed: true },
          { label: 'req #4 -> 429 BLOCKED', allowed: false },
        ];

  const revealWindow = Math.max(24, Math.round(sceneFrames * 0.72));
  let visibleAllowedCount = 0;
  let sawBlocked = false;
  requests.forEach((req, idx) => {
    const startFrame = Math.round((idx / Math.max(1, requests.length)) * revealWindow);
    if (frame >= startFrame + 4) {
      if (req.allowed !== false) visibleAllowedCount += 1;
      else sawBlocked = true;
    }
  });

  const remainingTokens = Math.max(0, capacity - visibleAllowedCount);
  const rejectPop = spring({
    frame: Math.max(0, frame - Math.round(revealWindow * 0.78)),
    fps,
    config: { damping: 14, stiffness: 165 },
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, width: '100%' }}>
      <BlueprintCard
        theme={theme}
        frame={frame}
        fps={fps}
        borderColor={sawBlocked ? `${red}88` : undefined}
        padding="0"
      >
        <TerminalHeaderBar
          title={data.title || `CAPACITY ${capacity} · ${refillRate}`}
          rightBadge={sawBlocked ? data.statusBadge || '429 BLOCKED' : `${remainingTokens} TOKENS LEFT`}
          rightTone={sawBlocked ? 'danger' : 'ok'}
          theme={theme}
        />

        <div style={{ padding: '26px 28px', display: 'flex', alignItems: 'center', gap: 28 }}>
          {/* Left: Visual U-Bucket holding Token Coins */}
          <div style={{ width: 240, flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 200,
                height: 240,
                borderLeft: `4px solid ${orange}`,
                borderRight: `4px solid ${orange}`,
                borderBottom: `4px solid ${orange}`,
                borderRadius: '0 0 28px 28px',
                padding: 16,
                backgroundColor: isLight ? 'rgba(249, 115, 22, 0.05)' : 'rgba(249, 115, 22, 0.06)',
                display: 'flex',
                flexDirection: 'column-reverse',
                justifyContent: 'flex-start',
                gap: 12,
                boxSizing: 'border-box',
              }}
            >
              {Array.from({ length: remainingTokens }).map((_, tIdx) => (
                <div
                  key={tIdx}
                  style={{
                    width: '100%',
                    height: Math.max(24, Math.floor(150 / capacity)),
                    borderRadius: 999,
                    background: `linear-gradient(90deg, #F59E0B, ${orange})`,
                    boxShadow: `0 0 14px ${orange}66`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: FONT_MONO,
                    fontSize: 15,
                    fontWeight: 900,
                    color: '#0D0F14',
                  }}
                >
                  TOKEN #{tIdx + 1}
                </div>
              ))}
            </div>
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: 18,
                fontWeight: 800,
                color: remainingTokens === 0 ? red : orange,
              }}
            >
              {remainingTokens} / {capacity} tokens
            </span>
          </div>

          {/* Right: Live Incoming Request Feed */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
            {requests.map((req, idx) => {
              const delay = Math.round((idx / Math.max(1, requests.length)) * revealWindow);
              const rowEnter = spring({
                frame: Math.max(0, frame - delay),
                fps,
                config: { damping: 15, stiffness: 160 },
              });
              const ok = req.allowed !== false;
              const palette = resolveTonePalette(ok ? 'ok' : 'danger', theme);

              return (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '14px 18px',
                    borderRadius: 12,
                    backgroundColor: palette.bg,
                    border: `1.5px solid ${palette.border}`,
                    opacity: rowEnter,
                    transform: `translateX(${interpolate(rowEnter, [0, 1], [18, 0])}px)`,
                  }}
                >
                  <span
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 21,
                      fontWeight: 800,
                      color: theme.textPrimary,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {req.label}
                  </span>
                  <span
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 22,
                      fontWeight: 900,
                      color: ok ? emerald : red,
                    }}
                  >
                    {ok ? '✓' : '✕'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </BlueprintCard>

      {/* Bottom 429 HTTP Banner */}
      <div
        style={{
          padding: '16px 22px',
          borderRadius: 16,
          backgroundColor: sawBlocked ? 'rgba(239, 68, 68, 0.12)' : theme.cardBg || '#161922',
          border: `1.5px solid ${sawBlocked ? `${red}88` : theme.cardBorder || 'rgba(255,255,255,0.1)'}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 14,
          opacity: beats.beatIndex >= 1 ? rejectPop : 0.72,
        }}
      >
        <span style={{ fontFamily: FONT_MONO, fontSize: 20, fontWeight: 700, color: theme.textPrimary }}>
          {data.footerNote || 'HTTP/1.1 429 Too Many Requests · Retry-After: 60s'}
        </span>
        <span
          style={{
            fontFamily: FONT_MONO,
            fontSize: 17,
            fontWeight: 800,
            color: sawBlocked ? red : emerald,
            whiteSpace: 'nowrap',
          }}
        >
          {sawBlocked ? 'REJECTED' : 'ACTIVE'}
        </span>
      </div>
    </div>
  );
};
