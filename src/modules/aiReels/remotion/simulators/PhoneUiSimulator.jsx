import React from 'react';
import { interpolate, spring, useVideoConfig } from 'remotion';
import { SystemAssetBadge } from '../SystemNodeCard.jsx';
import { FONT_MONO, FONT_SANS, getSceneBeats, resolveTonePalette } from './simulatorUtils.js';
import { BlueprintCard, TerminalHeaderBar } from './SimulatorPrimitives.jsx';

/**
 * Mobile App / OTP Verification & Lockout Simulator (`phone_ui`),
 * modeled after `ref/video.MP4` (OTP boxes, attempt counter, locked state, and companion bot/scale card).
 */
export const PhoneUiSimulator = ({ data = {}, frame = 0, sceneFrames = 180, theme = {}, sceneText = '' }) => {
  const { fps } = useVideoConfig();
  const beats = getSceneBeats(frame, sceneFrames);
  const isLight = Boolean(theme.isLight);
  const orange = theme.accentPrimary || '#F97316';
  const red = theme.accentDanger || '#EF4444';
  const emerald = theme.accentSecondary || '#10B981';

  const attempts = Array.isArray(data.attempts) && data.attempts.length > 0
    ? data.attempts.slice(0, 3)
    : ['4812', '9031', '2148'];
  const maxAttempts = Math.max(1, Number(data.maxAttempts) || 3);
  const isBlocked = beats.beatIndex >= 1;
  const activeAttemptIdx = Math.min(
    attempts.length - 1,
    Math.floor((frame / Math.max(18, beats.beat2Start)) * attempts.length)
  );
  const currentCode = String(attempts[activeAttemptIdx] || '4812').padEnd(4, '•').slice(0, 4);

  const lockPop = spring({
    frame: Math.max(0, frame - beats.beat2Start),
    fps,
    config: { damping: 13, stiffness: 165 },
  });
  const companionPop = spring({
    frame: Math.max(0, frame - beats.beat3Start),
    fps,
    config: { damping: 14, stiffness: 155 },
  });

  const headerTone = isBlocked ? 'danger' : 'info';
  const lockTimerSec = Math.max(
    0,
    Math.round(interpolate(beats.beat2, [0, 1], [30 * 60, 29 * 60 + 48]))
  );
  const mins = String(Math.floor(lockTimerSec / 60)).padStart(2, '0');
  const secs = String(lockTimerSec % 60).padStart(2, '0');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, width: '100%' }}>
      <BlueprintCard
        theme={theme}
        frame={frame}
        fps={fps}
        borderColor={isBlocked ? `${red}88` : undefined}
        padding="0"
      >
        <TerminalHeaderBar
          title={data.appTitle || 'mobile_auth_app'}
          rightBadge={isBlocked ? data.blockBadge || 'LOCKED · 429' : `ATTEMPT ${Math.min(maxAttempts, activeAttemptIdx + 1)} / ${maxAttempts}`}
          rightTone={headerTone}
          theme={theme}
        />

        <div style={{ padding: '26px 32px', display: 'flex', justifyContent: 'center' }}>
          {/* Sleek Mobile Phone Mockup Frame */}
          <div
            style={{
              width: 520,
              borderRadius: 34,
              padding: '22px 28px 30px',
              backgroundColor: isLight ? '#FFFFFF' : '#0B0D12',
              border: `3px solid ${isBlocked ? red : isLight ? '#CBD5E1' : 'rgba(255,255,255,0.16)'}`,
              boxShadow: isBlocked
                ? `0 18px 44px ${red}33`
                : '0 18px 44px rgba(0, 0, 0, 0.38)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 18,
            }}
          >
            {/* Dynamic Island Notch */}
            <div
              style={{
                width: 96,
                height: 14,
                borderRadius: 999,
                backgroundColor: isLight ? '#0F172A' : '#1E293B',
              }}
            />

            {!isBlocked ? (
              <>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontFamily: FONT_SANS, fontSize: 32, fontWeight: 800, color: theme.textPrimary }}>
                    {data.screenTitle || 'Enter OTP'}
                  </div>
                  <div style={{ fontFamily: FONT_MONO, fontSize: 18, color: theme.textMuted, marginTop: 4 }}>
                    {data.screenSubtitle || 'sent to +91 •••••• 210'}
                  </div>
                </div>

                {/* 4 Animated Code Boxes */}
                <div style={{ display: 'flex', gap: 14, marginTop: 4 }}>
                  {currentCode.split('').map((digit, dIdx) => (
                    <div
                      key={dIdx}
                      style={{
                        width: 78,
                        height: 86,
                        borderRadius: 16,
                        border: `2.5px solid ${orange}`,
                        backgroundColor: isLight ? '#FFF7ED' : 'rgba(249, 115, 22, 0.08)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontFamily: FONT_MONO,
                        fontSize: 42,
                        fontWeight: 900,
                        color: theme.textPrimary,
                      }}
                    >
                      {digit}
                    </div>
                  ))}
                </div>

                <div style={{ textAlign: 'center', marginTop: 2 }}>
                  <div style={{ fontFamily: FONT_SANS, fontSize: 22, fontWeight: 700, color: orange }}>
                    ✕ Invalid / Excess Request
                  </div>
                  <div style={{ fontFamily: FONT_MONO, fontSize: 18, color: theme.textMuted, marginTop: 2 }}>
                    attempt {Math.min(maxAttempts, activeAttemptIdx + 1)} of {maxAttempts}
                  </div>
                </div>
              </>
            ) : (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 12,
                  padding: '8px 0',
                  transform: `scale(${0.92 + lockPop * 0.08})`,
                }}
              >
                <div
                  style={{
                    width: 72,
                    height: 72,
                    borderRadius: 20,
                    backgroundColor: 'rgba(239, 68, 68, 0.14)',
                    border: `2px solid ${red}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke={red} strokeWidth="2.4">
                    <rect x="4" y="11" width="16" height="10" rx="2" />
                    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                  </svg>
                </div>
                <div style={{ fontFamily: FONT_SANS, fontSize: 32, fontWeight: 800, color: theme.textPrimary, textAlign: 'center' }}>
                  {data.blockedTitle || 'Too many attempts'}
                </div>
                <div style={{ fontFamily: FONT_MONO, fontSize: 44, fontWeight: 900, color: '#2563EB', letterSpacing: '0.04em' }}>
                  {data.lockTimerLabel || `${mins}:${secs}`}
                </div>
                <div
                  style={{
                    padding: '6px 16px',
                    borderRadius: 999,
                    backgroundColor: 'rgba(249, 115, 22, 0.14)',
                    border: `1.5px solid ${orange}`,
                    fontFamily: FONT_MONO,
                    fontSize: 18,
                    fontWeight: 800,
                    color: orange,
                  }}
                >
                  {data.lockBadge || 'RATE LIMIT ACTIVE'}
                </div>
              </div>
            )}
          </div>
        </div>
      </BlueprintCard>

      {/* Companion Threat / Takeaway Strip (Beat 3) */}
      {(data.threatLabel || data.footerNote) && (
        <div
          style={{
            padding: '16px 22px',
            borderRadius: 16,
            backgroundColor: theme.cardBg || '#161922',
            border: `1.5px solid ${resolveTonePalette(data.threatTone || 'warn', theme).border}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
            opacity: companionPop,
            transform: `translateY(${interpolate(companionPop, [0, 1], [12, 0])}px)`,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
            <SystemAssetBadge
              iconKey={data.iconKey || 'shield'}
              label={data.threatLabel || data.appTitle || 'security'}
              sceneText={sceneText}
              isActive
              isLight={isLight}
              size={42}
            />
            <span style={{ fontFamily: FONT_SANS, fontSize: 24, fontWeight: 700, color: theme.textPrimary }}>
              {data.threatLabel || data.footerNote}
            </span>
          </div>
          {data.threatBadge && (
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: 17,
                fontWeight: 800,
                color: orange,
                whiteSpace: 'nowrap',
              }}
            >
              {data.threatBadge}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
