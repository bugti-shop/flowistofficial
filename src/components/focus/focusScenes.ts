export const FOCUS_SCENES = ['tree', 'mountain', 'campfire'] as const;
export type FocusSceneId = typeof FOCUS_SCENES[number];
export const resolveFocusScene = (value: unknown): FocusSceneId =>
  FOCUS_SCENES.find(scene => scene === value) ?? 'tree';

/** Growth uses elapsed timer progress; changing scenes never restarts it. */
export const focusScenePhase = (progress: number, _durationSec: number) => {
  const p = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
  return { progress: p, pyramidHeight: 210 * p, mountainWidth: 24 + 326 * p, fire: 0.08 + 0.92 * p };
};
