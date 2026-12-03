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
import { CodeChallengeReel } from './CodeChallengeReel.jsx';
import { SystemAssetBadge } from './SystemNodeCard.jsx';
import { ProgressBar } from './components/ProgressBar.jsx';
import { WordCaptions } from './components/WordCaptions.jsx';
import { SimulatorRenderer } from './simulators/SimulatorRenderer.jsx';
import { getCardStaggerFrame, getSceneDurationFrames } from './stagger.js';

const formatStepBadge = (label, fallbackIndex) => {
  const raw = String(label || `STEP ${fallbackIndex + 1}`).trim();
  return raw.replace(/\b(0*1)\s+STEPS\b/gi, '$1 STEP');
};

const SceneStage = ({ motionPlan, localFrame, sceneFrames, theme, sceneText }) => (
  <SimulatorRenderer
    motionPlan={motionPlan}
    frame={localFrame}
    sceneFrames={sceneFrames}
    theme={theme}
    sceneText={sceneText}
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
    config: { damping: 14, stiffness: 150 },
  });
  // 0-3s hook burst on Scene 1 (0.92 -> 1.04 within first 15 frames) + 1.8s camera breathing (1.0 -> 1.05)
  const isHookScene = sceneIndex === 0;
  const hookBurstScale = isHookScene
    ? interpolate(localFrame, [0, 15, 45], [0.92, 1.04, 1.0], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      })
    : 0.96 + stageEnter * 0.04;
  const hookMetricBadge =
    plan.visualizerData?.statusBadge ||
    plan.visualizerData?.multiplierBadge ||
    plan.items?.[0]?.badge ||
    '0.04s TRACE';
  const camBreathe = 1.025 + 0.025 * Math.sin((localFrame / 27) * Math.PI);
  const camPanY = Math.sin((localFrame / Math.max(30, sceneFrames)) * Math.PI * 2) * 5;
  const exitFade = interpolate(
    localFrame,
    [Math.max(0, sceneFrames - 7), Math.max(1, sceneFrames)],
    [1, 0.88],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );
  const stageScale = Number((1.14 * hookBurstScale * camBreathe).toFixed(4));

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

      {/* Scene Pill Tag + Bold Headline (top: 185px, clearly below @traced.system & above y:340 stage) */}
      <div
        style={{
          position: 'absolute',
          top: 185,
          left: 60,
          right: 60,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: 8,
          transform: `translateY(${(1 - headerEnter) * 16}px)`,
          opacity: headerEnter,
          zIndex: 20,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 10,
              padding: '6px 18px',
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
                fontSize: 19,
                fontWeight: 700,
                letterSpacing: '0.12em',
                color: pillText,
                textTransform: 'uppercase',
              }}
            >
              {formatStepBadge(plan.pillTag, sceneIndex)}
            </span>
          </div>

          {isHookScene && (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '5px 14px',
                borderRadius: 999,
                backgroundColor: 'rgba(249, 115, 22, 0.16)',
                border: '1.5px solid #F97316',
                boxShadow: `0 0 ${Math.round(14 + Math.sin(localFrame * 0.45) * 8)}px rgba(249, 115, 22, 0.48)`,
              }}
            >
              <SystemAssetBadge
                iconKey={plan.items?.[0]?.iconKey}
                label={`${plan.headline || ''} ${scene.narration || ''}`}
                sceneText={scene.narration || ''}
                isActive
                isLight={isLight}
                size={26}
              />
              <span
                style={{
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  fontSize: 17,
                  fontWeight: 900,
                  color: '#F97316',
                  letterSpacing: '0.06em',
                }}
              >
                {hookMetricBadge}
              </span>
            </div>
          )}
        </div>

        <h1
          style={{
            margin: 0,
            fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
            fontSize: 40,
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

      {/* Main Interactive Simulator Stage centered in middle safe zone (y: 340..1320) */}
      <div
        style={{
          position: 'absolute',
          top: 340,
          left: 48,
          right: 48,
          height: 980,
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
            sceneText={scene.narration || ''}
          />
        </div>
      </div>

      {/* Single Footer Takeaway Banner (suppressed on kinetic_recap so recap shows only 1 bottom banner) */}
      {!isRecapScene && plan.takeaway && (
        <div
          style={{
            position: 'absolute',
            top: 1350,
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

      {/* Bottom Safe-Zone Synced Word-Level Captions (bottom: 305px, above progress pill) */}
      {captions && (
        <WordCaptions
          wordTimings={scene.wordTimings}
          localFrame={localFrame}
          theme={theme}
          position="bottom"
        />
      )}
    </AbsoluteFill>
  );
};

export const ExplainerVideo = ({
  theme,
  scenes = [],
  mode = 'tech_explainer',
  animationStyle = '',
  codeChallenge = null,
  brandHandle = DEFAULT_BRAND_HANDLE,
  captions = true,
  showProgressBar = true,
  bgmUrl = null,
  whooshUrl = null,
  popUrl = null,
}) => {
  if (
    mode === 'code_challenge' ||
    animationStyle === 'code_challenge' ||
    Boolean(codeChallenge)
  ) {
    return (
      <CodeChallengeReel
        codeChallenge={codeChallenge || {}}
        scenes={scenes}
        captions={captions}
        bgmUrl={bgmUrl}
      />
    );
  }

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
