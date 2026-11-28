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
import { ProgressBar } from './components/ProgressBar.jsx';
import { WordCaptions } from './components/WordCaptions.jsx';
import { HookScene } from './scenes/HookScene.jsx';
import { ArchitectureFlowScene } from './scenes/ArchitectureFlowScene.jsx';
import { LayerStackScene } from './scenes/LayerStackScene.jsx';
import { LookupTableScene } from './scenes/LookupTableScene.jsx';
import { ComparisonSplitScene } from './scenes/ComparisonSplitScene.jsx';
import { RecapScene } from './scenes/RecapScene.jsx';

const SceneStage = ({ motionPlan, localFrame, theme }) => {
  switch (motionPlan?.sceneType) {
    case 'hook_card':
      return <HookScene motionPlan={motionPlan} frame={localFrame} theme={theme} />;
    case 'layer_stack':
      return <LayerStackScene motionPlan={motionPlan} frame={localFrame} theme={theme} />;
    case 'lookup_table':
      return <LookupTableScene motionPlan={motionPlan} frame={localFrame} theme={theme} />;
    case 'comparison_split':
      return <ComparisonSplitScene motionPlan={motionPlan} frame={localFrame} theme={theme} />;
    case 'recap_list':
      return <RecapScene motionPlan={motionPlan} frame={localFrame} theme={theme} />;
    case 'architecture_flow':
    default:
      return <ArchitectureFlowScene motionPlan={motionPlan} frame={localFrame} theme={theme} />;
  }
};

const SceneFrame = ({ scene, sceneIndex, totalScenes, sceneFrames, theme, captions, showProgressBar }) => {
  const localFrame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const plan = scene.motionPlan || {};

  const headerEnter = spring({
    frame: localFrame,
    fps,
    config: { damping: 16, stiffness: 140 },
  });

  const takeawayEnter = spring({
    frame: Math.max(0, localFrame - 16),
    fps,
    config: { damping: 16, stiffness: 120 },
  });

  return (
    <AbsoluteFill>
      {scene.audioUrl ? <Audio src={scene.audioUrl} /> : null}

      {showProgressBar && (
        <ProgressBar
          totalScenes={totalScenes}
          activeSceneIndex={sceneIndex}
          localFrame={localFrame}
          sceneFrames={sceneFrames}
          theme={theme}
        />
      )}

      {/* Scene Pill Tag + Bold Headline */}
      <div
        style={{
          position: 'absolute',
          top: 146,
          left: 56,
          right: 56,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: 14,
          transform: `translateY(${(1 - headerEnter) * 20}px)`,
          opacity: headerEnter,
          zIndex: 20,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10,
            padding: '8px 18px',
            borderRadius: 999,
            backgroundColor: `${theme.accentPrimary}1F`,
            border: `1.5px solid ${theme.accentPrimary}66`,
            boxShadow: `0 0 22px ${theme.accentPrimary}26`,
          }}
        >
          <span
            style={{
              width: 9,
              height: 9,
              borderRadius: 999,
              backgroundColor: theme.accentPrimary,
              boxShadow: `0 0 12px ${theme.accentPrimary}`,
            }}
          />
          <span
            style={{
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              fontSize: 21,
              fontWeight: 700,
              letterSpacing: '0.12em',
              color: theme.accentPrimary,
              textTransform: 'uppercase',
            }}
          >
            {plan.pillTag || `STEP ${sceneIndex + 1}`}
          </span>
        </div>

        <h1
          style={{
            margin: 0,
            fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
            fontSize: 54,
            fontWeight: 900,
            lineHeight: 1.12,
            letterSpacing: '-0.02em',
            color: theme.textPrimary,
            textShadow: '0 6px 24px rgba(0, 0, 0, 0.6)',
          }}
        >
          {plan.headline}
        </h1>
      </div>

      {/* Center Animated Architecture Stage */}
      <div
        style={{
          position: 'absolute',
          top: 356,
          left: 56,
          right: 56,
          bottom: 420,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 24,
          zIndex: 15,
        }}
      >
        <SceneStage motionPlan={plan} localFrame={localFrame} theme={theme} />

        {plan.takeaway && (
          <div
            style={{
              padding: '16px 24px',
              borderRadius: 16,
              backgroundColor: `${theme.accentSecondary}16`,
              border: `1.5px solid ${theme.accentSecondary}55`,
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              transform: `translateY(${(1 - takeawayEnter) * 18}px)`,
              opacity: takeawayEnter,
            }}
          >
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: 999,
                backgroundColor: theme.accentSecondary,
                flexShrink: 0,
              }}
            />
            <span
              style={{
                fontSize: 24,
                fontWeight: 700,
                color: theme.textPrimary,
                lineHeight: 1.3,
              }}
            >
              {plan.takeaway}
            </span>
          </div>
        )}
      </div>

      {/* Bottom Synced Word-Level Captions */}
      {captions && (
        <WordCaptions
          wordTimings={scene.wordTimings}
          localFrame={localFrame}
          theme={theme}
        />
      )}
    </AbsoluteFill>
  );
};

export const ExplainerVideo = ({
  theme,
  scenes = [],
  captions = true,
  showProgressBar = true,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const timeline = useMemo(() => {
    let cursor = 0;
    return scenes.map((scene) => {
      const durationFrames = Math.max(30, Math.round((Number(scene.durationSec) || 5) * fps));
      const item = { scene, startFrame: cursor, durationFrames };
      cursor += durationFrames;
      return item;
    });
  }, [scenes, fps]);

  // Subtle ambient background drift
  const gridShiftY = interpolate(frame % 180, [0, 180], [0, 64]);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: theme.bg,
        fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        overflow: 'hidden',
      }}
    >
      {/* Animated Tech Grid Background */}
      <div
        style={{
          position: 'absolute',
          inset: -80,
          backgroundImage: `linear-gradient(${theme.border}66 1px, transparent 1px), linear-gradient(90deg, ${theme.border}66 1px, transparent 1px)`,
          backgroundSize: '64px 64px',
          transform: `translateY(${gridShiftY}px)`,
          opacity: 0.45,
        }}
      />

      {/* Ambient Top & Bottom Corner Glows */}
      <div
        style={{
          position: 'absolute',
          top: -220,
          left: -180,
          width: 780,
          height: 780,
          borderRadius: 999,
          background: `radial-gradient(circle, ${theme.accentPrimary}26 0%, transparent 65%)`,
          pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: -240,
          right: -180,
          width: 820,
          height: 820,
          borderRadius: 999,
          background: `radial-gradient(circle, ${theme.accentSecondary}20 0%, transparent 65%)`,
          pointerEvents: 'none',
        }}
      />

      {/* Sequential Scene Timeline */}
      {timeline.map(({ scene, startFrame, durationFrames }, idx) => (
        <Sequence
          key={scene.index || idx}
          from={startFrame}
          durationInFrames={durationFrames}
        >
          <SceneFrame
            scene={scene}
            sceneIndex={idx}
            totalScenes={timeline.length}
            sceneFrames={durationFrames}
            theme={theme}
            captions={captions}
            showProgressBar={showProgressBar}
          />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
