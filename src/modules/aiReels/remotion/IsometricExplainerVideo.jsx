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
import { DEFAULT_BRAND_HANDLE } from '../aiReels.constants.js';
import { BrandWatermark } from './BrandWatermark.jsx';
import { getSceneDurationFrames } from './stagger.js';
import { IsometricWorld } from './isometric/IsometricWorld.jsx';
import { FloatingHudLayer } from './isometric/FloatingHudLayer.jsx';

const clampZoom = (val, fallback = 1.15) => {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return fallback;
  return Math.max(1.02, Math.min(2.2, num));
};

const clampAzimuth = (val, fallback = 0) => {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(-25, Math.min(25, num));
};

export const IsometricExplainerVideo = ({
  environment,
  worldMap = { worldEntities: [], paths: [] },
  scenes = [],
  brandHandle = DEFAULT_BRAND_HANDLE,
  captions = true,
  showProgressBar = true,
  bgmUrl = null,
  whooshUrl = null,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const timeline = useMemo(() => {
    let cursor = 0;
    return scenes.map((scene, idx) => {
      const durationFrames = getSceneDurationFrames(scene, idx, scenes.length, fps);
      const item = { scene, idx, startFrame: cursor, durationFrames };
      cursor += durationFrames;
      return item;
    });
  }, [scenes, fps]);

  const activeEntry = useMemo(() => {
    if (timeline.length === 0) return null;
    return (
      timeline.find((t) => frame >= t.startFrame && frame < t.startFrame + t.durationFrames) ||
      timeline[timeline.length - 1]
    );
  }, [timeline, frame]);

  const prevEntry = activeEntry && activeEntry.idx > 0 ? timeline[activeEntry.idx - 1] : activeEntry;
  const localFrame = activeEntry ? Math.max(0, frame - activeEntry.startFrame) : 0;

  const entitiesById = useMemo(() => {
    const map = new Map();
    (worldMap?.worldEntities || []).forEach((e) => map.set(e.id, e));
    return map;
  }, [worldMap]);

  const camSpring = spring({
    frame: localFrame,
    fps,
    config: { damping: 18, stiffness: 68 },
  });

  const activePlan = activeEntry?.scene?.dioramaPlan;
  const prevPlan = prevEntry?.scene?.dioramaPlan;
  const activeFocus = entitiesById.get(activePlan?.focusEntityId);
  const prevFocus = entitiesById.get(prevPlan?.focusEntityId) || activeFocus;

  const targetZoom = clampZoom(activePlan?.cameraZoom, 1.24);
  const prevZoom =
    activeEntry?.idx === 0
      ? Math.max(1.02, Number((targetZoom - 0.14).toFixed(2)))
      : clampZoom(prevPlan?.cameraZoom, 1.15);

  const targetAzimuth = clampAzimuth(activePlan?.azimuthOffset, 0);
  const prevAzimuth =
    activeEntry?.idx === 0 ? targetAzimuth - 4 : clampAzimuth(prevPlan?.azimuthOffset, 0);

  const cameraTarget = {
    x: interpolate(camSpring, [0, 1], [prevFocus?.x || 0, activeFocus?.x || 0]),
    z: interpolate(camSpring, [0, 1], [prevFocus?.z || 0, activeFocus?.z || 0]),
    zoom: interpolate(camSpring, [0, 1], [prevZoom, targetZoom]),
    azimuthDeg: interpolate(camSpring, [0, 1], [prevAzimuth, targetAzimuth]),
  };

  return (
    <AbsoluteFill style={{ backgroundColor: environment?.bg || '#0D0F14', overflow: 'hidden' }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Fira+Code:wght@500;600;700&family=Inter:wght@500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap');`}</style>
      {bgmUrl ? <Audio src={bgmUrl} loop volume={0.07} onError={() => {}} /> : null}

      {timeline.map(({ scene, idx, startFrame, durationFrames }) => (
        <Sequence key={scene.index || idx} from={startFrame} durationInFrames={durationFrames}>
          {scene.audioUrl ? <Audio src={scene.audioUrl} /> : null}
          {whooshUrl && idx > 0 ? <Audio src={whooshUrl} volume={0.14} onError={() => {}} /> : null}
        </Sequence>
      ))}

      <IsometricWorld
        worldMap={worldMap}
        environment={environment}
        activePlan={activeEntry?.scene?.dioramaPlan}
        cameraTarget={cameraTarget}
        frame={frame}
        localFrame={localFrame}
        sceneFrames={activeEntry?.durationFrames || 150}
      />

      {activeEntry && (
        <FloatingHudLayer
          scene={activeEntry.scene}
          sceneIndex={activeEntry.idx}
          totalScenes={timeline.length}
          worldMap={worldMap}
          cameraTarget={cameraTarget}
          globalFrame={frame}
          localFrame={localFrame}
          sceneFrames={activeEntry.durationFrames}
          environment={environment}
          captions={captions}
          showProgressBar={showProgressBar}
        />
      )}

      {/* Permanent Theme-Aware Brand Watermark */}
      <BrandWatermark handle={brandHandle} isLight={false} />
    </AbsoluteFill>
  );
};
