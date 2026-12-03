import React, { useMemo } from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { WordCaptions } from './components/WordCaptions.jsx';
import { getSceneDurationFrames } from './stagger.js';

const FONT_DISPLAY = "'Space Grotesk', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
const FONT_MONO = "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";

const CODE_KEYWORDS = new Set([
  'console',
  'log',
  'warn',
  'error',
  'print',
  'len',
  'range',
  'const',
  'let',
  'var',
  'function',
  'return',
  'async',
  'await',
  'if',
  'else',
  'for',
  'while',
  'def',
  'class',
  'import',
  'from',
  'new',
  'Promise',
  'setTimeout',
  'setInterval',
  'Array',
  'Object',
  'JSON',
  'Math',
  'true',
  'false',
  'null',
  'undefined',
  'None',
  'True',
  'False',
]);

/**
 * Tokenizes a single line of code into VS Code-style colored spans.
 * @param {string} line
 * @returns {Array<{ text: string, color: string }>}
 */
const tokenizeCodeLine = (line) => {
  const tokens = [];
  const regex = /('(?:\\.|[^'])*'|"(?:\\.|[^"])*"|`(?:\\.|[^`])*`|\b\d+(?:\.\d+)?\b|[()[\]{}]|[A-Za-z_$][A-Za-z0-9_$]*|\s+|.)/g;
  let match;
  while ((match = regex.exec(String(line || ''))) !== null) {
    const val = match[0];
    let color = '#CBD5E1';
    if (/^['"`]/.test(val)) {
      color = '#4ADE80';
    } else if (/^\d/.test(val)) {
      color = '#22D3EE';
    } else if (/^[()[\]{}]$/.test(val)) {
      color = '#FACC15';
    } else if (CODE_KEYWORDS.has(val)) {
      color = '#38BDF8';
    } else if (/^[A-Za-z_$]/.test(val)) {
      const nextChar = line[match.index + val.length];
      color = nextChar === '(' ? '#38BDF8' : '#CBD5E1';
    }
    tokens.push({ text: val, color });
  }
  return tokens;
};

/**
 * Normalizes the option key (`A`, `B`, `C`, `D`) from a string like `"B. 1, 3, 2"` or `"B"`.
 * @param {string} val
 * @returns {string}
 */
const extractOptionLetter = (val) => {
  const m = String(val || '').trim().toUpperCase().match(/^([A-D])\b/);
  return m ? m[1] : '';
};

/**
 * Minimalist dark-mode 9:16 Coding Quiz / Output Challenge Reel (`code_challenge`).
 */
export const CodeChallengeReel = ({
  codeChallenge = {},
  scenes = [],
  captions = true,
  bgmUrl = null,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const timeline = useMemo(() => {
    let cursor = 0;
    return (scenes || []).map((scene, idx) => {
      const durationFrames = getSceneDurationFrames(scene, idx, scenes.length, fps);
      const item = { scene, startFrame: cursor, durationFrames };
      cursor += durationFrames;
      return item;
    });
  }, [scenes, fps]);

  const totalFrames = useMemo(
    () => Math.max(fps * 8, timeline.reduce((sum, item) => sum + item.durationFrames, 0)),
    [timeline, fps]
  );

  // Resolve active scene for synced bottom captions
  const activeItem =
    timeline.find((it) => frame >= it.startFrame && frame < it.startFrame + it.durationFrames) ||
    timeline[timeline.length - 1];
  const activeLocalFrame = activeItem ? Math.max(0, frame - activeItem.startFrame) : frame;

  const hookText = codeChallenge.hookText || '95% of you will fail here';
  const codeLines = Array.isArray(codeChallenge.codeLines) && codeChallenge.codeLines.length > 0
    ? codeChallenge.codeLines.slice(0, 8)
    : ["console.log(1 + '2' + 3);", "console.log(1 + 2 + '3');"];
  const options = Array.isArray(codeChallenge.options) && codeChallenge.options.length > 0
    ? codeChallenge.options.slice(0, 4)
    : ['A. 123 and 33', 'B. 6 and 6', 'C. 123 and 123', 'D. Error'];
  const correctLetter = extractOptionLetter(codeChallenge.correctOption);
  const revealAnswer = codeChallenge.revealAnswer === true;
  const ctaText = String(codeChallenge.ctaText || 'COMMENT A, B, C OR D').trim();

  // Auto-fit monospace size cleanly inside 860px editor card
  const maxLineLen = Math.max(12, ...codeLines.map((l) => String(l || '').length));
  const codeFontSize =
    codeLines.length >= 6 || maxLineLen > 28
      ? 34
      : codeLines.length >= 4 || maxLineLen > 22
        ? 40
        : 48;

  // Beat 1 (0.0s - 1.5s): Hook pop
  const hookSpring = spring({
    frame,
    fps,
    config: { damping: 12, stiffness: 180 },
  });

  // Beat 2 (~0.4s+): Code card entrance & line-by-line reveal within first 3 seconds
  const cardSpring = spring({
    frame: Math.max(0, frame - Math.round(fps * 0.3)),
    fps,
    config: { damping: 15, stiffness: 150 },
  });
  const codeStartFrame = Math.round(fps * 0.5);
  const lineStagger = Math.max(5, Math.floor((fps * 2.3) / Math.max(1, codeLines.length)));

  // Beat 3: Options staggered 0.25s apart
  const optionsStartFrame = Math.min(
    Math.round(totalFrames * 0.42),
    codeStartFrame + codeLines.length * lineStagger + Math.round(fps * 0.35)
  );
  const optionStagger = Math.max(6, Math.round(fps * 0.25));

  // Beat 4: 5s countdown bar at the end + optional final 1.5s answer highlight
  const countdownDurationFrames = Math.min(Math.round(fps * 5), Math.round(totalFrames * 0.4));
  const countdownStartFrame = Math.max(
    optionsStartFrame + options.length * optionStagger,
    totalFrames - countdownDurationFrames
  );
  const countdownProgress = interpolate(
    frame,
    [countdownStartFrame, totalFrames],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );
  const secondsLeft = Math.max(
    0,
    Math.ceil(countdownProgress * (countdownDurationFrames / fps))
  );
  const countdownVisible = frame >= countdownStartFrame - Math.round(fps * 0.2);

  const revealStartFrame = totalFrames - Math.round(fps * 1.5);
  const isRevealActive = revealAnswer && Boolean(correctLetter) && frame >= revealStartFrame;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#14161B',
        fontFamily: FONT_DISPLAY,
        overflow: 'hidden',
      }}
    >
      {bgmUrl ? <Audio src={bgmUrl} loop volume={0.06} onError={() => {}} /> : null}

      {timeline.map(({ scene, startFrame, durationFrames }, idx) => (
        <Sequence
          key={scene.index || idx}
          from={startFrame}
          durationInFrames={durationFrames}
        >
          {scene.audioUrl ? <Audio src={scene.audioUrl} /> : null}
        </Sequence>
      ))}

      {/* Top Centered Brand Logo inside crisp rounded pill (top: 130px) */}
      <div
        style={{
          position: 'absolute',
          top: 130,
          left: 0,
          right: 0,
          display: 'flex',
          justifyContent: 'center',
          zIndex: 25,
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            padding: '10px 24px',
            borderRadius: 16,
            backgroundColor: '#FFFFFF',
            border: '1px solid rgba(255, 255, 255, 0.16)',
            boxShadow: '0 10px 30px rgba(0, 0, 0, 0.45)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Img
            src={staticFile('assets/logo/logo.png')}
            style={{ height: 76, width: 'auto', objectFit: 'contain' }}
          />
        </div>
      </div>

      {/* Beat 1: Orange Challenge Hook (top: 280px, left: 110px) */}
      <div
        style={{
          position: 'absolute',
          top: 280,
          left: 110,
          width: 860,
          zIndex: 20,
          opacity: hookSpring,
          transform: `translateY(${interpolate(hookSpring, [0, 1], [18, 0])}px) scale(${0.94 + hookSpring * 0.06})`,
          transformOrigin: 'left center',
        }}
      >
        <div
          style={{
            fontFamily: FONT_DISPLAY,
            fontSize: 52,
            fontWeight: 700,
            lineHeight: 1.15,
            letterSpacing: '-0.02em',
            color: '#F97316',
          }}
        >
          {hookText}
        </div>
      </div>

      {/* Beat 2: Persistent Dark Code Box (top: 390px, width: 860px) */}
      <div
        style={{
          position: 'absolute',
          top: 390,
          left: 110,
          width: 860,
          backgroundColor: '#22252C',
          borderRadius: 20,
          padding: '40px 44px',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          boxShadow: '0 24px 54px rgba(0, 0, 0, 0.5)',
          boxSizing: 'border-box',
          zIndex: 18,
          opacity: cardSpring,
          transform: `translateY(${interpolate(cardSpring, [0, 1], [22, 0])}px)`,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {codeLines.map((line, idx) => {
            const lineEnter = spring({
              frame: Math.max(0, frame - (codeStartFrame + idx * lineStagger)),
              fps,
              config: { damping: 16, stiffness: 170 },
            });
            const tokens = tokenizeCodeLine(line);
            return (
              <div
                key={idx}
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: codeFontSize,
                  fontWeight: 600,
                  lineHeight: 1.55,
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  opacity: lineEnter,
                  transform: `translateX(${interpolate(lineEnter, [0, 1], [-12, 0])}px)`,
                }}
              >
                {tokens.map((tok, tIdx) => (
                  <span key={tIdx} style={{ color: tok.color }}>
                    {tok.text}
                  </span>
                ))}
              </div>
            );
          })}
        </div>
      </div>

      {/* Beat 3: 4 Multiple-Choice Options (top: 860px, staggered 0.25s apart) */}
      <div
        style={{
          position: 'absolute',
          top: 860,
          left: 110,
          width: 860,
          display: 'flex',
          flexDirection: 'column',
          gap: 4,
          zIndex: 18,
        }}
      >
        {options.map((opt, idx) => {
          const optEnter = spring({
            frame: Math.max(0, frame - (optionsStartFrame + idx * optionStagger)),
            fps,
            config: { damping: 14, stiffness: 165 },
          });
          const letter = extractOptionLetter(opt) || String.fromCharCode(65 + idx);
          const isCorrect = isRevealActive && letter === correctLetter;

          return (
            <div
              key={idx}
              style={{
                fontFamily: FONT_MONO,
                fontSize: 44,
                fontWeight: isCorrect ? 800 : 600,
                lineHeight: 1.75,
                color: isCorrect ? '#10B981' : '#F8FAFC',
                padding: isCorrect ? '2px 18px' : '2px 0',
                borderRadius: 14,
                backgroundColor: isCorrect ? 'rgba(16, 185, 129, 0.14)' : 'transparent',
                border: isCorrect ? '1.5px solid rgba(16, 185, 129, 0.55)' : '1.5px solid transparent',
                opacity: optEnter,
                transform: `translateY(${interpolate(optEnter, [0, 1], [14, 0])}px)`,
              }}
            >
              {opt}
            </div>
          );
        })}
      </div>

      {/* Beat 4: Suspense Countdown & Comment Bait (bottom: 290px) */}
      {countdownVisible && (
        <div
          style={{
            position: 'absolute',
            bottom: 290,
            left: 110,
            width: 860,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            zIndex: 30,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontFamily: FONT_MONO,
              fontSize: 20,
              fontWeight: 800,
              letterSpacing: '0.08em',
              color: '#F97316',
            }}
          >
            <span>{ctaText}</span>
            <span>{secondsLeft}s</span>
          </div>
          <div
            style={{
              width: '100%',
              height: 8,
              borderRadius: 999,
              backgroundColor: 'rgba(255, 255, 255, 0.12)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${Math.max(0, Math.min(100, countdownProgress * 100))}%`,
                height: '100%',
                borderRadius: 999,
                backgroundColor: '#F97316',
                boxShadow: '0 0 14px rgba(249, 115, 22, 0.6)',
              }}
            />
          </div>
        </div>
      )}

      {/* Subtle Bottom Captions at bottom: 205px (clear of Instagram UI) */}
      {captions && activeItem && (
        <WordCaptions
          wordTimings={activeItem.scene.wordTimings}
          localFrame={activeLocalFrame}
          theme={{
            isLight: false,
            captionText: '#F8FAFC',
            captionHighlight: '#F97316',
          }}
          position="bottom"
          bottomOffset={205}
        />
      )}
    </AbsoluteFill>
  );
};
