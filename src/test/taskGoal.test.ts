import { describe, it, expect } from 'vitest';
import { normalizeTaskGoal, taskGoalProgress, recordTaskGoalQuantity } from '@/utils/taskGoal';

describe('task quantity goals', () => {
  it('records only the entered quantity even for complete checking mode', () => {
    expect(recordTaskGoalQuantity({ current: 2, target: 10, unit: 'Kilometer', period: 'daily', checking: 'complete' }, 3))
      .toEqual({ current: 5, target: 10, unit: 'Kilometer', period: 'daily', checking: 'complete' });
  });
  it('rejects empty, negative and nonfinite quantity updates', () => {
    for (const amount of [0, -1, NaN, Infinity]) expect(recordTaskGoalQuantity({ current: 2, target: 10 }, amount)).toBeUndefined();
  });
  it('retains the user-set 2/3 amount and corresponding progress', () => {
    const goal = normalizeTaskGoal(2, 3);
    expect(goal).toEqual({ current: 2, target: 3 });
    expect(taskGoalProgress({ current: 2, target: 3 })).toBeCloseTo(2 / 3);
  });
  it('retains the user-set 5/8 amount and corresponding progress', () => {
    expect(normalizeTaskGoal(5, 8)).toEqual({ current: 5, target: 8 });
    expect(taskGoalProgress({ current: 5, target: 8 })).toBe(0.625);
  });
  it('rejects invalid amounts and zero targets', () => {
    expect(normalizeTaskGoal(-1, 8)).toBeUndefined();
    expect(normalizeTaskGoal(2, 0)).toBeUndefined();
    expect(normalizeTaskGoal(NaN, 8)).toBeUndefined();
  });
  it('preserves over-target quantities while capping the visual progress', () => {
    expect(normalizeTaskGoal(9, 8)).toEqual({ current: 9, target: 8 });
    expect(taskGoalProgress({ current: 9, target: 8 })).toBe(1);
  });
});