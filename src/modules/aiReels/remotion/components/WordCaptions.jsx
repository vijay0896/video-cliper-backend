import React, { useMemo } from 'react';
import { spring, useVideoConfig } from 'remotion';

/**
 * Strips stray wrapping single/double quotes (including immediately before trailing punctuation
 * such as `'traffic` or `karna'.` or `Bucket'`) while preserving apostrophes inside words.
 * @param {string} raw
 * @returns {string}
 */
const sanitizeCaptionWord = (raw) =>
  String(raw || '')
    .trim()
    .replace(/^['"“”‘’`]+/, '')
    .replace(/['"“”‘’`]+([.,!?;:]*)$/, '$1')
    .trim();

/**
 * Splits accidentally joined punctuation tokens (e.g. `traced.systemko` -> `traced.system`, `ko`)
 * into cleanly spaced tokens while distributing start/end seconds proportionally.
 */
const expandPunctuationJoinedTokens = (wordTimings = []) => {
  if (!Array.isArray(wordTimings) || wordTimings.length === 0) return [];
  const expanded = [];

  for (const item of wordTimings) {
    const cleaned = sanitizeCaptionWord(item?.word)
      .replace(/(@?traced\.system)([A-Za-z0-9]+)/gi, '$1 $2')
      .replace(/([!?])([A-Za-z0-9\u0900-\u097F]+)/g, '$1 $2')
      .replace(/(,(?=\D))([A-Za-z0-9\u0900-\u097F]+)/g, '$1 $2');
    const subWords = cleaned.split(/\s+/).filter(Boolean);
    if (subWords.length === 0) continue;

    if (subWords.length === 1) {
      expanded.push({ ...item, word: subWords[0] });
      continue;
    }

    const startSec = Number(item?.startSec) || 0;
    const endSec = Math.max(startSec + 0.12, Number(item?.endSec) || startSec + 0.3);
    const span = (endSec - startSec) / subWords.length;
    subWords.forEach((sub, idx) => {
      expanded.push({
        word: sub,
        startSec: Number((startSec + idx * span).toFixed(3)),
        endSec: Number((startSec + (idx + 1) * span).toFixed(3)),
      });
    });
  }

  return expanded;
};

/**
 * Groups word timings into balanced 3-4 word / <=32 char chunks so subtitles render cleanly
 * across at most 2 tight centered lines without 1-word orphans.
 */
const groupWordPhrases = (wordTimings = []) => {
  const cleaned = expandPunctuationJoinedTokens(wordTimings);
  if (cleaned.length === 0) return [];

  const phrases = [];
  let bucket = [];
  let charCount = 0;

  for (const item of cleaned) {
    const wordLen = item.word.length;
    const wouldOverflow = bucket.length >= 4 || (bucket.length >= 2 && charCount + wordLen + 1 > 32);
    if (wouldOverflow) {
      phrases.push(bucket);
      bucket = [];
      charCount = 0;
    }
    bucket.push(item);
    charCount += wordLen + 1;
  }

  if (bucket.length > 0) {
    phrases.push(bucket);
  }

  if (phrases.length >= 2 && phrases[phrases.length - 1].length === 1) {
    const tail = phrases.pop();
    phrases[phrases.length - 1] = [...phrases[phrases.length - 1], ...tail];
  }

  return phrases.map((words) => ({
    words,
    startSec: words[0].startSec,
    endSec: words[words.length - 1].endSec,
  }));
};

export const WordCaptions = ({
  wordTimings = [],
  localFrame,
  theme,
  position = 'bottom',
  bottomOffset = 305,
  fontFamily = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  fontSize = null,
  fontWeight = 900,
  letterSpacing = null,
  maxWidth = 940,
  backdropBg = null,
}) => {
  const { fps } = useVideoConfig();
  const currentSec = localFrame / fps;
  const isLight = Boolean(theme.isLight);

  const phrases = useMemo(() => groupWordPhrases(wordTimings), [wordTimings]);
  if (phrases.length === 0) return null;

  let activePhrase = phrases.find(
    (p) => currentSec >= p.startSec - 0.04 && currentSec <= p.endSec + 0.08
  );

  if (!activePhrase && currentSec < phrases[0].startSec) {
    activePhrase = phrases[0];
  } else if (!activePhrase) {
    activePhrase = phrases[phrases.length - 1];
  }

  const phraseStartFrame = Math.round(activePhrase.startSec * fps);
  const pop = spring({
    frame: Math.max(0, localFrame - phraseStartFrame),
    fps,
    config: { damping: 16, stiffness: 200 },
  });

  const baseText = isLight ? '#0F172A' : (theme.captionText || theme.textPrimary || '#F8FAFC');
  const activeColor = isLight ? '#EA580C' : (theme.captionHighlight || '#F97316');
  const glowColor = activeColor === '#F97316' ? '#FBBF24' : activeColor;

  const isTop = position === 'top';

  return (
    <div
      style={{
        position: 'absolute',
        ...(isTop ? { top: 175 } : { bottom: bottomOffset }),
        left: 64,
        right: 64,
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none',
        zIndex: 45,
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          alignItems: 'center',
          columnGap: 22,
          rowGap: 6,
          maxWidth,
          textAlign: 'center',
          opacity: 0.9 + pop * 0.1,
          transform: `translateY(${(1 - pop) * 6}px)`,
          ...(backdropBg
            ? {
                backgroundColor: backdropBg,
                padding: '10px 22px',
                borderRadius: 14,
                border: '1px solid rgba(255, 255, 255, 0.06)',
              }
            : {}),
        }}
      >
        {activePhrase.words.map((w, idx) => {
          const isSpoken =
            currentSec >= w.startSec - 0.02 && currentSec <= w.endSec + 0.06;
          const wordAgeFrames = Math.max(0, localFrame - Math.round(w.startSec * fps));
          const wordSpring = isSpoken
            ? spring({
                frame: wordAgeFrames,
                fps,
                config: { damping: 12, stiffness: 230 },
              })
            : 0;
          const hasPunct = /[.,!?;:/@_-]/.test(w.word);
          const isLastWord = idx === activePhrase.words.length - 1;

          return (
            <span
              key={`${w.word}-${idx}`}
              style={{
                fontFamily,
                fontWeight,
                fontSize: fontSize || (isTop ? 40 : 46),
                lineHeight: 1.16,
                letterSpacing: letterSpacing || (hasPunct ? '0.015em' : '-0.01em'),
                color: isSpoken ? activeColor : baseText,
                textShadow: isLight
                  ? '0 2px 10px rgba(255, 255, 255, 0.92)'
                  : isSpoken
                    ? `0 0 22px ${glowColor}55, 0 4px 14px rgba(0, 0, 0, 0.95), 0 1px 3px rgba(0, 0, 0, 0.98)`
                    : '0 4px 16px rgba(0, 0, 0, 0.92), 0 1px 4px rgba(0, 0, 0, 0.98)',
                marginRight: hasPunct && !isLastWord ? 14 : 0,
                paddingInline: isSpoken ? 4 : 0,
                transform: isSpoken ? `scale(${1 + wordSpring * 0.04})` : 'scale(1)',
                transformOrigin: 'center center',
                display: 'inline-block',
              }}
            >
              {w.word}
            </span>
          );
        })}
      </div>
    </div>
  );
};
