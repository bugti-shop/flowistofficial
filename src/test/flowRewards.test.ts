import { describe, expect, it } from 'vitest';
import { earnedFlowAccents, FLOW_REWARDS, mergeFlowRewardPeak } from '@/lib/flowRewards';
import { ACCENT_THEMES } from '@/utils/accentThemes';
import { computeFlow, DEFAULT_FLOW_SETTINGS } from '@/lib/flowPoints';
import { isAvailableAccent, isFreeFeature, isFreeWidget } from '@/utils/freeFeatures';

describe('permanent Flow level theme rewards', () => {
  it('gives one distinct existing paid accent at each of the eight levels', () => {
    expect(FLOW_REWARDS.map(r => r.min)).toEqual([0, 500, 2500, 5000, 7500, 10000, 20000, 50000]);
    expect(new Set(FLOW_REWARDS.map(r => r.accent)).size).toBe(8);
    for (const reward of FLOW_REWARDS) {
      expect(ACCENT_THEMES.some(([id]) => id === reward.accent)).toBe(true);
      expect(earnedFlowAccents(reward.min)).toContain(reward.accent);
      if (reward.min > 0) expect(earnedFlowAccents(reward.min - 1)).not.toContain(reward.accent);
    }
    expect(earnedFlowAccents(0)).toEqual(['sky-blue']);
    expect(earnedFlowAccents(50000)).toHaveLength(8);
  });
  it('never removes earned colors after penalties or switching points off', () => {
    const peak = mergeFlowRewardPeak(2500, 499);
    expect(peak).toBe(2500);
    expect(earnedFlowAccents(peak)).toEqual(['sky-blue', 'mint', 'teal']);
    expect(mergeFlowRewardPeak(peak, 0)).toBe(2500);
    expect(mergeFlowRewardPeak(peak, 5000)).toBe(5000);
  });
  it('recovers a past achieved level from the ledger even after points dropped', () => {
    const summary = computeFlow({
      '2026-12-29': { added: 500, features: 0, done: 0, onTime: 0, overdue: 0, goal: 0, off: false },
      '2026-12-30': { added: 0, features: 0, done: 0, onTime: 0, overdue: 1, goal: 0, off: false },
    }, { ...DEFAULT_FLOW_SETTINGS, dailyGoal: 0, weeklyGoal: 0 }, new Date(2026, 11, 30));
    expect(summary.points).toBe(498);
    expect(summary.peakPoints).toBe(500);
    expect(earnedFlowAccents(summary.peakPoints)).toContain('mint');
  });
  it('ignores invalid persisted peaks', () => {
    for (const invalid of [null, '50000', -1, NaN, Infinity, {}]) expect(mergeFlowRewardPeak(invalid, 500)).toBe(500);
  });
  it('frees earned themes only, not other accents or Pro features', () => {
    const earned = earnedFlowAccents(50000);
    expect(isAvailableAccent('gold', earned)).toBe(true);
    expect(isAvailableAccent('black', earned)).toBe(false);
    expect(isAvailableAccent('mocha', [])).toBe(true);
    expect(isFreeFeature('task_history')).toBe(false);
    expect(isFreeFeature('deadline_countdown')).toBe(false);
    expect(isFreeWidget('single-habit')).toBe(false);
  });
});