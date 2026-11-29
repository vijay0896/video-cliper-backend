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
