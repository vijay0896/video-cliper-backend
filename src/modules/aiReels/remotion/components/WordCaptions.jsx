import React, { useMemo } from 'react';
import { spring, useVideoConfig } from 'remotion';

/**
 * Groups word timings into balanced 3-4 word display chunks without 1-word orphans.
 */
const groupWordPhrases = (wordTimings = []) => {
  if (!Array.isArray(wordTimings) || wordTimings.length === 0) return [];
  const phrases = [];
  const maxPerPhrase = 4;

  for (let i = 0; i < wordTimings.length; i += maxPerPhrase) {
    phrases.push(wordTimings.slice(i, i + maxPerPhrase));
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

export const WordCaptions = ({ wordTimings = [], localFrame, theme }) => {
  const { fps } = useVideoConfig();
  const currentSec = localFrame / fps;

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
    config: { damping: 14, stiffness: 180 },
  });

  return (
    <div
      style={{
        position: 'absolute',
        bottom: 185,
        left: 52,
        right: 52,
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none',
        zIndex: 40,
      }}
    >
      <div
        style={{
          display: 'inline-flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          alignItems: 'center',
          gap: '12px 22px',
          padding: '18px 30px',
          borderRadius: 22,
          backgroundColor: 'rgba(8, 12, 22, 0.86)',
          border: `1.5px solid ${theme.border}`,
          boxShadow: `0 18px 42px rgba(0, 0, 0, 0.6), 0 0 24px ${theme.accentPrimary}22`,
          transform: `scale(${0.95 + pop * 0.05})`,
          maxWidth: 960,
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
                config: { damping: 12, stiffness: 220 },
              })
            : 0;

          return (
            <span
              key={`${w.word}-${idx}`}
              style={{
                fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
                fontWeight: 900,
                fontSize: 44,
                lineHeight: 1.15,
                textTransform: 'uppercase',
                letterSpacing: '0.02em',
                color: isSpoken ? theme.accentSecondary : theme.textPrimary,
                textShadow: isSpoken
                  ? `0 0 22px ${theme.accentSecondary}88, 0 4px 12px rgba(0,0,0,0.9)`
                  : '0 3px 10px rgba(0,0,0,0.85)',
                transform: isSpoken ? `scale(${1 + wordSpring * 0.06})` : 'scale(1)',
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
