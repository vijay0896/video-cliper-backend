import React, { useMemo } from 'react';
import {
  AbsoluteFill,
  Audio,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { WordCaptions } from './components/WordCaptions.jsx';
import { getSceneDurationFrames } from './stagger.js';

const FONT_DISPLAY = "'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, BlinkMacSystemFont, sans-serif";
const FONT_MONO = "'Fira Code', 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace";

const GOOGLE_FONTS_CSS = `@import url('https://fonts.googleapis.com/css2?family=Fira+Code:wght@500;600;700&family=Inter:wght@500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap');`;

const CODE_FUNCTIONS = new Set([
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
]);

const LANGUAGE_FILENAMES = {
  python: 'main.py',
  py: 'main.py',
  javascript: 'index.js',
  js: 'index.js',
  typescript: 'app.ts',
  ts: 'app.ts',
  java: 'Main.java',
  cpp: 'main.cpp',
  c: 'main.c',
  go: 'main.go',
  rust: 'main.rs',
  sql: 'query.sql',
};

const resolveEditorFilename = (language = 'python') => {
  const key = String(language || 'python').trim().toLowerCase();
  return LANGUAGE_FILENAMES[key] || 'main.py';
};

/**
 * Splits a hook headline into crisp off-white lead text + vibrant orange punch phrase.
 * @param {string} text
 * @returns {{ lead: string, punch: string }}
 */
const splitTwoToneHook = (text) => {
  const raw = String(text || '90% of Python devs fail this!').trim();
  const words = raw.split(/\s+/);
  if (words.length <= 2) {
    return { lead: '', punch: raw };
  }
  const splitIdx = Math.max(1, words.length - 2);
  return {
    lead: `${words.slice(0, splitIdx).join(' ')} `,
    punch: words.slice(splitIdx).join(' '),
  };
};

/**
 * Tokenizes a single line of code into refined studio IDE syntax colors:
 * Variables #F1F5F9, Operators #38BDF8, Numbers #FBBF24, Strings #4ADE80, Brackets #94A3B8, Functions #C084FC.
 * @param {string} line
 * @returns {Array<{ text: string, color: string }>}
 */
const tokenizeCodeLine = (line) => {
  const tokens = [];
  const regex = /('(?:\\.|[^'])*'|"(?:\\.|[^"])*"|`(?:\\.|[^`])*`|\b\d+(?:\.\d+)?\b|[()[\]{}]|==|!=|<=|>=|=>|[=+\-*/%<>:]|[A-Za-z_$][A-Za-z0-9_$]*|\s+|.)/g;
  let match;
  while ((match = regex.exec(String(line || ''))) !== null) {
    const val = match[0];
    let color = '#F1F5F9';
    if (/^['"`]/.test(val)) {
      color = '#4ADE80';
    } else if (/^\d/.test(val)) {
      color = '#FBBF24';
    } else if (/^[()[\]{}]$/.test(val)) {
      color = '#94A3B8';
    } else if (/^(==|!=|<=|>=|=>|[=+\-*/%<>:])$/.test(val)) {
      color = '#38BDF8';
    } else if (CODE_FUNCTIONS.has(val)) {
      color = '#C084FC';
    } else if (/^[A-Za-z_$]/.test(val)) {
      const nextChar = line[match.index + val.length];
      color = nextChar === '(' ? '#C084FC' : '#F1F5F9';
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
 * Flattens global word timings across `scenes` (or uses pre-flattened `wordTimings` prop).
 * @param {Array<object>} timeline
 * @param {Array<object>} propWordTimings
 * @param {number} fps
 * @returns {Array<{ word: string, clean: string, startSec: number, endSec: number }>}
 */
const resolveGlobalWordTimings = (timeline, propWordTimings, fps) => {
  const flattened = [];
  for (const item of timeline) {
    const offsetSec = item.startFrame / fps;
    const timings = Array.isArray(item?.scene?.wordTimings) ? item.scene.wordTimings : [];
    for (const w of timings) {
      const startSec = offsetSec + (Number(w?.startSec) || 0);
      const endSec = offsetSec + (Number(w?.endSec) || Number(w?.startSec) || 0);
      flattened.push({
        word: String(w?.word || ''),
        clean: String(w?.word || '').replace(/[^A-Za-z0-9]/g, '').toLowerCase(),
        startSec,
        endSec,
      });
    }
  }
  if (flattened.length > 0) return flattened;
  if (Array.isArray(propWordTimings) && propWordTimings.length > 0) {
    return propWordTimings.map((w) => ({
      word: String(w?.word || ''),
      clean: String(w?.word || '').replace(/[^A-Za-z0-9]/g, '').toLowerCase(),
      startSec: Number(w?.startSec) || 0,
      endSec: Number(w?.endSec) || Number(w?.startSec) || 0,
    }));
  }
  return flattened;
};

/**
 * Extracts spoken anchor tokens (identifiers, function names, numbers, and operator words)
 * for a given line of code so line highlights lock onto spoken narration.
 * @param {string} line
 * @returns {Set<string>}
 */
const extractLineAnchorTokens = (line) => {
  const tokens = new Set();
  const raw = String(line || '');
  const idMatches = raw.match(/[A-Za-z_][A-Za-z0-9_]*|\d+/g) || [];
  idMatches.forEach((t) => tokens.add(t.toLowerCase()));
  if (/\+=|\+/.test(raw)) {
    tokens.add('plus');
    tokens.add('add');
    tokens.add('jod');
  }
  if (/\*=|\*/.test(raw)) {
    tokens.add('multiply');
    tokens.add('into');
    tokens.add('times');
  }
  if (/\.append\b/.test(raw)) tokens.add('append');
  if (/\{\}/.test(raw)) {
    tokens.add('dict');
    tokens.add('dictionary');
    tokens.add('empty');
  }
  return tokens;
};

/**
 * Computes exact spoken-audio timing markers from `wordTimings`:
 * - `codeStartSec`: word right after intro/transition ("dekho" / "carefully" / sentence end, ~6.7s)
 * - `codeEndSec`: question transition word ("output" / "what" / "kya", ~14.5s)
 * - `lineStartSecs`: monotonic per-line start timestamps anchored to spoken code tokens
 * - `optionCalloutSecs`: equal 0.42s sequential pulse windows for A -> B -> C -> D
 * - `countdownStartSec`: immediately after D's 0.42s pulse finishes
 */
const resolveChallengeTimingMarkers = (wordTimings, timeline, totalSec, fps, codeLines = [], optionCount = 4) => {
  const safeTotal = Math.max(8, totalSec);

  // 1. Detect codeStartSec strictly AFTER intro/transition phrase ends (ignore "code" in hook!)
  let codeStartSec = null;
  const transitionIdx = wordTimings.findIndex(
    (w, idx) =>
      idx < wordTimings.length - 1 &&
      w.startSec >= 2.5 &&
      w.startSec <= safeTotal * 0.52 &&
      /^(dekho|carefully|look|watch|samjho|dhyan)$/.test(w.clean)
  );
  if (transitionIdx !== -1) {
    // Advance past "dekho" / "dhyan se dekho" to the first actual code word
    let nextIdx = transitionIdx + 1;
    if (wordTimings[transitionIdx].clean === 'dhyan') {
      const dekhoAfter = wordTimings.findIndex(
        (w, i) => i > transitionIdx && i <= transitionIdx + 3 && w.clean === 'dekho'
      );
      if (dekhoAfter !== -1 && dekhoAfter + 1 < wordTimings.length) {
        nextIdx = dekhoAfter + 1;
      }
    }
    codeStartSec = wordTimings[nextIdx].startSec;
  } else {
    const sentenceEndIdx = wordTimings.findIndex(
      (w, idx) =>
        idx < wordTimings.length - 1 &&
        w.startSec >= 2.8 &&
        w.startSec <= safeTotal * 0.48 &&
        /[.!?:]$/.test(w.word.trim())
    );
    if (sentenceEndIdx !== -1) {
      codeStartSec = wordTimings[sentenceEndIdx + 1].startSec;
    } else if (timeline.length >= 2) {
      const s2Start = timeline[1].startFrame / fps;
      if (s2Start >= 4.0 && s2Start <= safeTotal * 0.5) {
        codeStartSec = s2Start;
      }
    }
  }
  if (codeStartSec === null) {
    codeStartSec = Math.min(6.7, safeTotal * 0.32);
  }

  // 2. Detect codeEndSec (question transition: "output" / "what" / "kya" / "batao" / "options")
  let codeEndSec = null;
  const qWord = wordTimings.find(
    (w) =>
      w.startSec >= codeStartSec + 2.5 &&
      w.startSec <= safeTotal - 3.0 &&
      /^(output|what|kya|batao|answer|options|option|guess)$/.test(w.clean)
  );
  if (qWord) {
    codeEndSec = qWord.startSec;
  } else if (timeline.length >= 3) {
    const lastSceneStart = timeline[timeline.length - 1].startFrame / fps;
    if (lastSceneStart > codeStartSec + 2.5 && lastSceneStart < safeTotal - 2.5) {
      codeEndSec = lastSceneStart;
    }
  }
  if (codeEndSec === null) {
    codeEndSec = Math.max(codeStartSec + 3.5, safeTotal - 6.5);
  }

  // 3. Anchor each code line (1..N) monotonically to its spoken tokens inside [codeStartSec, codeEndSec]
  const lineCount = Math.max(1, codeLines.length);
  const codeWindow = Math.max(1.5, codeEndSec - codeStartSec);
  const minLineStep = Math.max(0.65, codeWindow / (lineCount * 1.9));
  const lineStartSecs = [codeStartSec];
  let searchFromSec = codeStartSec + minLineStep;

  for (let i = 1; i < lineCount; i += 1) {
    const anchorTokens = extractLineAnchorTokens(codeLines[i]);
    const maxAllowedSec = codeEndSec - (lineCount - i) * 0.55;
    const matched = wordTimings.find(
      (w) =>
        w.startSec >= searchFromSec &&
        w.startSec <= maxAllowedSec &&
        anchorTokens.has(w.clean)
    );
    const evenSec = codeStartSec + (i / lineCount) * codeWindow;
    const chosenSec = matched
      ? Math.max(searchFromSec, Math.min(maxAllowedSec, matched.startSec))
      : Math.max(searchFromSec, Math.min(maxAllowedSec, evenSec));
    lineStartSecs.push(chosenSec);
    searchFromSec = chosenSec + minLineStep;
  }

  // 4. Bind A -> B -> C -> D option highlights directly to spoken word timestamps
  let calloutStartIdx = -1;
  for (let i = wordTimings.length - 1; i >= 0; i -= 1) {
    const w = wordTimings[i];
    if (w.startSec < codeEndSec) break;
    if (w.clean === 'a') {
      const nextWindow = wordTimings
        .slice(i + 1, i + 6)
        .map((t) => t.clean);
      if (nextWindow.includes('b') || nextWindow.includes('c') || nextWindow.includes('d')) {
        calloutStartIdx = i;
        break;
      }
    }
  }
  const fallbackPulseSec = 0.42;
  const fallbackStartSec = Math.min(safeTotal - optionCount * fallbackPulseSec - 2.6, codeEndSec + 1.2);
  const optionLetters = ['a', 'b', 'c', 'd'];
  const optionWindows = [];
  let cursorIdx = calloutStartIdx !== -1 ? calloutStartIdx : 0;
  let cursorSec = calloutStartIdx !== -1 ? wordTimings[calloutStartIdx].startSec : fallbackStartSec;

  for (let idx = 0; idx < optionCount; idx += 1) {
    const letter = optionLetters[idx] || String.fromCharCode(97 + idx);
    let matchedIdx = -1;
    if (calloutStartIdx !== -1) {
      matchedIdx = wordTimings.findIndex(
        (w, i) =>
          i >= cursorIdx &&
          w.startSec >= cursorSec - 0.05 &&
          w.startSec <= cursorSec + 1.8 &&
          w.clean === letter
      );
    }
    if (matchedIdx !== -1) {
      const w = wordTimings[matchedIdx];
      const startSec = w.startSec;
      const endSec = Math.max(w.endSec + 0.12, startSec + 0.36);
      optionWindows.push({ startSec, endSec });
      cursorIdx = matchedIdx + 1;
      cursorSec = endSec;
    } else {
      const startSec = cursorSec;
      const endSec = startSec + fallbackPulseSec;
      optionWindows.push({ startSec, endSec });
      cursorSec = endSec;
    }
  }

  // Clamp option windows so adjacent cards never overlap
  for (let idx = 0; idx < optionWindows.length - 1; idx += 1) {
    if (optionWindows[idx].endSec > optionWindows[idx + 1].startSec) {
      optionWindows[idx].endSec = optionWindows[idx + 1].startSec;
    }
  }

  // 5. Strict 2.5s THINK FAST countdown timed to finish right as the final CTA sentence ends
  const COUNTDOWN_DURATION_SEC = 2.5;
  const calloutEndSec =
    optionWindows.length > 0 ? optionWindows[optionWindows.length - 1].endSec : fallbackStartSec;
  const lastSpokenEndSec =
    wordTimings.length > 0 ? wordTimings[wordTimings.length - 1].endSec : safeTotal - 0.4;
  const countdownEndSec = Math.min(
    safeTotal,
    Math.max(calloutEndSec + COUNTDOWN_DURATION_SEC, lastSpokenEndSec)
  );
  const countdownStartSec = Math.max(calloutEndSec + 0.04, countdownEndSec - COUNTDOWN_DURATION_SEC);

  return {
    codeStartSec,
    codeEndSec,
    lineStartSecs,
    optionWindows,
    countdownStartSec,
    countdownDurationSec: COUNTDOWN_DURATION_SEC,
  };
};

/**
 * Agency-grade dark studio 9:16 Coding Quiz / Output Challenge Reel (`code_challenge`).
 */
export const CodeChallengeReel = ({
  codeChallenge = {},
  scenes = [],
  wordTimings = [],
  captions = true,
  bgmUrl = null,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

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
    () =>
      durationInFrames ||
      Math.max(fps * 8, timeline.reduce((sum, item) => sum + item.durationFrames, 0)),
    [durationInFrames, timeline, fps]
  );

  const activeItem =
    timeline.find((it) => frame >= it.startFrame && frame < it.startFrame + it.durationFrames) ||
    timeline[timeline.length - 1];
  const activeLocalFrame = activeItem ? Math.max(0, frame - activeItem.startFrame) : frame;

  const hookText = codeChallenge.hookText || '90% of Python devs fail this!';
  const { lead: hookLead, punch: hookPunch } = splitTwoToneHook(hookText);
  const langLabel = String(codeChallenge.language || 'PYTHON').trim().toUpperCase();
  const editorFilename = resolveEditorFilename(codeChallenge.language);

  const codeLines = Array.isArray(codeChallenge.codeLines) && codeChallenge.codeLines.length > 0
    ? codeChallenge.codeLines.slice(0, 8)
    : ["a = '5'", 'b = 3', 'print(a * b)'];
  const options = Array.isArray(codeChallenge.options) && codeChallenge.options.length > 0
    ? codeChallenge.options.slice(0, 4)
    : ['A. 15', 'B. 555', 'C. 5555', 'D. Error'];

  const maxLineLen = Math.max(12, ...codeLines.map((l) => String(l || '').length));
  const codeFontSize =
    codeLines.length >= 7 || maxLineLen > 30
      ? 30
      : codeLines.length >= 5 || maxLineLen > 24
        ? 34
        : 38;
  const codeLineHeight = 1.72;
  const rowStepPx = Math.round(codeFontSize * codeLineHeight) + 14;

  // Beat 1: Hook pop
  const hookSpring = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 175 },
  });

  // Beat 2: Instant first-frame IDE container & Line 1 visibility (opacity: 1 at frame 0)
  const codeStartFrame = 0;
  const lineStagger = 4;

  // Word-timing-driven synchronization
  const totalSec = totalFrames / fps;
  const currentSec = frame / fps;
  const globalWordTimings = useMemo(
    () => resolveGlobalWordTimings(timeline, wordTimings, fps),
    [timeline, wordTimings, fps]
  );
  const {
    codeStartSec,
    codeEndSec,
    lineStartSecs,
    optionWindows,
    countdownStartSec,
    countdownDurationSec,
  } = useMemo(
    () => resolveChallengeTimingMarkers(globalWordTimings, timeline, totalSec, fps, codeLines, options.length),
    [globalWordTimings, timeline, totalSec, fps, codeLines, options.length]
  );

  // IDE Sliding Active-Line Highlight strictly between codeStartSec and codeEndSec
  const codeStartFrameSync = Math.round(codeStartSec * fps);
  const codeEndFrameSync = Math.round(codeEndSec * fps);
  let targetLineIdx = 0;
  if (currentSec >= codeEndSec) {
    targetLineIdx = Math.max(0, codeLines.length - 1);
  } else if (currentSec >= codeStartSec) {
    for (let i = lineStartSecs.length - 1; i >= 0; i -= 1) {
      if (currentSec >= lineStartSecs[i]) {
        targetLineIdx = i;
        break;
      }
    }
  }

  const smoothLineIndex = spring({
    frame: Math.max(0, frame - codeStartFrameSync),
    fps,
    from: 0,
    to: targetLineIdx,
    config: { damping: 18, stiffness: 145 },
  });
  const spotlightOpacity =
    frame < codeStartFrameSync
      ? 0
      : frame < codeEndFrameSync
        ? interpolate(frame, [codeStartFrameSync, codeStartFrameSync + 5], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          })
        : interpolate(frame, [codeEndFrameSync, codeEndFrameSync + 8], [1, 0], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });

  // Option Cards stagger into view right at codeEndSec ("Output kya aayega")
  const optionStagger = Math.max(3, Math.round(fps * 0.12));
  const revealDoneFrame = codeStartFrame + codeLines.length * lineStagger;
  const optionsStartFrame = Math.max(codeEndFrameSync - Math.round(fps * 0.12), revealDoneFrame);

  // Spoken-word-bound option highlight (A -> B -> C -> D)
  const activeScanIdx = optionWindows.findIndex(
    (win) => currentSec >= win.startSec && currentSec < win.endSec
  );

  // Strict 2.5s countdown (3s -> 2s -> 1s -> 0s) finishing when final CTA ends
  const countdownStartFrame = Math.round(countdownStartSec * fps);
  const countdownEndFrame = countdownStartFrame + Math.round(countdownDurationSec * fps);
  const countdownProgress = interpolate(
    frame,
    [countdownStartFrame, countdownEndFrame],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );
  const elapsedCountdownSec = Math.max(0, (frame - countdownStartFrame) / fps);
  const secondsLeft =
    frame >= countdownEndFrame ? 0 : Math.max(1, 3 - Math.floor(elapsedCountdownSec));
  const countdownVisible = frame >= countdownStartFrame;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#0D0F14',
        fontFamily: FONT_DISPLAY,
        overflow: 'hidden',
      }}
    >
      <style>{GOOGLE_FONTS_CSS}</style>

      {/* Subtle 24px dot-grid texture */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.03) 1.5px, transparent 1.5px)',
          backgroundSize: '24px 24px',
          pointerEvents: 'none',
        }}
      />

      {/* Top-center ambient orange glow */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(circle at 50% 34%, rgba(249, 115, 22, 0.08) 0%, rgba(13, 15, 20, 0) 62%)',
          pointerEvents: 'none',
        }}
      />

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

      {/* Top Brand Handle inside subtle hairline pill (top: 118px) */}
      <div
        style={{
          position: 'absolute',
          top: 118,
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
            padding: '8px 20px',
            borderRadius: 999,
            backgroundColor: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid rgba(255, 255, 255, 0.07)',
            fontFamily: FONT_MONO,
            fontSize: 27,
            fontWeight: 500,
            letterSpacing: '0.03em',
          }}
        >
          <span style={{ color: '#94A3B8' }}>@traced</span>
          <span style={{ color: '#F97316' }}>.system</span>
        </div>
      </div>

      {/* Main Centered Studio Column (padding: 0 110px -> width: 860px) */}
      <div
        style={{
          position: 'absolute',
          top: 225,
          left: 110,
          width: 860,
          display: 'flex',
          flexDirection: 'column',
          zIndex: 18,
        }}
      >
        {/* Two-Tone Editorial Hook Hierarchy */}
        <div
          style={{
            marginBottom: 32,
            opacity: hookSpring,
            transform: `translateY(${interpolate(hookSpring, [0, 1], [16, 0])}px)`,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              marginBottom: 12,
              fontFamily: FONT_DISPLAY,
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: '0.12em',
              color: '#94A3B8',
              textTransform: 'uppercase',
            }}
          >
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: 999,
                backgroundColor: '#F97316',
              }}
            />
            <span>{langLabel} OUTPUT CHALLENGE</span>
          </div>

          <div
            style={{
              fontFamily: FONT_DISPLAY,
              fontSize: 48,
              fontWeight: 800,
              letterSpacing: '-0.03em',
              lineHeight: 1.18,
            }}
          >
            {hookLead ? <span style={{ color: '#F8FAFC' }}>{hookLead}</span> : null}
            <span style={{ color: '#F97316' }}>{hookPunch}</span>
          </div>
        </div>

        {/* Pro IDE Window (width: 860px, borderRadius: 22px, marginBottom: 34px) */}
        <div
          style={{
            width: 860,
            backgroundColor: '#161922',
            borderRadius: 22,
            border: '1px solid rgba(255, 255, 255, 0.09)',
            boxShadow: '0 24px 60px rgba(0, 0, 0, 0.55)',
            marginBottom: 34,
            overflow: 'hidden',
            opacity: 1,
            transform: 'translateY(0px)',
          }}
        >
          {/* IDE Title Bar (height: 52px, macOS dots + filename badge) */}
          <div
            style={{
              height: 52,
              padding: '0 26px',
              borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, opacity: 0.85 }}>
              <span style={{ width: 12, height: 12, borderRadius: 999, backgroundColor: '#FF5F56' }} />
              <span style={{ width: 12, height: 12, borderRadius: 999, backgroundColor: '#FFBD2E' }} />
              <span style={{ width: 12, height: 12, borderRadius: 999, backgroundColor: '#27C93F' }} />
            </div>
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: 20,
                fontWeight: 500,
                color: '#94A3B8',
                backgroundColor: 'rgba(255, 255, 255, 0.05)',
                padding: '4px 14px',
                borderRadius: 8,
              }}
            >
              {editorFilename}
            </span>
          </div>

          {/* Code Body with Smooth Sliding Active-Line Pill */}
          <div style={{ padding: '32px 36px', position: 'relative' }}>
            <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 6 }}>
              {/* Smooth Sliding Active-Line Highlight Bar */}
              {spotlightOpacity > 0.01 && (
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    top: Math.round(smoothLineIndex * rowStepPx),
                    height: rowStepPx - 6,
                    backgroundColor: 'rgba(249, 115, 22, 0.11)',
                    borderLeft: '3px solid #F97316',
                    borderRadius: 10,
                    opacity: spotlightOpacity,
                    pointerEvents: 'none',
                  }}
                />
              )}

              {codeLines.map((line, idx) => {
                const lineEnter =
                  idx === 0
                    ? 1
                    : spring({
                        frame: Math.max(0, frame - (codeStartFrame + idx * lineStagger)),
                        fps,
                        config: { damping: 16, stiffness: 170 },
                      });
                const tokens = tokenizeCodeLine(line);
                return (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      alignItems: 'baseline',
                      padding: '4px 16px',
                      minHeight: rowStepPx - 6,
                      boxSizing: 'border-box',
                      opacity: lineEnter,
                      transform: `translateX(${interpolate(lineEnter, [0, 1], [-10, 0])}px)`,
                      position: 'relative',
                      zIndex: 1,
                    }}
                  >
                    <span
                      style={{
                        width: 32,
                        marginRight: 28,
                        flexShrink: 0,
                        fontFamily: FONT_MONO,
                        fontSize: Math.max(22, codeFontSize - 10),
                        fontWeight: 500,
                        color: '#475569',
                        textAlign: 'right',
                        userSelect: 'none',
                      }}
                    >
                      {idx + 1}
                    </span>
                    <div
                      style={{
                        fontFamily: FONT_MONO,
                        fontSize: codeFontSize,
                        fontWeight: 500,
                        letterSpacing: '-0.02em',
                        lineHeight: codeLineHeight,
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word',
                        flex: 1,
                      }}
                    >
                      {tokens.map((tok, tIdx) => (
                        <span key={tIdx} style={{ color: tok.color }}>
                          {tok.text}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Balanced Option Cards (A / B / C / D) with Neutral Silver-White Scan */}
        <div
          style={{
            width: 860,
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
          }}
        >
          {options.map((opt, idx) => {
            const optEnter = spring({
              frame: Math.max(0, frame - (optionsStartFrame + idx * optionStagger)),
              fps,
              config: { damping: 15, stiffness: 170 },
            });
            const letter = extractOptionLetter(opt) || String.fromCharCode(65 + idx);
            const isScanning = idx === activeScanIdx;
            const prefixMatch = String(opt || '').match(/^([A-D]\.\s*)(.*)$/i);
            const body = prefixMatch ? prefixMatch[2] : String(opt || '');

            return (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 22,
                  padding: '18px 26px',
                  borderRadius: 16,
                  backgroundColor: '#161922',
                  border: isScanning
                    ? '1px solid rgba(248, 250, 252, 0.45)'
                    : '1px solid rgba(255, 255, 255, 0.08)',
                  opacity: optEnter,
                  transform: `translateY(${interpolate(optEnter, [0, 1], [12, 0])}px) scale(${isScanning ? 1.015 : 1})`,
                }}
              >
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 10,
                    backgroundColor: '#202430',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: FONT_DISPLAY,
                    fontSize: 23,
                    fontWeight: 700,
                    color: isScanning ? '#F8FAFC' : '#94A3B8',
                    flexShrink: 0,
                  }}
                >
                  {letter}
                </div>
                <span
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 36,
                    fontWeight: 500,
                    color: '#F8FAFC',
                  }}
                >
                  {body}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Post-Question Thinking Countdown (3s -> 0s across final 3.5s) */}
      {countdownVisible && (
        <div
          style={{
            position: 'absolute',
            bottom: 290,
            left: 110,
            width: 860,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            zIndex: 30,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontFamily: FONT_MONO,
              fontSize: 21,
              fontWeight: 700,
              letterSpacing: '0.06em',
              color: '#F97316',
            }}
          >
            <span>THINK FAST · COMMENT YOUR ANSWER</span>
            <span>{secondsLeft}s</span>
          </div>
          <div
            style={{
              width: '100%',
              height: 5,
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
                boxShadow: '0 0 12px rgba(249, 115, 22, 0.6)',
              }}
            />
          </div>
        </div>
      )}

      {/* Bottom Safe-Zone Word-Sync Captions with Dark Backdrop Pill */}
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
          bottomOffset={195}
          fontFamily={FONT_DISPLAY}
          fontSize={34}
          fontWeight={600}
          letterSpacing="-0.015em"
          maxWidth={860}
          backdropBg="rgba(13, 15, 20, 0.78)"
        />
      )}
    </AbsoluteFill>
  );
};
