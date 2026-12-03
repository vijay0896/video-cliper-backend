import React from 'react';
import { interpolate, spring, useVideoConfig } from 'remotion';
import { SystemAssetBadge } from '../SystemNodeCard.jsx';
import { FONT_MONO, FONT_SANS, getSceneBeats, resolveTonePalette } from './simulatorUtils.js';
import { BlueprintCard, TerminalHeaderBar } from './SimulatorPrimitives.jsx';

const KEYWORDS_RE = /\b(SELECT|FROM|WHERE|JOIN|ON|IF|ELSE|RETURN|GET|POST|HTTP|REDIS|INCR|EXPIRE|SET|LOCK|COMMIT|ROLLBACK|TRUE|FALSE|NULL)\b/i;

const renderHighlightedLine = (line, isHighlighted, theme) => {
  const tokens = String(line || '').split(/(\s+|:|"[^"]*"|\b\d+\b)/g).filter(Boolean);
  const orange = theme.accentPrimary || '#F97316';
  const emerald = theme.accentSecondary || '#10B981';

  return tokens.map((tok, tIdx) => {
    let color = theme.textPrimary || '#F8FAFC';
    if (KEYWORDS_RE.test(tok)) color = orange;
    else if (/^"[^"]*"$/.test(tok)) color = emerald;
    else if (/^\d+$/.test(tok)) color = '#38BDF8';
    else if (tok === ':' || tok.startsWith('//') || tok.startsWith('#')) color = '#94A3B8';

    return (
      <span key={tIdx} style={{ color: isHighlighted && color === theme.textPrimary ? '#FFFFFF' : color }}>
        {tok}
      </span>
    );
  });
};

/**
 * Simulator 6: Dark Terminal / JSON / SQL Code Inspector with line-by-line typing & execution badge (`code_inspector`)
 */
export const CodeInspectorSimulator = ({ data, frame, sceneFrames, theme, sceneText = '' }) => {
  const { fps } = useVideoConfig();
  const beats = getSceneBeats(frame, sceneFrames);
  const orange = theme.accentPrimary || '#F97316';

  const lines = Array.isArray(data.lines) && data.lines.length > 0
    ? data.lines.slice(0, 7)
    : ['GET /api/pay -> user_42', 'TOKENS: 0 / 5', 'RETURN 429 TOO_MANY_REQUESTS'];

  const highlightIdx = Math.max(
    0,
    Math.min(lines.length - 1, Number(data.highlightLine ?? Math.max(0, lines.length - 1)))
  );

  const badgeTone = data.statusTone || (/429|ERR|FAIL|BLOCK|DROP|TIMEOUT/i.test(data.statusBadge || '') ? 'danger' : 'ok');
  const badgePalette = resolveTonePalette(badgeTone, theme);
  const badgePop = spring({
    frame: Math.max(0, frame - beats.beat3Start),
    fps,
    config: { damping: 14, stiffness: 165 },
  });

  const revealWindow = Math.max(24, beats.beat3Start - 6);

  return (
    <BlueprintCard theme={theme} frame={frame} fps={fps} padding="0">
      <TerminalHeaderBar
        title={data.filename || 'handler.ts'}
        rightBadge={beats.beatIndex === 2 ? data.statusBadge || 'EXECUTED' : 'LIVE TRACE'}
        rightTone={beats.beatIndex === 2 ? badgeTone : 'info'}
        theme={theme}
      />

      <div
        style={{
          padding: '24px 26px',
          backgroundColor: Boolean(theme.isLight) ? '#F8FAFC' : '#070A0F',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 4 }}>
          <SystemAssetBadge
            iconKey={data.iconKey}
            label={`${data.filename || ''} ${lines.join(' ')}`}
            sceneText={sceneText}
            isActive={beats.beatIndex >= 1}
            isLight={Boolean(theme.isLight)}
            size={40}
          />
          <span style={{ fontFamily: FONT_MONO, fontSize: 17, fontWeight: 700, color: theme.textMuted || '#94A3B8' }}>
            RUNTIME INSPECTOR · {data.filename || 'handler.ts'}
          </span>
        </div>
        {lines.map((line, idx) => {
          const appearFrame = Math.round((idx / Math.max(1, lines.length)) * revealWindow);
          const lineSpring = spring({
            frame: Math.max(0, frame - appearFrame),
            fps,
            config: { damping: 16, stiffness: 155 },
          });
          const isHighlighted = beats.beatIndex >= 1 && idx === highlightIdx;
          const rawLine = String(line || '');
          const typeChars = Math.max(1, Math.round(lineSpring * rawLine.length));
          const displayLine = lineSpring >= 0.96 ? rawLine : rawLine.slice(0, typeChars);

          return (
            <div
              key={idx}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 16,
                padding: '13px 16px',
                borderRadius: 12,
                backgroundColor: isHighlighted ? `${orange}18` : 'transparent',
                borderLeft: `4px solid ${isHighlighted ? orange : 'transparent'}`,
                opacity: lineSpring,
              }}
            >
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 19,
                  fontWeight: 700,
                  color: isHighlighted ? orange : theme.textMuted || '#64748B',
                  minWidth: 28,
                }}
              >
                {String(idx + 1).padStart(2, '0')}
              </span>
              <div
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 24,
                  fontWeight: 700,
                  lineHeight: 1.35,
                  wordBreak: 'break-word',
                }}
              >
                {renderHighlightedLine(displayLine, isHighlighted, theme)}
              </div>
            </div>
          );
        })}

        {data.statusBadge && (
          <div
            style={{
              marginTop: 10,
              padding: '15px 20px',
              borderRadius: 14,
              backgroundColor: badgePalette.bg,
              border: `1.5px solid ${badgePalette.border}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              opacity: badgePop,
              transform: `translateY(${interpolate(badgePop, [0, 1], [10, 0])}px)`,
            }}
          >
            <span style={{ fontFamily: FONT_MONO, fontSize: 19, fontWeight: 700, color: theme.textMuted }}>
              RUNTIME OUTPUT
            </span>
            <span style={{ fontFamily: FONT_MONO, fontSize: 22, fontWeight: 900, color: badgePalette.color }}>
              {data.statusBadge}
            </span>
          </div>
        )}
      </div>
    </BlueprintCard>
  );
};

/**
 * Simulator 7: Sequential Interviewer vs Candidate Pushback Chat UI (`interview_dialogue`)
 */
export const InterviewDialogueSimulator = ({ data, frame, sceneFrames, theme }) => {
  const { fps } = useVideoConfig();
  const beats = getSceneBeats(frame, sceneFrames);
  const orange = theme.accentPrimary || '#F97316';

  const qSpring = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: { damping: 15, stiffness: 135 },
  });
  const aSpring = spring({
    frame: Math.max(0, frame - beats.beat2Start),
    fps,
    config: { damping: 14, stiffness: 140 },
  });
  const vSpring = spring({
    frame: Math.max(0, frame - beats.beat3Start),
    fps,
    config: { damping: 13, stiffness: 160 },
  });

  const verdictTone = data.verdictTone || 'danger';
  const verdictPalette = resolveTonePalette(verdictTone, theme);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22, width: '100%' }}>
      {/* Interviewer Prompt Bubble */}
      <div
        style={{
          alignSelf: 'flex-start',
          maxWidth: '88%',
          padding: '24px 28px',
          borderRadius: '24px 24px 24px 6px',
          backgroundColor: theme.cardBg || '#11161F',
          border: `1.5px solid ${orange}88`,
          boxShadow: '0 18px 40px rgba(0,0,0,0.5)',
          opacity: qSpring,
          transform: `translateX(${interpolate(qSpring, [0, 1], [-28, 0])}px)`,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            marginBottom: 10,
            fontFamily: FONT_MONO,
            fontSize: 18,
            fontWeight: 800,
            color: orange,
            letterSpacing: '0.08em',
          }}
        >
          <span style={{ width: 9, height: 9, borderRadius: 999, backgroundColor: orange }} />
          <span>{data.interviewerName || 'INTERVIEWER'}</span>
        </div>
        <div style={{ fontFamily: FONT_SANS, fontSize: 33, fontWeight: 800, color: theme.textPrimary, lineHeight: 1.25 }}>
          {data.interviewerText || 'How does the system survive 10,000 requests per second?'}
        </div>
      </div>

      {/* Candidate Answer Bubble */}
      {data.candidateText && (
        <div
          style={{
            alignSelf: 'flex-end',
            maxWidth: '88%',
            padding: '24px 28px',
            borderRadius: '24px 24px 6px 24px',
            backgroundColor: Boolean(theme.isLight) ? '#F1F5F9' : 'rgba(255,255,255,0.05)',
            border: `1.5px solid ${theme.cardBorder || 'rgba(255,255,255,0.16)'}`,
            boxShadow: '0 16px 36px rgba(0,0,0,0.45)',
            opacity: aSpring,
            transform: `translateX(${interpolate(aSpring, [0, 1], [28, 0])}px)`,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: 10,
              marginBottom: 10,
              fontFamily: FONT_MONO,
              fontSize: 18,
              fontWeight: 800,
              color: theme.textMuted || '#94A3B8',
              letterSpacing: '0.08em',
            }}
          >
            <span>{data.candidateName || 'CANDIDATE'}</span>
          </div>
          <div style={{ fontFamily: FONT_SANS, fontSize: 31, fontWeight: 700, color: theme.textPrimary, lineHeight: 1.26, textAlign: 'right' }}>
            {data.candidateText}
          </div>
        </div>
      )}

      {/* Verdict / Pushback Banner on Beat 3 */}
      {data.verdictBadge && (
        <div
          style={{
            padding: '20px 26px',
            borderRadius: 18,
            backgroundColor: verdictPalette.bg,
            border: `2px solid ${verdictPalette.border}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            opacity: vSpring,
            transform: `scale(${0.92 + vSpring * 0.08})`,
          }}
        >
          <span style={{ fontFamily: FONT_MONO, fontSize: 22, fontWeight: 900, color: verdictPalette.color }}>
            {data.verdictBadge}
          </span>
          <span
            style={{
              width: 34,
              height: 34,
              borderRadius: 999,
              backgroundColor: verdictPalette.color,
              color: '#090C10',
              fontWeight: 900,
              fontSize: 20,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {verdictTone === 'ok' ? '✓' : '!'}
          </span>
        </div>
      )}
    </div>
  );
};

/**
 * Simulator 8: Kinetic Numbered Interview Takeaway Checklist + Save/Comment CTA (`kinetic_recap`)
 */
export const KineticRecapSimulator = ({ data, frame, sceneFrames, theme, sceneText = '' }) => {
  const { fps } = useVideoConfig();
  const beats = getSceneBeats(frame, sceneFrames);
  const orange = theme.accentPrimary || '#F97316';
  const emerald = theme.accentSecondary || '#10B981';

  const steps = Array.isArray(data.steps) && data.steps.length > 0
    ? data.steps.slice(0, 4)
    : [{ title: 'Concrete Takeaways', subtitle: 'Summary of key steps', badge: 'KEY' }];

  const ctaPop = spring({
    frame: Math.max(0, frame - beats.beat3Start),
    fps,
    config: { damping: 14, stiffness: 155 },
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, width: '100%' }}>
      {steps.map((step, idx) => {
        const delay = Math.round((idx / Math.max(1, steps.length)) * Math.max(18, beats.beat3Start - 10));
        const enter = spring({
          frame: Math.max(0, frame - delay),
          fps,
          config: { damping: 14, stiffness: 150 },
        });

        return (
          <div
            key={idx}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 20,
              padding: '22px 26px',
              borderRadius: 20,
              backgroundColor: theme.cardBg || '#11161F',
              border: `1.5px solid ${emerald}66`,
              boxShadow: '0 14px 34px rgba(0,0,0,0.45)',
              opacity: enter,
              transform: `translateY(${interpolate(enter, [0, 1], [18, 0])}px)`,
            }}
          >
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: 999,
                backgroundColor: `${emerald}20`,
                border: `2px solid ${emerald}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: FONT_MONO,
                fontSize: 24,
                fontWeight: 900,
                color: emerald,
                flexShrink: 0,
              }}
            >
              {String(step.number || idx + 1).padStart(2, '0')}
            </div>

            <SystemAssetBadge
              iconKey={step.iconKey}
              label={`${step.title || ''} ${step.subtitle || ''}`}
              sceneText={sceneText}
              isCompleted
              isLight={Boolean(theme.isLight)}
              size={48}
            />

            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontFamily: FONT_SANS, fontSize: 31, fontWeight: 800, color: theme.textPrimary, lineHeight: 1.2 }}>
                {String(step.title || '').replace(/^\d+[\.)]\s*/, '')}
              </div>
              {step.subtitle && (
                <div style={{ fontFamily: FONT_SANS, fontSize: 23, color: theme.textMuted, marginTop: 4 }}>
                  {step.subtitle}
                </div>
              )}
            </div>

            {step.badge && (
              <span
                style={{
                  padding: '6px 14px',
                  borderRadius: 10,
                  backgroundColor: 'rgba(16, 185, 129, 0.14)',
                  border: `1px solid ${emerald}55`,
                  fontFamily: FONT_MONO,
                  fontSize: 18,
                  fontWeight: 800,
                  color: emerald,
                }}
              >
                {step.badge}
              </span>
            )}
          </div>
        );
      })}

      {/* Bottom Save / Comment CTA Prompt Card on Beat 3 */}
      {(data.ctaLabel || data.questionText) && (
        <div
          style={{
            marginTop: 6,
            padding: '22px 26px',
            borderRadius: 20,
            backgroundColor: `${orange}18`,
            border: `2px solid ${orange}`,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            opacity: ctaPop,
            transform: `scale(${0.94 + ctaPop * 0.06})`,
          }}
        >
          {data.ctaLabel && (
            <span
              style={{
                alignSelf: 'flex-start',
                padding: '5px 14px',
                borderRadius: 999,
                backgroundColor: orange,
                fontFamily: FONT_MONO,
                fontSize: 18,
                fontWeight: 900,
                color: '#090C10',
                letterSpacing: '0.08em',
              }}
            >
              {data.ctaLabel}
            </span>
          )}
          {data.questionText && (
            <div style={{ fontFamily: FONT_SANS, fontSize: 28, fontWeight: 800, color: theme.textPrimary, lineHeight: 1.28 }}>
              {data.questionText}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
