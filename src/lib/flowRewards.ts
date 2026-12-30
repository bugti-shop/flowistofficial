import { FLOW_LEVELS } from './flowPoints';
import type { AccentThemeId } from '@/utils/accentThemes';

/** One distinct existing accent per level; these are theme-only rewards, never Pro grants. */
export const FLOW_REWARD_ACCENTS = ['sky-blue', 'mint', 'teal', 'violet', 'rose', 'persimmon', 'ocean', 'gold'] as const satisfies readonly AccentThemeId[];
export const FLOW_REWARDS = FLOW_LEVELS.map((level, index) => ({ ...level, accent: FLOW_REWARD_ACCENTS[index] }));
export const FLOW_REWARD_PEAK_KEY = 'flowPointsRewardPeak';

export function mergeFlowRewardPeak(stored: unknown, earned: number): number {
  const previous = typeof stored === 'number' && Number.isFinite(stored) && stored >= 0 ? stored : 0;
  return Math.max(previous, Number.isFinite(earned) && earned >= 0 ? earned : 0);
}

export const earnedFlowAccents = (peak: number): readonly AccentThemeId[] =>
  FLOW_REWARDS.filter(reward => reward.min <= mergeFlowRewardPeak(null, peak)).map(reward => reward.accent);