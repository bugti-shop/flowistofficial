import { FLOW_LEVELS } from './flowPoints';
import { ACCENT_THEMES, type AccentThemeId } from '@/utils/accentThemes';
import { isFreeAccent } from '@/utils/freeFeatures';

/** Every level reached earns one theme color of the person's own choice; these are theme-only rewards, never Pro grants. */
export const FLOW_REWARD_PEAK_KEY = 'flowPointsRewardPeak';
export const FLOW_REWARD_PICKS_KEY = 'flowPointsRewardPicks';

export function mergeFlowRewardPeak(stored: unknown, earned: number): number {
  const previous = typeof stored === 'number' && Number.isFinite(stored) && stored >= 0 ? stored : 0;
  return Math.max(previous, Number.isFinite(earned) && earned >= 0 ? earned : 0);
}

/** How many levels the highest score ever reached covers; the first level counts from 0 points. */
export const flowLevelsReached = (peak: number): number => {
  const safe = mergeFlowRewardPeak(null, peak);
  return FLOW_LEVELS.filter(level => level.min <= safe).length;
};

/** Stored picks, cleaned: real paid accents only, each once, never more than there are levels. */
export function normalizeFlowPicks(stored: unknown): AccentThemeId[] {
  if (!Array.isArray(stored)) return [];
  const picks: AccentThemeId[] = [];
  for (const id of stored) {
    if (typeof id !== 'string' || isFreeAccent(id) || picks.includes(id as AccentThemeId)) continue;
    if (!ACCENT_THEMES.some(([theme]) => theme === id)) continue;
    picks.push(id as AccentThemeId);
    if (picks.length === FLOW_LEVELS.length) break;
  }
  return picks;
}

export const flowPicksLeft = (peak: number, picks: readonly string[]): number => Math.max(0, flowLevelsReached(peak) - picks.length);

/** Adds a color to the picks when a level's choice is still unused; null when nothing may be unlocked. */
export function pickFlowReward(peak: number, stored: unknown, accent: string): AccentThemeId[] | null {
  const picks = normalizeFlowPicks(stored);
  if (picks.includes(accent as AccentThemeId)) return picks;
  if (flowPicksLeft(peak, picks) < 1) return null;
  const next = normalizeFlowPicks([...picks, accent]);
  return next.length > picks.length ? next : null;
}
