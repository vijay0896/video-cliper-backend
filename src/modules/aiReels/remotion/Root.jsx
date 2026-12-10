import React from 'react';
import { Composition } from 'remotion';
import { DEFAULT_BRAND_HANDLE } from '../aiReels.constants.js';
import { CodeChallengeReel } from './CodeChallengeReel.jsx';
import { ExplainerVideo } from './ExplainerVideo.jsx';
import { createCodeChallengeMetadataCalculator, createMetadataCalculator } from './stagger.js';

const FPS = 30;

const DEFAULT_THEME = {
  id: 'dark_blueprint',
  label: 'Dark Blueprint',
  isLight: false,
  bg: '#090C10',
  gridColor: 'rgba(255, 255, 255, 0.045)',
  ambientGlow: 'rgba(249, 115, 22, 0.14)',
  cardBg: '#11161F',
  cardBorder: 'rgba(255, 255, 255, 0.12)',
  border: 'rgba(255, 255, 255, 0.12)',
  cardShadow: '0 18px 44px rgba(0, 0, 0, 0.65)',
  accentPrimary: '#F97316',
  accentSecondary: '#10B981',
  accentDanger: '#EF4444',
  textPrimary: '#F8FAFC',
  textMuted: '#94A3B8',
  pillBg: 'rgba(249, 115, 22, 0.14)',
  pillText: '#F97316',
  captionPillBg: 'transparent',
  captionText: '#F8FAFC',
  captionHighlight: '#F97316',
};

const DEFAULT_PROPS = {
  title: 'System Design Explainer',
  theme: DEFAULT_THEME,
  brandHandle: DEFAULT_BRAND_HANDLE,
  captions: true,
  showProgressBar: true,
  bgmUrl: null,
  whooshUrl: null,
  popUrl: null,
  scenes: [
    {
      index: 1,
      narration: 'Sample tech explainer preview scene.',
      durationSec: 5,
      audioUrl: '',
      wordTimings: [],
      motionPlan: {
        sceneType: 'hook_card',
        visualizerType: 'stat_counter',
        visualizerData: {
          matrixTitle: 'GATEWAY LOAD SURGE',
          startValue: 0,
          endValue: 10000,
          valueSuffix: 'REQ / SEC',
          highlightDots: 50,
          totalDots: 500,
          gridLabel: '50 ORANGE = SAFE CAPACITY · 450 OVERFLOW',
          impactRows: [
            { title: 'user_42 · GET /api/login', subtitle: 'Gateway capacity check', status: 'warn', badge: 'SURGE' },
          ],
        },
        pillTag: 'SYSTEM DESIGN',
        headline: 'How Modern Systems Scale',
        takeaway: 'Clean architecture handles millions effortlessly',
        connectorLabel: 'ROUTES TO',
        items: [
          { title: 'Edge Gateway', subtitle: 'Handles incoming HTTPS', badge: 'L1', accent: 'cyan', icon: 'globe' },
          { title: 'Core Workers', subtitle: 'Async job execution', badge: 'ASYNC', accent: 'amber', icon: 'cpu' },
        ],
      },
    },
  ],
};

const DEFAULT_CODE_CHALLENGE_PROPS = {
  codeChallenge: {
    hookText: '95% of you will fail here',
    language: 'python',
    codeLines: ["a = '5'", 'b = 3', 'print(a * b)'],
    options: ['A. 15', 'B. 555', 'C. 5555', 'D. Error'],
    ctaText: 'COMMENT A, B, C OR D',
    revealAnswer: false,
  },
  captions: true,
  bgmUrl: null,
  wordTimings: [],
  scenes: [
    {
      index: 1,
      narration: '95% of you will fail here.',
      durationSec: 16,
      audioUrl: '',
      wordTimings: [],
    },
  ],
};

export const RemotionRoot = () => {
  return (
    <>
      <Composition
        id="TechExplainer"
        component={ExplainerVideo}
        durationInFrames={150}
        fps={FPS}
        width={1080}
        height={1920}
        defaultProps={DEFAULT_PROPS}
        calculateMetadata={createMetadataCalculator(DEFAULT_PROPS.scenes, FPS)}
      />
      <Composition
        id="CodeChallenge"
        component={CodeChallengeReel}
        durationInFrames={480}
        fps={FPS}
        width={1080}
        height={1920}
        defaultProps={DEFAULT_CODE_CHALLENGE_PROPS}
        calculateMetadata={createCodeChallengeMetadataCalculator(DEFAULT_CODE_CHALLENGE_PROPS.scenes, FPS)}
      />
    </>
  );
};
