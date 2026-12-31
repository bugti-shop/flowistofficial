import { describe, expect, it } from 'vitest';
import { flowLevelsReached, flowPicksLeft, mergeFlowRewardPeak, normalizeFlowPicks, pickFlowReward } from '@/lib/flowRewards';
import { computeFlow, DEFAULT_FLOW_SETTINGS, FLOW_LEVELS } from '@/lib/flowPoints';
import { isAvailableAccent, isFreeFeature, isFreeWidget } from '@/utils/freeFeatures';

describe('Flow level theme rewards chosen by the person', () => {
  it('gives one color choice for each level reached', () => {
    expect(FLOW_LEVELS.map(level => flowLevelsReached(level.min))).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(flowLevelsReached(149)).toBe(1);
    expect(flowPicksLeft(0, [])).toBe(1);
    expect(flowPicksLeft(150, ['violet'])).toBe(1);
    expect(flowPicksLeft(50000, [])).toBe(8);
  });
  it('unlocks whichever color is tapped first, and no second one on the same level', () => {
    const first = pickFlowReward(0, [], 'violet');
    expect(first).toEqual(['violet']);
    expect(pickFlowReward(0, first, 'gold')).toBeNull();
    expect(pickFlowReward(149, first, 'gold')).toBeNull();
  });
  it('lets the next level unlock one more color of their choice', () => {
    expect(pickFlowReward(150, ['violet'], 'gold')).toEqual(['violet', 'gold']);
    expect(pickFlowReward(150, ['violet', 'gold'], 'mint')).toBeNull();
    expect(pickFlowReward(500, ['violet', 'gold'], 'mint')).toEqual(['violet', 'gold', 'mint']);
  });
  it('tapping an already unlocked color uses no choice', () => {
    expect(pickFlowReward(0, ['violet'], 'violet')).toEqual(['violet']);
    expect(flowPicksLeft(150, pickFlowReward(150, ['violet'], 'violet')!)).toBe(1);
  });
  it('never spends a choice on a color that is already free or does not exist', () => {
    expect(pickFlowReward(0, [], 'mocha')).toBeNull();
    expect(pickFlowReward(0, [], 'crimson')).toBeNull();
    expect(pickFlowReward(0, [], 'not-a-color')).toBeNull();
    expect(normalizeFlowPicks(['violet', 'violet', 'mocha', 7, 'nope', 'gold'])).toEqual(['violet', 'gold']);
    expect(normalizeFlowPicks('violet')).toEqual([]);
  });
  it('never removes unlocked colors after penalties or switching points off', () => {
    const peak = mergeFlowRewardPeak(2500, 499);
    expect(peak).toBe(2500);
    expect(flowLevelsReached(peak)).toBe(4);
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
    expect(flowLevelsReached(summary.peakPoints)).toBe(3);
  });
  it('ignores invalid persisted peaks', () => {
    for (const invalid of [null, '50000', -1, NaN, Infinity, {}]) expect(mergeFlowRewardPeak(invalid, 500)).toBe(500);
  });
  it('frees unlocked themes only, not other accents or Pro features', () => {
    expect(isAvailableAccent('gold', ['gold'])).toBe(true);
    expect(isAvailableAccent('black', ['gold'])).toBe(false);
    expect(isAvailableAccent('mocha', [])).toBe(true);
    expect(isFreeFeature('task_history')).toBe(false);
    expect(isFreeFeature('deadline_countdown')).toBe(false);
    expect(isFreeWidget('single-habit')).toBe(false);
  });
});
