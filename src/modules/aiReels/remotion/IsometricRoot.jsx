import React from 'react';
import { Composition } from 'remotion';
import { DEFAULT_BRAND_HANDLE } from '../aiReels.constants.js';
import { IsometricExplainerVideo } from './IsometricExplainerVideo.jsx';
import { createMetadataCalculator } from './stagger.js';

const FPS = 30;

const DEFAULT_ENV = {
  id: 'midnight_city',
  label: 'Midnight City',
  bg: '#0F1622',
  ground: '#182234',
  groundRim: '#0B1019',
  gridColor: '#253349',
  roadLine: '#324560',
  accentPrimary: '#F97316',
  accentSecondary: '#38BDF8',
  textPrimary: '#F8FAFC',
  textMuted: '#94A3B8',
  hudBg: 'rgba(15, 22, 34, 0.84)',
  hudBorder: 'rgba(56, 189, 248, 0.30)',
  captionPillBg: 'rgba(10, 15, 24, 0.92)',
  captionText: '#F8FAFC',
  captionHighlight: '#F97316',
  ambientIntensity: 0.72,
  keyLightIntensity: 1.35,
};

const DEFAULT_ISO_PROPS = {
  title: '3D Isometric Diorama',
  environment: DEFAULT_ENV,
  brandHandle: DEFAULT_BRAND_HANDLE,
  worldMap: {
    worldEntities: [
      { id: 'client_app', type: 'user', label: 'Client App', x: -3.0, z: 2.2, color: '#38BDF8' },
      { id: 'api_gateway', type: 'gateway', label: 'API Gateway', x: 0, z: 0, color: '#F97316' },
      { id: 'core_db', type: 'database', label: 'Ledger DB', x: 2.8, z: -2.0, color: '#10B981' },
    ],
    paths: [
      { fromId: 'client_app', toId: 'api_gateway', color: '#38BDF8' },
      { fromId: 'api_gateway', toId: 'core_db', color: '#F97316' },
    ],
  },
  captions: true,
  showProgressBar: true,
  bgmUrl: null,
  whooshUrl: null,
  scenes: [
    {
      index: 1,
      narration: 'Sample 3D isometric diorama preview.',
      durationSec: 5,
      audioUrl: '',
      wordTimings: [],
      dioramaPlan: {
        focusEntityId: 'api_gateway',
        cameraZoom: 1.1,
        actionType: 'move_packet',
        actionData: { fromId: 'client_app', toId: 'api_gateway', badgeText: 'REQ IN' },
        hudCard: { pillTag: 'STAGE 01', title: 'Gateway Checks Incoming Traffic', metrics: [] },
        statusBarText: 'Requests flow cleanly through gateway',
      },
    },
  ],
};

export const IsometricRoot = () => {
  return (
    <Composition
      id="IsometricExplainer"
      component={IsometricExplainerVideo}
      durationInFrames={150}
      fps={FPS}
      width={1080}
      height={1920}
      defaultProps={DEFAULT_ISO_PROPS}
      calculateMetadata={createMetadataCalculator(DEFAULT_ISO_PROPS.scenes, FPS)}
    />
  );
};
