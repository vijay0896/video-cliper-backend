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
import { getCardStaggerFrame, getSceneDurationFrames } from './stagger.js';
import { HookScene } from './scenes/HookScene.jsx';
import { ArchitectureFlowScene } from './scenes/ArchitectureFlowScene.jsx';
import { LayerStackScene } from './scenes/LayerStackScene.jsx';
import { LookupTableScene } from './scenes/LookupTableScene.jsx';
import { ComparisonSplitScene } from './scenes/ComparisonSplitScene.jsx';
import { RecapScene } from './scenes/RecapScene.jsx';

const SceneStage = ({ motionPlan, localFrame, sceneFrames, theme }) => {
  switch (motionPlan?.sceneType) {
    case 'hook_card':
      return <HookScene motionPlan={motionPlan} frame={localFrame} sceneFrames={sceneFrames} theme={theme} />;
    case 'layer_stack':
      return <LayerStackScene motionPlan={motionPlan} frame={localFrame} sceneFrames={sceneFrames} theme={theme} />;
    case 'lookup_table':
      return <LookupTableScene motionPlan={motionPlan} frame={localFrame} sceneFrames={sceneFrames} theme={theme} />;
    case 'comparison_split':
      return <ComparisonSplitScene motionPlan={motionPlan} frame={localFrame} sceneFrames={sceneFrames} theme={theme} />;
    case 'recap_list':
      return <RecapScene motionPlan={motionPlan} frame={localFrame} sceneFrames={sceneFrames} theme={theme} />;
    case 'architecture_flow':
    default:
      return <ArchitectureFlowScene motionPlan={motionPlan} frame={localFrame} sceneFrames={sceneFrames} theme={theme} />;
  }
};

const SceneFrame = ({
  scene,
  sceneIndex,
  totalScenes,
  sceneFrames,
  theme,
  captions,
  showProgressBar,
  whooshUrl,
  popUrl,
}) => {
  const localFrame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const plan = scene.motionPlan || {};
  const isLight = Boolean(theme.isLight);

  const headerEnter = spring({
    frame: localFrame,
    fps,
    config: { damping: 16, stiffness: 140 },
  });

  const takeawayDelay = Math.min(Math.max(18, Math.round(sceneFrames * 0.56)), Math.max(18, sceneFrames - 30));
  const takeawayEnter = spring({
    frame: Math.max(0, localFrame - takeawayDelay),
    fps,
    config: { damping: 16, stiffness: 120 },
  });

  // Align pop micro-SFX triggers precisely with each card's staggered entrance
  const popFrames = useMemo(() => {
    if (!popUrl) return [];
    const totalCards =
      plan.sceneType === 'comparison_split' ? 2 : Math.max(1, (plan.items || []).length);
    const triggers = [];
    for (let idx = 0; idx < totalCards; idx += 1) {
      const delay = getCardStaggerFrame(idx, totalCards, sceneFrames);
      // Avoid playing pop at frame 0 when whoosh already marks the scene transition
      if (delay === 0 && sceneIndex > 0) continue;
      if (delay < sceneFrames - 12) triggers.push(delay);
    }
    return triggers;
  }, [popUrl, plan.sceneType, plan.items, sceneFrames, sceneIndex]);

  const pillBg = theme.pillBg || `${theme.accentPrimary}1F`;
  const pillText = theme.pillText || theme.accentPrimary;
  const pillBorder = isLight ? `${theme.accentPrimary}38` : `${theme.accentPrimary}66`;

  const takeawayBg = isLight ? '#FFF7ED' : `${theme.accentSecondary}16`;
  const takeawayBorder = isLight ? '#FDBA74' : `${theme.accentSecondary}55`;

  return (
    <AbsoluteFill>
      {scene.audioUrl ? <Audio src={scene.audioUrl} /> : null}
      {whooshUrl && sceneIndex > 0 ? (
        <Audio src={whooshUrl} volume={0.14} onError={() => {}} />
      ) : null}
      {popUrl &&
        popFrames.map((startFrame, idx) => (
          <Sequence
            key={`pop-${idx}-${startFrame}`}
            from={startFrame}
            durationInFrames={Math.max(12, Math.min(24, sceneFrames - startFrame))}
          >
            <Audio src={popUrl} volume={0.12} onError={() => {}} />
          </Sequence>
        ))}

      {showProgressBar && (
        <ProgressBar
          totalScenes={totalScenes}
          activeSceneIndex={sceneIndex}
          localFrame={localFrame}
          sceneFrames={sceneFrames}
          theme={theme}
        />
      )}

      {/* Scene Pill Tag + Bold Headline (width ~960px centered) */}
      <div
        style={{
          position: 'absolute',
          top: 138,
          left: 60,
          right: 60,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: 10,
          transform: `translateY(${(1 - headerEnter) * 18}px)`,
          opacity: headerEnter,
          zIndex: 20,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10,
            padding: '7px 18px',
            borderRadius: 999,
            backgroundColor: pillBg,
            border: `1.5px solid ${pillBorder}`,
            boxShadow: isLight ? 'none' : `0 0 22px ${theme.accentPrimary}26`,
          }}
        >
          <span
            style={{
              width: 9,
              height: 9,
              borderRadius: 999,
              backgroundColor: theme.accentPrimary,
              boxShadow: isLight ? 'none' : `0 0 12px ${theme.accentPrimary}`,
            }}
          />
          <span
            style={{
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              fontSize: 21,
              fontWeight: 700,
              letterSpacing: '0.12em',
              color: pillText,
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
            textShadow: isLight ? 'none' : '0 6px 24px rgba(0, 0, 0, 0.6)',
          }}
        >
          {plan.headline}
        </h1>
      </div>

      {/* Center Animated Architecture Stage (safe middle zone y: 268..1460, width ~960px) */}
      <div
        style={{
          position: 'absolute',
          top: 268,
          left: 60,
          right: 60,
          bottom: 460,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 24,
          zIndex: 15,
        }}
      >
        <SceneStage
          motionPlan={plan}
          localFrame={localFrame}
          sceneFrames={sceneFrames}
          theme={theme}
        />

        {plan.takeaway && (
          <div
            style={{
              padding: '18px 26px',
              borderRadius: 18,
              backgroundColor: takeawayBg,
              border: `1.5px solid ${takeawayBorder}`,
              boxShadow: isLight ? '0 6px 18px rgba(15, 23, 42, 0.05)' : 'none',
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              transform: `translateY(${(1 - takeawayEnter) * 18}px)`,
              opacity: takeawayEnter,
            }}
          >
            <span
              style={{
                width: 11,
                height: 11,
                borderRadius: 999,
                backgroundColor: theme.accentSecondary,
                flexShrink: 0,
              }}
            />
            <span
              style={{
                fontSize: 27,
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
  bgmUrl = null,
  whooshUrl = null,
  popUrl = null,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const isLight = Boolean(theme.isLight);

  const timeline = useMemo(() => {
    let cursor = 0;
    return scenes.map((scene, idx) => {
      const durationFrames = getSceneDurationFrames(scene, idx, scenes.length, fps);
      const item = { scene, startFrame: cursor, durationFrames };
      cursor += durationFrames;
      return item;
    });
  }, [scenes, fps]);

  const gridShiftY = interpolate(frame % 180, [0, 180], [0, 64]);
  const gridLineColor = theme.gridColor || `${theme.cardBorder || theme.border}66`;
  const glowPrimary = theme.ambientGlow || `${theme.accentPrimary}26`;
  const glowSecondary = isLight ? 'rgba(234, 88, 12, 0.06)' : `${theme.accentSecondary}20`;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: theme.bg,
        fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        overflow: 'hidden',
      }}
    >
      {/* Optional Ambient Background Music Loop */}
      {bgmUrl ? (
        <Audio src={bgmUrl} loop volume={0.07} onError={() => {}} />
      ) : null}

      {/* Subtle Animated Tech Grid Background */}
      <div
        style={{
          position: 'absolute',
          inset: -80,
          backgroundImage: `linear-gradient(${gridLineColor} 1px, transparent 1px), linear-gradient(90deg, ${gridLineColor} 1px, transparent 1px)`,
          backgroundSize: '64px 64px',
          transform: `translateY(${gridShiftY}px)`,
          opacity: isLight ? 1 : 0.45,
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
          background: `radial-gradient(circle, ${glowPrimary} 0%, transparent 65%)`,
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
          background: `radial-gradient(circle, ${glowSecondary} 0%, transparent 65%)`,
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
            whooshUrl={whooshUrl}
            popUrl={popUrl}
          />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
