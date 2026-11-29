import React from 'react';
import { Composition } from 'remotion';
import { ExplainerVideo } from './ExplainerVideo.jsx';
import { getSceneDurationFrames } from './stagger.js';

const FPS = 30;

const DEFAULT_THEME = {
  id: 'dark_tech',
  label: 'Dark Tech',
  isLight: false,
  bg: '#090D16',
  gridColor: 'rgba(30, 41, 59, 0.42)',
  ambientGlow: 'rgba(56, 189, 248, 0.16)',
  cardBg: '#111827',
  cardBorder: '#1E293B',
  border: '#1E293B',
  cardShadow: '0 16px 38px rgba(0, 0, 0, 0.48)',
  accentPrimary: '#38BDF8',
  accentSecondary: '#F59E0B',
  textPrimary: '#F8FAFC',
  textMuted: '#94A3B8',
  pillBg: 'rgba(56, 189, 248, 0.12)',
  pillText: '#38BDF8',
  captionPillBg: 'rgba(8, 12, 22, 0.90)',
  captionText: '#F8FAFC',
  captionHighlight: '#F59E0B',
};

const DEFAULT_PROPS = {
  title: 'System Design Explainer',
  theme: DEFAULT_THEME,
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

export const RemotionRoot = () => {
  return (
    <Composition
      id="TechExplainer"
      component={ExplainerVideo}
      durationInFrames={150}
      fps={FPS}
      width={1080}
      height={1920}
      defaultProps={DEFAULT_PROPS}
      calculateMetadata={({ props }) => {
        const scenes = Array.isArray(props.scenes) && props.scenes.length > 0 ? props.scenes : DEFAULT_PROPS.scenes;
        const totalFrames = scenes.reduce(
          (sum, scene, idx) => sum + getSceneDurationFrames(scene, idx, scenes.length, FPS),
          0
        );

        return {
          durationInFrames: Math.max(60, totalFrames),
          fps: FPS,
          width: 1080,
          height: 1920,
        };
      }}
    />
  );
};
