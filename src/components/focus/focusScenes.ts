export const FOCUS_SCENES = ['tree', 'mountain', 'constellation', 'campfire', 'terrarium'] as const;
export type FocusSceneId = typeof FOCUS_SCENES[number];
export const resolveFocusScene = (value: unknown): FocusSceneId =>
  FOCUS_SCENES.find(scene => scene === value) ?? 'tree';

/** All growth derives from elapsed timer time, not a separate animation clock. */
export const focusScenePhase = (progress: number, durationSec: number) => {
  const p = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
  const ramp = (start: number, end: number) => Math.max(0, Math.min(1, (p - start) / (end - start)));
  const duration = Math.max(1, Number.isFinite(durationSec) ? durationSec : 1500);
  const starInterval = Math.min(150, duration / 7);
  return {
    progress: p,
    pyramidHeight: 210 * p,
    mountainWidth: 24 + 326 * p,
    plantGrowth: ramp(0.18, 1),
    jarBreak: ramp(0.65, 0.9),
    stars: p === 1 ? 7 : Math.min(7, Math.floor(p * duration / starInterval)),
    connected: p === 1,
    fire: 0.08 + 0.92 * p,
    soil: ramp(0, 0.25),
    moss: ramp(0.25, 0.55),
    stones: ramp(0.55, 0.8),
    dew: ramp(0.8, 1),
  };
};