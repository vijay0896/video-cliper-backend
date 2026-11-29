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
import { getSceneDurationFrames } from './stagger.js';
import { IsometricWorld } from './isometric/IsometricWorld.jsx';
import { FloatingHudLayer } from './isometric/FloatingHudLayer.jsx';

export const IsometricExplainerVideo = ({
  environment,
  worldMap = { worldEntities: [], paths: [] },
  scenes = [],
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
    config: { damping: 18, stiffness: 75 },
  });

  const activeFocus = entitiesById.get(activeEntry?.scene?.dioramaPlan?.focusEntityId);
  const prevFocus = entitiesById.get(prevEntry?.scene?.dioramaPlan?.focusEntityId) || activeFocus;

  const targetZoom = Number(activeEntry?.scene?.dioramaPlan?.cameraZoom) || 1.15;
  const prevZoom = Number(prevEntry?.scene?.dioramaPlan?.cameraZoom) || targetZoom;

  const cameraTarget = {
    x: interpolate(camSpring, [0, 1], [prevFocus?.x || 0, activeFocus?.x || 0]),
    z: interpolate(camSpring, [0, 1], [prevFocus?.z || 0, activeFocus?.z || 0]),
    zoom: interpolate(camSpring, [0, 1], [prevZoom, targetZoom]),
  };

  return (
    <AbsoluteFill style={{ backgroundColor: environment?.bg || '#0F1622', overflow: 'hidden' }}>
      {bgmUrl ? <Audio src={bgmUrl} loop volume={0.07} onError={() => {}} /> : null}

      {/* Note: also pass whoosh/pop micro-SFX reliably across scenes */}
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
          localFrame={localFrame}
          sceneFrames={activeEntry.durationFrames}
          environment={environment}
          captions={captions}
          showProgressBar={showProgressBar}
        />
      )}
    </AbsoluteFill>
  );
};
