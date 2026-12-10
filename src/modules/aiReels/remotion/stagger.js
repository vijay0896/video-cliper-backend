/**
 * Computes progressive entrance delay frames across the first ~60% of a scene
 * so cards stay visually alive throughout 6-9 second narrations.
 * @param {number} index
 * @param {number} totalCount
 * @param {number} [sceneFrames=180]
 * @returns {number}
 */
export const getCardStaggerFrame = (index, totalCount, sceneFrames = 180) => {
  if (index <= 0 || totalCount <= 1) return 0;
  const revealWindow = Math.max(24, Math.round(sceneFrames * 0.6));
  const denominator = Math.max(1, totalCount);
  return Math.round((index / denominator) * revealWindow);
};

/**
 * Converts a scene's exact spoken segment / audio duration into Remotion frames using Math.ceil
 * (preferring `narrationSegment` or `wordTimings` tail when present, with a +8 frame tail buffer
 * only on the final scene so final syllables never clip and middle scenes never freeze).
 * @param {object} scene
 * @param {number} idx
 * @param {number} totalScenes
 * @param {number} [fps=30]
 * @returns {number}
 */
export const getSceneDurationFrames = (scene, idx, totalScenes, fps = 30) => {
  const segStart = Number(scene?.narrationSegment?.startSec);
  const segEnd = Number(scene?.narrationSegment?.endSec);
  const hasSegment =
    Number.isFinite(segStart) && Number.isFinite(segEnd) && segEnd > segStart + 0.4;

  const lastWordEnd =
    Array.isArray(scene?.wordTimings) && scene.wordTimings.length > 0
      ? Number(scene.wordTimings[scene.wordTimings.length - 1]?.endSec)
      : NaN;

  const rawSec = hasSegment
    ? segEnd - segStart
    : Number(scene?.durationSec) || (Number.isFinite(lastWordEnd) ? lastWordEnd + 0.25 : 5);

  const sec = Math.max(1.5, rawSec);
  const baseFrames = Math.max(30, Math.ceil(sec * fps));
  const isLast = idx === totalScenes - 1;
  return baseFrames + (isLast ? 8 : 0);
};

/**
 * Shared Remotion `calculateMetadata` builder calculating composition length from audio durations.
 * @param {Array<object>} fallbackScenes
 * @param {number} [fps=30]
 * @returns {function}
 */
export const createMetadataCalculator = (fallbackScenes, fps = 30) => ({ props }) => {
  const scenes =
    Array.isArray(props.scenes) && props.scenes.length > 0 ? props.scenes : fallbackScenes;
  const totalFrames = scenes.reduce(
    (sum, scene, idx) => sum + getSceneDurationFrames(scene, idx, scenes.length, fps),
    0
  );

  return {
    durationInFrames: Math.max(60, totalFrames),
    fps,
    width: 1080,
    height: 1920,
  };
};

/**
 * Metadata calculator for `CodeChallenge` trimming total composition frames to
 * `Math.ceil((actualAudioDuration + 0.4) * fps)` with zero trailing dead silence.
 * @param {Array<object>} fallbackScenes
 * @param {number} [fps=30]
 * @returns {function}
 */
export const createCodeChallengeMetadataCalculator = (fallbackScenes, fps = 30) => ({ props }) => {
  const scenes =
    Array.isArray(props.scenes) && props.scenes.length > 0 ? props.scenes : fallbackScenes;
  const summedAudioSec = scenes.reduce((sum, s) => sum + (Number(s?.durationSec) || 0), 0);
  const actualAudioDuration =
    Number(props.actualAudioDuration) > 0 ? Number(props.actualAudioDuration) : summedAudioSec;

  return {
    durationInFrames: Math.max(60, Math.ceil((actualAudioDuration + 0.4) * fps)),
    fps,
    width: 1080,
    height: 1920,
  };
};
