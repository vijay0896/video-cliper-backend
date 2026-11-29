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
 * Converts a scene's audio duration into Remotion frames using Math.ceil
 * plus a +10 frame tail buffer on the final scene so final syllables never clip.
 * @param {object} scene
 * @param {number} idx
 * @param {number} totalScenes
 * @param {number} [fps=30]
 * @returns {number}
 */
export const getSceneDurationFrames = (scene, idx, totalScenes, fps = 30) => {
  const sec = Math.max(1.5, Number(scene?.durationSec) || 5);
  const baseFrames = Math.max(30, Math.ceil(sec * fps));
  const isLast = idx === totalScenes - 1;
  return baseFrames + (isLast ? 10 : 0);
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
