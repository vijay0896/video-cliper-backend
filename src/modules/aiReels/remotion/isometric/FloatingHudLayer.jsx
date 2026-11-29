import React, { useMemo } from 'react';
import { AbsoluteFill, spring, useVideoConfig } from 'remotion';
import { WordCaptions } from '../components/WordCaptions.jsx';
import {
  getEntityTopHeight,
  getPacketTrajectory,
  projectWorldToScreen,
} from './isoCamera.js';

const STATUS_STYLE = {
  danger: { bg: 'rgba(239, 68, 68, 0.22)', border: '#EF4444', text: '#FCA5A5', dot: '#EF4444' },
  ok: { bg: 'rgba(16, 185, 129, 0.20)', border: '#10B981', text: '#6EE7B7', dot: '#10B981' },
  warn: { bg: 'rgba(245, 158, 11, 0.20)', border: '#F59E0B', text: '#FCD34D', dot: '#F59E0B' },
  info: { bg: 'rgba(56, 189, 248, 0.18)', border: '#38BDF8', text: '#BAE6FD', dot: '#38BDF8' },
};

/**
 * Projected 3D->2D floating labels locked deterministically above every low-poly entity + moving packet/shield badges.
 */
const ProjectedLabelsOverlay = ({
  worldMap,
  plan,
  cameraTarget,
  globalFrame,
  localFrame,
  sceneFrames,
  environment,
}) => {
  const entities = worldMap?.worldEntities || [];
  const focusId = plan?.focusEntityId;
  const actionType = plan?.actionType;
  const actionData = plan?.actionData || {};

  const entitiesById = useMemo(() => {
    const map = new Map();
    entities.forEach((e) => map.set(e.id, e));
    return map;
  }, [entities]);

  const pulseOpacity = 0.55 + 0.45 * Math.sin(globalFrame / 4);

  const entityLabels = entities.map((entity) => {
    const topY = getEntityTopHeight(entity.type) + 0.6;
    const screen = projectWorldToScreen([entity.x || 0, topY, entity.z || 0], cameraTarget);
    const clampedX = Math.max(105, Math.min(975, screen.x));
    const clampedY = Math.max(605, Math.min(1535, screen.y));
    const isFocused = entity.id === focusId;
    const color = entity.color || environment.accentSecondary;

    return { entity, x: clampedX, y: clampedY, isFocused, color };
  });

  // Floating packet badge when move_packet runs
  let packetBadge = null;
  if (actionType === 'move_packet' && actionData.badgeText) {
    const fromEnt = entitiesById.get(actionData.fromId);
    const toEnt = entitiesById.get(actionData.toId);
    const traj = getPacketTrajectory(fromEnt, toEnt, localFrame, sceneFrames);
    if (traj) {
      const pos = projectWorldToScreen(
        [traj.head.x, traj.head.y + 0.62, traj.head.z],
        cameraTarget
      );
      packetBadge = {
        x: Math.max(115, Math.min(965, pos.x)),
        y: Math.max(600, Math.min(1510, pos.y)),
        text: actionData.badgeText,
      };
    }
  }

  // Floating status seal badge for shield_lock / gate_block / gate_open above focused entity
  let shieldBadge = null;
  if (['shield_lock', 'gate_block', 'gate_open'].includes(actionType) && actionData.badgeText) {
    const focusAnchor = entityLabels.find((item) => item.isFocused);
    if (focusAnchor) {
      const isDanger = actionType === 'gate_block';
      shieldBadge = {
        x: focusAnchor.x,
        y: Math.max(595, focusAnchor.y - 52),
        text: actionData.badgeText,
        palette: isDanger ? STATUS_STYLE.danger : STATUS_STYLE.ok,
      };
    }
  }

  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 18 }}>
      {entityLabels.map(({ entity, x, y, isFocused, color }) => (
        <div
          key={entity.id}
          style={{
            position: 'absolute',
            left: x,
            top: y,
            transform: 'translate(-50%, -100%)',
            zIndex: isFocused ? 22 : 18,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: isFocused ? '8px 16px' : '6px 13px',
            borderRadius: 999,
            backgroundColor: isFocused ? 'rgba(11, 17, 29, 0.92)' : 'rgba(15, 22, 34, 0.78)',
            border: isFocused ? `2px solid ${color}` : `1px solid ${color}66`,
            boxShadow: isFocused
              ? `0 0 22px ${color}66, 0 8px 20px rgba(0,0,0,0.55)`
              : '0 4px 12px rgba(0,0,0,0.45)',
            whiteSpace: 'nowrap',
          }}
        >
          <span
            style={{
              width: isFocused ? 9 : 7,
              height: isFocused ? 9 : 7,
              borderRadius: 999,
              backgroundColor: color,
              opacity: isFocused ? pulseOpacity : 0.85,
              boxShadow: isFocused ? `0 0 10px ${color}` : 'none',
            }}
          />
          <span
            style={{
              fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
              fontSize: isFocused ? 21 : 18,
              fontWeight: isFocused ? 800 : 700,
              color: isFocused ? '#FFFFFF' : '#CBD5E1',
              letterSpacing: '0.01em',
            }}
          >
            {entity.label}
          </span>
        </div>
      ))}

      {packetBadge && (
        <div
          style={{
            position: 'absolute',
            left: packetBadge.x,
            top: packetBadge.y,
            transform: 'translate(-50%, -100%)',
            zIndex: 24,
            padding: '6px 14px',
            borderRadius: 10,
            backgroundColor: environment.accentPrimary,
            boxShadow: `0 0 20px ${environment.accentPrimary}88, 0 6px 16px rgba(0,0,0,0.5)`,
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: 18,
            fontWeight: 800,
            color: '#0B0F19',
            whiteSpace: 'nowrap',
          }}
        >
          {packetBadge.text}
        </div>
      )}

      {shieldBadge && (
        <div
          style={{
            position: 'absolute',
            left: shieldBadge.x,
            top: shieldBadge.y,
            transform: 'translate(-50%, -100%)',
            zIndex: 24,
            padding: '6px 14px',
            borderRadius: 10,
            backgroundColor: shieldBadge.palette.bg,
            border: `1.5px solid ${shieldBadge.palette.border}`,
            boxShadow: `0 0 20px ${shieldBadge.palette.border}66`,
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: 18,
            fontWeight: 800,
            color: '#FFFFFF',
            whiteSpace: 'nowrap',
          }}
        >
          {shieldBadge.text}
        </div>
      )}
    </div>
  );
};

/**
 * 2D HUD overlay layered cleanly over the 3D Isometric stage:
 * - Top node-stepper progress track
 * - Rich upper HUD card (y: 160..580, width 940px) with staggered metric rows
 * - Deterministic 3D->2D floating labels above every entity + moving packet/shield badges
 * - Bottom-left status pill + high-contrast WordCaptions
 */
export const FloatingHudLayer = ({
  scene,
  sceneIndex,
  totalScenes,
  worldMap,
  cameraTarget,
  globalFrame,
  localFrame,
  sceneFrames,
  environment,
  captions,
  showProgressBar,
}) => {
  const { fps } = useVideoConfig();
  const plan = scene?.dioramaPlan || {};
  const hudCard = plan.hudCard || {};
  const metrics = Array.isArray(hudCard.metrics) ? hudCard.metrics.slice(0, 3) : [];
  const badgeText = plan.actionData?.badgeText;

  const enter = spring({
    frame: localFrame,
    fps,
    config: { damping: 15, stiffness: 135 },
  });

  const captionTheme = {
    isLight: false,
    captionPillBg: environment.captionPillBg,
    captionText: environment.captionText,
    captionHighlight: environment.captionHighlight,
    cardBorder: environment.hudBorder,
    accentPrimary: environment.accentPrimary,
  };

  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {/* Top Connected Node-Stepper Progress Bar */}
      {showProgressBar && (
        <div
          style={{
            position: 'absolute',
            top: 56,
            left: 70,
            right: 70,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            zIndex: 30,
          }}
        >
          {Array.from({ length: totalScenes }).map((_, idx) => {
            const done = idx < sceneIndex;
            const active = idx === sceneIndex;
            return (
              <React.Fragment key={idx}>
                <div
                  style={{
                    width: active ? 32 : 24,
                    height: active ? 32 : 24,
                    borderRadius: 999,
                    backgroundColor: active
                      ? environment.accentPrimary
                      : done
                        ? environment.accentSecondary
                        : 'rgba(255, 255, 255, 0.14)',
                    border: active ? '3px solid #FFFFFF' : '1.5px solid rgba(255,255,255,0.3)',
                    boxShadow: active ? `0 0 18px ${environment.accentPrimary}` : 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                    fontSize: active ? 15 : 13,
                    fontWeight: 800,
                    color: active || done ? '#0B0F19' : 'rgba(255,255,255,0.65)',
                    flexShrink: 0,
                  }}
                >
                  {idx + 1}
                </div>
                {idx < totalScenes - 1 && (
                  <div
                    style={{
                      flex: 1,
                      height: 4,
                      borderRadius: 999,
                      backgroundColor: done
                        ? environment.accentSecondary
                        : 'rgba(255, 255, 255, 0.16)',
                      overflow: 'hidden',
                    }}
                  >
                    {active && (
                      <div
                        style={{
                          height: '100%',
                          width: `${Math.min(100, Math.round((localFrame / Math.max(1, sceneFrames)) * 100))}%`,
                          backgroundColor: environment.accentPrimary,
                        }}
                      />
                    )}
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      )}

      {/* Rich Upper HUD Card (y: 160..580 zone, width 940px) */}
      <div
        style={{
          position: 'absolute',
          top: 152,
          left: 70,
          width: 940,
          maxHeight: 420,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          transform: `translateY(${(1 - enter) * 18}px)`,
          opacity: enter,
          zIndex: 25,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 9,
              padding: '7px 18px',
              borderRadius: 999,
              backgroundColor: environment.hudBg,
              border: `1.5px solid ${environment.hudBorder}`,
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              fontSize: 19,
              fontWeight: 700,
              letterSpacing: '0.1em',
              color: environment.accentSecondary,
              textTransform: 'uppercase',
            }}
          >
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: 999,
                backgroundColor: environment.accentPrimary,
              }}
            />
            {hudCard.pillTag || `${String(sceneIndex + 1).padStart(2, '0')} · OVERVIEW`}
          </span>

          {badgeText && (
            <span
              style={{
                padding: '7px 16px',
                borderRadius: 10,
                backgroundColor: `${environment.accentPrimary}26`,
                border: `1.5px solid ${environment.accentPrimary}`,
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                fontSize: 18,
                fontWeight: 800,
                color: '#FFFFFF',
                textTransform: 'uppercase',
              }}
            >
              {badgeText}
            </span>
          )}
        </div>

        <div
          style={{
            padding: '24px 28px',
            borderRadius: 24,
            backgroundColor: environment.hudBg,
            border: `1.5px solid ${environment.hudBorder}`,
            backdropFilter: 'blur(16px)',
            boxShadow: '0 22px 48px rgba(0, 0, 0, 0.52)',
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
          }}
        >
          <h2
            style={{
              margin: 0,
              fontSize: 42,
              fontWeight: 900,
              lineHeight: 1.14,
              color: environment.textPrimary,
              letterSpacing: '-0.02em',
            }}
          >
            {hudCard.title || 'Architecture Stage'}
          </h2>

          {metrics.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {metrics.map((m, idx) => {
                const palette = STATUS_STYLE[m.status] || STATUS_STYLE.info;
                const rowSpring = spring({
                  frame: Math.max(0, localFrame - 6 - idx * 8),
                  fps,
                  config: { damping: 14, stiffness: 140 },
                });
                return (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 16,
                      padding: '12px 18px',
                      borderRadius: 14,
                      backgroundColor: palette.bg,
                      border: `1px solid ${palette.border}55`,
                      transform: `translateY(${(1 - rowSpring) * 14}px)`,
                      opacity: rowSpring,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: 999,
                          backgroundColor: palette.dot,
                          flexShrink: 0,
                        }}
                      />
                      <span
                        style={{
                          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                          fontSize: 20,
                          fontWeight: 700,
                          letterSpacing: '0.06em',
                          color: palette.text,
                          textTransform: 'uppercase',
                        }}
                      >
                        {m.label || 'Signal'}
                      </span>
                    </div>

                    <span
                      style={{
                        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                        fontSize: 22,
                        fontWeight: 800,
                        color: '#FFFFFF',
                      }}
                    >
                      {m.value}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Deterministic 3D-Projected Entity Labels & Action Badges */}
      <ProjectedLabelsOverlay
        worldMap={worldMap}
        plan={plan}
        cameraTarget={cameraTarget}
        globalFrame={globalFrame}
        localFrame={localFrame}
        sceneFrames={sceneFrames}
        environment={environment}
      />

      {/* Bottom-Left Engineering Takeaway Status Pill */}
      {plan.statusBarText && (
        <div
          style={{
            position: 'absolute',
            bottom: 350,
            left: 70,
            right: 70,
            display: 'flex',
            justifyContent: 'flex-start',
            opacity: enter,
            zIndex: 25,
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 10,
              padding: '10px 18px',
              borderRadius: 14,
              backgroundColor: environment.hudBg,
              border: `1px solid ${environment.hudBorder}`,
              backdropFilter: 'blur(10px)',
            }}
          >
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: 999,
                backgroundColor: environment.accentPrimary,
              }}
            />
            <span
              style={{
                fontSize: 22,
                fontWeight: 700,
                color: environment.textPrimary,
              }}
            >
              {plan.statusBarText}
            </span>
          </div>
        </div>
      )}

      {/* Synced High-Contrast Word Captions */}
      {captions && (
        <WordCaptions
          wordTimings={scene?.wordTimings}
          localFrame={localFrame}
          theme={captionTheme}
        />
      )}
    </AbsoluteFill>
  );
};
