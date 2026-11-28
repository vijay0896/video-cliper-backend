import React from 'react';
import { Composition } from 'remotion';
import { ExplainerVideo } from './ExplainerVideo.jsx';

const FPS = 30;

const DEFAULT_THEME = {
  label: 'Dark Tech',
  bg: '#090D16',
  cardBg: '#111827',
  border: '#1E293B',
  accentPrimary: '#38BDF8',
  accentSecondary: '#F59E0B',
  textPrimary: '#F8FAFC',
  textMuted: '#94A3B8',
};

const DEFAULT_PROPS = {
  title: 'System Design Explainer',
  theme: DEFAULT_THEME,
  captions: true,
  showProgressBar: true,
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
        const totalFrames = scenes.reduce((sum, scene) => {
          const sec = Math.max(2, Number(scene.durationSec) || 5);
          return sum + Math.max(30, Math.round(sec * FPS));
        }, 0);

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
