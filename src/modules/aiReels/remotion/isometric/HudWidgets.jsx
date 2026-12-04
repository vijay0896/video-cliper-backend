import React from 'react';
import { interpolate, spring, useVideoConfig } from 'remotion';

/**
 * Shared HUD status color palettes used across interactive HUD widgets and 3D badges.
 */
export const HUD_STATUS_STYLE = {
  danger: { bg: 'rgba(239, 68, 68, 0.22)', border: '#EF4444', text: '#FCA5A5', dot: '#EF4444' },
  ok: { bg: 'rgba(16, 185, 129, 0.20)', border: '#10B981', text: '#6EE7B7', dot: '#10B981' },
  warn: { bg: 'rgba(245, 158, 11, 0.20)', border: '#F59E0B', text: '#FCD34D', dot: '#F59E0B' },
  info: { bg: 'rgba(56, 189, 248, 0.18)', border: '#38BDF8', text: '#BAE6FD', dot: '#38BDF8' },
};

const FONT_SANS = "'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, BlinkMacSystemFont, sans-serif";
const FONT_MONO = "'Fira Code', 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace";

const WidgetHeader = ({ pillTag, title, badge, environment }) => (
  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
      {pillTag && (
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            alignSelf: 'flex-start',
            padding: '5px 14px',
            borderRadius: 999,
            backgroundColor: `${environment.accentPrimary}22`,
            border: `1.5px solid ${environment.accentPrimary}`,
          }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: 999,
              backgroundColor: environment.accentPrimary,
            }}
          />
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 18,
              fontWeight: 800,
              letterSpacing: '0.07em',
              color: environment.accentPrimary,
            }}
          >
            {pillTag}
          </span>
        </div>
      )}
      {title && (
        <div
          style={{
            fontFamily: FONT_SANS,
            fontSize: 34,
            fontWeight: 800,
            lineHeight: 1.15,
            color: environment.textPrimary || '#F8FAFC',
          }}
        >
          {title}
        </div>
      )}
    </div>

    {badge && (
      <div
        style={{
          padding: '8px 16px',
          borderRadius: 12,
          backgroundColor: `${environment.accentSecondary}24`,
          border: `1.5px solid ${environment.accentSecondary}`,
          fontFamily: FONT_MONO,
          fontSize: 20,
          fontWeight: 800,
          color: '#FFFFFF',
          whiteSpace: 'nowrap',
          alignSelf: 'center',
        }}
      >
        {badge}
      </div>
    )}
  </div>
);

/**
 * 1. Animated Slot / Retry / Rate-Limit Counter Widget (`slot_counter`)
 */
const SlotCounterWidget = ({ widget, localFrame, fps, environment }) => {
  const slots = Array.isArray(widget.slots) && widget.slots.length > 0
    ? widget.slots
    : [
        { label: '1', ok: true },
        { label: '2', ok: true },
        { label: '3', ok: true },
        { label: '4', ok: false },
      ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <WidgetHeader
        pillTag={widget.pillTag}
        title={widget.title}
        badge={widget.badge}
        environment={environment}
      />
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'nowrap' }}>
        {slots.map((slot, idx) => {
          const pop = spring({
            frame: Math.max(0, localFrame - idx * 5),
            fps,
            config: { damping: 13, stiffness: 155 },
          });
          const palette = slot.ok ? HUD_STATUS_STYLE.ok : HUD_STATUS_STYLE.danger;
          return (
            <div
              key={idx}
              style={{
                flex: 1,
                padding: '14px 10px',
                borderRadius: 14,
                backgroundColor: palette.bg,
                border: `2px solid ${palette.border}`,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 6,
                opacity: pop,
                transform: `scale(${interpolate(pop, [0, 1], [0.8, 1])})`,
                boxShadow: `0 0 18px ${palette.border}33`,
              }}
            >
              <span style={{ fontSize: 28, fontWeight: 900, color: palette.text, lineHeight: 1 }}>
                {slot.ok ? '✓' : '✕'}
              </span>
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 18,
                  fontWeight: 800,
                  color: '#FFFFFF',
                }}
              >
                {slot.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/**
 * 2. Horizontal Timeline Scrubber Widget (`timeline_scrubber`)
 */
const TimelineScrubberWidget = ({ widget, localFrame, sceneFrames, fps, environment }) => {
  const events = Array.isArray(widget.events) && widget.events.length > 0
    ? widget.events
    : [
        { time: '0.2s', label: 'Request Sent', status: 'info' },
        { time: '0.8s', label: 'Routing', status: 'warn' },
        { time: '1.6s', label: 'Completed', status: 'ok' },
      ];

  const sweepPct = Math.min(
    100,
    Math.round((localFrame / Math.max(20, Math.round(sceneFrames * 0.65))) * 100)
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <WidgetHeader
        pillTag={widget.pillTag}
        title={widget.title}
        badge={widget.badge}
        environment={environment}
      />
      <div style={{ position: 'relative', paddingTop: 14 }}>
        {/* Connecting progress line */}
        <div
          style={{
            position: 'absolute',
            top: 30,
            left: 36,
            right: 36,
            height: 6,
            borderRadius: 999,
            backgroundColor: 'rgba(255,255,255,0.14)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${sweepPct}%`,
              background: `linear-gradient(90deg, ${environment.accentSecondary}, ${environment.accentPrimary})`,
            }}
          />
        </div>

        {/* Event nodes */}
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, position: 'relative' }}>
          {events.map((ev, idx) => {
            const threshold = (idx / Math.max(1, events.length - 1)) * 85;
            const reached = sweepPct >= threshold;
            const nodeSpring = spring({
              frame: Math.max(0, localFrame - idx * 7),
              fps,
              config: { damping: 14, stiffness: 140 },
            });
            const palette = HUD_STATUS_STYLE[ev.status] || HUD_STATUS_STYLE.info;
            return (
              <div
                key={idx}
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  textAlign: 'center',
                  gap: 8,
                  opacity: nodeSpring,
                }}
              >
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 999,
                    backgroundColor: reached ? palette.dot : '#1E293B',
                    border: `3px solid ${reached ? '#FFFFFF' : palette.border}`,
                    boxShadow: reached ? `0 0 18px ${palette.dot}` : 'none',
                  }}
                />
                <span
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 19,
                    fontWeight: 800,
                    color: palette.text,
                  }}
                >
                  {ev.time}
                </span>
                <span
                  style={{
                    fontFamily: FONT_SANS,
                    fontSize: 21,
                    fontWeight: 700,
                    color: '#FFFFFF',
                    lineHeight: 1.2,
                  }}
                >
                  {ev.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/**
 * 3. Live Code / Redis State Inspector Window (`code_inspector`)
 */
const CodeInspectorWidget = ({ widget, localFrame, fps, environment }) => {
  const lines = Array.isArray(widget.codeLines) && widget.codeLines.length > 0
    ? widget.codeLines
    : ['KEY: user_session', 'STATUS: ACTIVE', 'TTL: "300s"'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <WidgetHeader
        pillTag={widget.pillTag}
        title={widget.title}
        badge={widget.badge}
        environment={environment}
      />
      <div
        style={{
          backgroundColor: '#070B14',
          borderRadius: 14,
          border: '1.5px solid rgba(148, 163, 184, 0.25)',
          padding: '12px 18px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ width: 11, height: 11, borderRadius: 999, backgroundColor: '#EF4444' }} />
          <span style={{ width: 11, height: 11, borderRadius: 999, backgroundColor: '#F59E0B' }} />
          <span style={{ width: 11, height: 11, borderRadius: 999, backgroundColor: '#10B981' }} />
          <span
            style={{
              marginLeft: 8,
              fontFamily: FONT_MONO,
              fontSize: 15,
              color: '#94A3B8',
            }}
          >
            inspector.log
          </span>
        </div>
        {lines.map((line, idx) => {
          const lineSpring = spring({
            frame: Math.max(0, localFrame - (idx * 5 + 4)),
            fps,
            config: { damping: 16, stiffness: 150 },
          });
          const sepIdx = line.indexOf(':');
          const hasKey = sepIdx > 0 && sepIdx < 24;
          const keyPart = hasKey ? line.slice(0, sepIdx + 1) : '';
          const valPart = hasKey ? line.slice(sepIdx + 1) : line;

          return (
            <div
              key={idx}
              style={{
                fontFamily: FONT_MONO,
                fontSize: 22,
                fontWeight: 700,
                lineHeight: 1.3,
                opacity: lineSpring,
                transform: `translateX(${interpolate(lineSpring, [0, 1], [16, 0])}px)`,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {hasKey && <span style={{ color: '#38BDF8' }}>{keyPart}</span>}
              <span style={{ color: '#6EE7B7' }}>{valPart}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/**
 * 4. Animated Math Formula & PIN Reveal Block (`math_formula`)
 */
const MathFormulaWidget = ({ widget, localFrame, fps, environment }) => {
  const steps = Array.isArray(widget.formulaSteps) && widget.formulaSteps.length > 0
    ? widget.formulaSteps
    : ['INPUT', 'PROCESS', 'RESULT'];
  const pins = Array.isArray(widget.pinDigits) ? widget.pinDigits : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <WidgetHeader
        pillTag={widget.pillTag}
        title={widget.title}
        badge={widget.badge}
        environment={environment}
      />

      {pins.length > 0 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 14 }}>
          {pins.map((digit, idx) => {
            const pSpring = spring({
              frame: Math.max(0, localFrame - idx * 4),
              fps,
              config: { damping: 13, stiffness: 150 },
            });
            return (
              <div
                key={idx}
                style={{
                  width: 68,
                  height: 62,
                  borderRadius: 12,
                  backgroundColor: 'rgba(15, 23, 42, 0.9)',
                  border: `2px solid ${environment.accentSecondary}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: FONT_MONO,
                  fontSize: 28,
                  fontWeight: 900,
                  color: '#FFFFFF',
                  opacity: pSpring,
                  transform: `scale(${interpolate(pSpring, [0, 1], [0.85, 1])})`,
                }}
              >
                {digit}
              </div>
            );
          })}
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        {steps.map((step, idx) => {
          const isLast = idx === steps.length - 1;
          const sSpring = spring({
            frame: Math.max(0, localFrame - idx * 6),
            fps,
            config: { damping: 15, stiffness: 140 },
          });
          return (
            <div
              key={idx}
              style={{
                flex: 1,
                padding: '12px 14px',
                borderRadius: 12,
                backgroundColor: isLast ? `${environment.accentPrimary}28` : 'rgba(255,255,255,0.06)',
                border: isLast
                  ? `2px solid ${environment.accentPrimary}`
                  : '1px solid rgba(255,255,255,0.16)',
                textAlign: 'center',
                fontFamily: FONT_MONO,
                fontSize: 22,
                fontWeight: 800,
                color: isLast ? environment.accentPrimary : '#F8FAFC',
                opacity: sSpring,
                transform: `translateY(${interpolate(sSpring, [0, 1], [10, 0])}px)`,
              }}
            >
              {step}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/**
 * 5. Sleek Live Mobile App Notification Mockup (`phone_mockup`)
 */
const PhoneMockupWidget = ({ widget, localFrame, fps, environment }) => {
  const palette = HUD_STATUS_STYLE[widget.appStatus] || HUD_STATUS_STYLE.ok;
  const pop = spring({
    frame: Math.max(0, localFrame - 4),
    fps,
    config: { damping: 14, stiffness: 135 },
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <WidgetHeader pillTag={widget.pillTag} title={widget.title} badge={null} environment={environment} />
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '16px 22px',
          borderRadius: 18,
          backgroundColor: 'rgba(7, 11, 20, 0.92)',
          border: `2px solid ${palette.border}`,
          boxShadow: `0 0 24px ${palette.border}33`,
          opacity: pop,
          transform: `translateY(${interpolate(pop, [0, 1], [12, 0])}px)`,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            style={{
              width: 46,
              height: 46,
              borderRadius: 12,
              backgroundColor: palette.bg,
              border: `1.5px solid ${palette.border}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 24,
              fontWeight: 900,
              color: palette.text,
            }}
          >
            {widget.appStatus === 'danger' ? '!' : '✓'}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={{ fontFamily: FONT_SANS, fontSize: 20, fontWeight: 700, color: '#94A3B8' }}>
              {widget.appTitle || 'Live Client App'}
            </span>
            <span style={{ fontFamily: FONT_MONO, fontSize: 28, fontWeight: 900, color: '#FFFFFF' }}>
              {widget.appAmount || 'ACTIVE'}
            </span>
          </div>
        </div>
        <div
          style={{
            padding: '8px 16px',
            borderRadius: 999,
            backgroundColor: palette.bg,
            border: `1.5px solid ${palette.border}`,
            fontFamily: FONT_MONO,
            fontSize: 19,
            fontWeight: 800,
            color: palette.text,
          }}
        >
          {widget.badge || (widget.appStatus === 'danger' ? 'BLOCKED' : 'LIVE')}
        </div>
      </div>
    </div>
  );
};

/**
 * 6. Staggered Visual Recap Checklist (`recap_checklist`)
 */
const RecapChecklistWidget = ({ widget, localFrame, fps, environment }) => {
  const items = Array.isArray(widget.checklist) ? widget.checklist.slice(0, 4) : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <WidgetHeader
        pillTag={widget.pillTag}
        title={widget.title}
        badge={widget.badge}
        environment={environment}
      />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {items.map((row, idx) => {
          const rowSpring = spring({
            frame: Math.max(0, localFrame - (idx * 5 + 4)),
            fps,
            config: { damping: 16, stiffness: 145 },
          });
          const palette = HUD_STATUS_STYLE[row.status] || HUD_STATUS_STYLE.info;
          return (
            <div
              key={idx}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 14,
                padding: '11px 16px',
                borderRadius: 12,
                backgroundColor: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                opacity: rowSpring,
                transform: `translateY(${interpolate(rowSpring, [0, 1], [10, 0])}px)`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 999,
                    backgroundColor: palette.bg,
                    border: `1.5px solid ${palette.border}`,
                    color: palette.text,
                    fontSize: 15,
                    fontWeight: 900,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {row.status === 'danger' ? '!' : '✓'}
                </span>
                <span style={{ fontFamily: FONT_SANS, fontSize: 22, fontWeight: 700, color: '#CBD5E1' }}>
                  {row.label}
                </span>
              </div>
              <span
                style={{
                  padding: '5px 12px',
                  borderRadius: 8,
                  backgroundColor: palette.bg,
                  border: `1.5px solid ${palette.border}`,
                  fontFamily: FONT_MONO,
                  fontSize: 21,
                  fontWeight: 800,
                  color: '#FFFFFF',
                }}
              >
                {row.value}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const WIDGET_RENDERERS = {
  slot_counter: SlotCounterWidget,
  timeline_scrubber: TimelineScrubberWidget,
  code_inspector: CodeInspectorWidget,
  math_formula: MathFormulaWidget,
  phone_mockup: PhoneMockupWidget,
  recap_checklist: RecapChecklistWidget,
};

/**
 * Dispatcher rendering the scene's animated interactive UI Simulator HUD widget inside y: 170..640.
 */
export const InteractiveHudWidget = ({ plan, localFrame, sceneFrames, environment }) => {
  const { fps } = useVideoConfig();
  const enter = spring({
    frame: localFrame,
    fps,
    config: { damping: 16, stiffness: 135 },
  });

  const hudCard = plan?.hudCard || {};
  const rawWidget = plan?.hudWidget || {
    type: 'recap_checklist',
    pillTag: hudCard.pillTag || 'SYSTEM',
    title: hudCard.title || '',
    badge: plan?.actionData?.badgeText || '',
    checklist: hudCard.metrics || [],
  };

  const Renderer = WIDGET_RENDERERS[rawWidget.type] || RecapChecklistWidget;

  return (
    <div
      style={{
        position: 'absolute',
        top: 170,
        left: 70,
        width: 940,
        maxHeight: 470,
        backgroundColor: environment.hudBg || 'rgba(15, 22, 34, 0.88)',
        border: `1.5px solid ${environment.hudBorder || 'rgba(56, 189, 248, 0.35)'}`,
        borderRadius: 24,
        padding: '22px 26px',
        boxShadow: '0 20px 50px rgba(0, 0, 0, 0.55)',
        backdropFilter: 'blur(12px)',
        opacity: enter,
        transform: `translateY(${interpolate(enter, [0, 1], [-18, 0])}px)`,
        zIndex: 26,
      }}
    >
      <Renderer
        widget={rawWidget}
        localFrame={localFrame}
        sceneFrames={sceneFrames}
        fps={fps}
        environment={environment}
      />
    </div>
  );
};
