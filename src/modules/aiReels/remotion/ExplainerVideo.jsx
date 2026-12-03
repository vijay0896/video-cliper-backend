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
import { ProgressBar } from './components/ProgressBar.jsx';
import { WordCaptions } from './components/WordCaptions.jsx';
import { SimulatorRenderer } from './simulators/SimulatorRenderer.jsx';
import { getCardStaggerFrame, getSceneDurationFrames } from './stagger.js';

const SceneStage = ({ motionPlan, localFrame, sceneFrames, theme }) => (
  <SimulatorRenderer
    motionPlan={motionPlan}
    frame={localFrame}
    sceneFrames={sceneFrames}
    theme={theme}
  />
);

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

  const stageEnter = spring({
    frame: localFrame,
    fps,
    config: { damping: 16, stiffness: 120 },
  });
  const camBreathe = interpolate(localFrame, [0, Math.max(30, sceneFrames)], [1.0, 1.055], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const camPanY = Math.sin((localFrame / Math.max(30, sceneFrames)) * Math.PI * 2) * 5;
  const exitFade = interpolate(
    localFrame,
    [Math.max(0, sceneFrames - 7), Math.max(1, sceneFrames)],
    [1, 0.88],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );
  const stageScale = Number((1.13 * (0.96 + stageEnter * 0.04) * camBreathe).toFixed(4));

  const takeawayDelay = Math.min(Math.max(18, Math.round(sceneFrames * 0.56)), Math.max(18, sceneFrames - 30));
  const takeawayEnter = spring({
    frame: Math.max(0, localFrame - takeawayDelay),
    fps,
    config: { damping: 16, stiffness: 120 },
  });

  // Align pop micro-SFX triggers precisely with progressive beats (or card stagger)
  const popFrames = useMemo(() => {
    if (!popUrl) return [];
    if (plan.visualizerType) {
      const beat2 = Math.round(sceneFrames * 0.35);
      const beat3 = Math.round(sceneFrames * 0.7);
      return [beat2, beat3].filter((f) => f > 6 && f < sceneFrames - 12);
    }
    const totalCards =
      plan.sceneType === 'comparison_split' ? 2 : Math.max(1, (plan.items || []).length);
    const triggers = [];
    for (let idx = 0; idx < totalCards; idx += 1) {
      const delay = getCardStaggerFrame(idx, totalCards, sceneFrames);
      if (delay === 0 && sceneIndex > 0) continue;
      if (delay < sceneFrames - 12) triggers.push(delay);
    }
    return triggers;
  }, [popUrl, plan.visualizerType, plan.sceneType, plan.items, sceneFrames, sceneIndex]);

  const pillBg = theme.pillBg || `${theme.accentPrimary}1F`;
  const pillText = theme.pillText || theme.accentPrimary;
  const pillBorder = isLight ? `${theme.accentPrimary}38` : `${theme.accentPrimary}66`;
  const isRecapScene =
    plan.visualizerType === 'kinetic_recap' || plan.sceneType === 'recap_list';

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

      {/* Scene Pill Tag + Bold Headline (top ~196..375 clearly below y:92..134 watermark & above y:440 card frame) */}
      <div
        style={{
          position: 'absolute',
          top: 196,
          left: 60,
          right: 60,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: 12,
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
            padding: '8px 20px',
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
            fontSize: 50,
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

      {/* Main Interactive Simulator Stage centered cleanly inside y: 440..1360 with hyper-frame camera focus */}
      <div
        style={{
          position: 'absolute',
          top: 440,
          left: 48,
          right: 48,
          height: 920,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 15,
        }}
      >
        <div
          style={{
            width: 820,
            opacity: stageEnter * exitFade,
            transform: `translateY(${camPanY.toFixed(1)}px) scale(${stageScale})`,
            transformOrigin: 'center center',
          }}
        >
          <SceneStage
            motionPlan={plan}
            localFrame={localFrame}
            sceneFrames={sceneFrames}
            theme={theme}
          />
        </div>
      </div>

      {/* Single Footer Takeaway Banner (suppressed on kinetic_recap so recap shows only 1 bottom banner) */}
      {!isRecapScene && plan.takeaway && (
        <div
          style={{
            position: 'absolute',
            top: 1392,
            left: 60,
            right: 60,
            padding: '20px 28px',
            borderRadius: 18,
            backgroundColor: takeawayBg,
            border: `1.5px solid ${takeawayBorder}`,
            boxShadow: isLight ? '0 6px 18px rgba(15, 23, 42, 0.05)' : 'none',
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            transform: `translateY(${(1 - takeawayEnter) * 16}px)`,
            opacity: takeawayEnter,
            zIndex: 18,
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
  brandHandle = DEFAULT_BRAND_HANDLE,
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
          opacity: isLight || theme.id === 'dark_blueprint' ? 1 : 0.45,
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

      {/* Permanent Theme-Aware Brand Watermark */}
      <BrandWatermark handle={brandHandle} isLight={isLight} />
    </AbsoluteFill>
  );
};
