import React from 'react';
import { interpolate, spring, useVideoConfig } from 'remotion';
import { SystemAssetBadge } from '../SystemNodeCard.jsx';
import { FONT_MONO, FONT_SANS, getSceneBeats, resolveTonePalette } from './simulatorUtils.js';
import { BlueprintCard, TerminalHeaderBar } from './SimulatorPrimitives.jsx';

const ARROW_TONE_COLOR = {
  request: '#38BDF8',
  response: '#10B981',
  warn: '#F59E0B',
  danger: '#EF4444',
  purple: '#C084FC',
};

/**
 * Clean Client <-> Server / Gateway sequence diagram simulator (`sequence_flow`),
 * inspired by `ref/` timeline diagrams (Polling, Long Polling, WebSocket, SSE, Leases, Webhooks).
 */
export const SequenceFlowSimulator = ({ data = {}, frame = 0, sceneFrames = 180, theme = {}, sceneText = '' }) => {
  const { fps } = useVideoConfig();
  const beats = getSceneBeats(frame, sceneFrames);
  const isLight = Boolean(theme.isLight);

  const leftLabel = data.leftLabel || 'CLIENT';
  const rightLabel = data.rightLabel || 'SERVER';
  const steps =
    Array.isArray(data.steps) && data.steps.length > 0
      ? data.steps.slice(0, 5)
      : [
          { from: 'left', label: 'GET /messages', tone: 'request' },
          { from: 'right', label: 'held.. until update', tone: 'warn', isHold: true },
          { from: 'right', label: '200 OK · new payload ✓', tone: 'response' },
        ];

  const footerTone = data.statusTone || (beats.beatIndex >= 2 ? 'ok' : 'info');
  const footerPalette = resolveTonePalette(footerTone, theme);
  const revealWindow = Math.max(20, Math.round(sceneFrames * 0.72));

  return (
    <BlueprintCard theme={theme} frame={frame} fps={fps} padding="0">
      <TerminalHeaderBar
        title={data.title || 'SEQUENCE TRACE'}
        rightBadge={data.statusBadge || `${steps.length} HOPS`}
        rightTone={footerTone}
        theme={theme}
      />

      <div style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 18 }}>
        {/* Actor Lifeline Headers */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 18px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <SystemAssetBadge
              iconKey={data.leftIconKey || 'mobile-app'}
              label={leftLabel}
              sceneText={sceneText}
              isActive={beats.beatIndex === 0}
              isLight={isLight}
              size={38}
            />
            <span style={{ fontFamily: FONT_MONO, fontSize: 19, fontWeight: 800, color: theme.textPrimary, letterSpacing: '0.06em' }}>
              {leftLabel}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontFamily: FONT_MONO, fontSize: 19, fontWeight: 800, color: theme.textPrimary, letterSpacing: '0.06em' }}>
              {rightLabel}
            </span>
            <SystemAssetBadge
              iconKey={data.rightIconKey || 'server-rack'}
              label={rightLabel}
              sceneText={sceneText}
              isActive={beats.beatIndex >= 1}
              isLight={isLight}
              size={38}
            />
          </div>
        </div>

        {/* Vertical Lifelines + Animated Signal Arrows */}
        <div style={{ position: 'relative', padding: '12px 48px', display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Dashed Lifelines */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: 68,
              borderLeft: `2px dashed ${isLight ? 'rgba(15,23,42,0.16)' : 'rgba(148,163,184,0.22)'}`,
            }}
          />
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              right: 68,
              borderLeft: `2px dashed ${isLight ? 'rgba(15,23,42,0.16)' : 'rgba(148,163,184,0.22)'}`,
            }}
          />

          {steps.map((step, idx) => {
            const delay = Math.round((idx / Math.max(1, steps.length)) * revealWindow);
            const enter = spring({
              frame: Math.max(0, frame - delay),
              fps,
              config: { damping: 15, stiffness: 155 },
            });
            const drawPct = interpolate(Math.max(0, frame - delay), [0, 14], [0, 100], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            });
            const isFromLeft = step.from !== 'right';
            const hex = ARROW_TONE_COLOR[step.tone] || (isFromLeft ? '#38BDF8' : '#10B981');

            return (
              <div
                key={idx}
                style={{
                  position: 'relative',
                  zIndex: 2,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  paddingInline: 24,
                  opacity: enter,
                }}
              >
                <div style={{ textAlign: 'center' }}>
                  <span
                    style={{
                      display: 'inline-block',
                      padding: '4px 12px',
                      borderRadius: 8,
                      backgroundColor: isLight ? '#F1F5F9' : '#11161F',
                      border: step.isHold ? `1px dashed ${hex}` : `1px solid ${hex}44`,
                      fontFamily: FONT_MONO,
                      fontSize: 19,
                      fontWeight: 700,
                      color: step.isHold ? '#FBBF24' : hex,
                    }}
                  >
                    {step.label}
                  </span>
                </div>

                {/* Directional Progress Line & Arrowhead */}
                <div style={{ position: 'relative', height: 14, display: 'flex', alignItems: 'center' }}>
                  <div
                    style={{
                      width: '100%',
                      height: 3,
                      borderRadius: 999,
                      backgroundColor: 'rgba(148, 163, 184, 0.14)',
                      display: 'flex',
                      justifyContent: isFromLeft ? 'flex-start' : 'flex-end',
                    }}
                  >
                    <div
                      style={{
                        width: `${drawPct}%`,
                        height: '100%',
                        borderRadius: 999,
                        backgroundColor: hex,
                        boxShadow: `0 0 10px ${hex}88`,
                      }}
                    />
                  </div>
                  <span
                    style={{
                      position: 'absolute',
                      [isFromLeft ? 'right' : 'left']: -2,
                      fontFamily: FONT_SANS,
                      fontSize: 20,
                      fontWeight: 900,
                      color: hex,
                      opacity: drawPct > 75 ? 1 : 0,
                      lineHeight: 1,
                    }}
                  >
                    {isFromLeft ? '▶' : '◀'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Summary Note Pill */}
        {data.footerNote && (
          <div
            style={{
              padding: '14px 18px',
              borderRadius: 14,
              backgroundColor: footerPalette.bg,
              border: `1.5px solid ${footerPalette.border}`,
              fontFamily: FONT_MONO,
              fontSize: 19,
              fontWeight: 700,
              color: footerPalette.color,
              textAlign: 'center',
            }}
          >
            {data.footerNote}
          </div>
        )}
      </div>
    </BlueprintCard>
  );
};
