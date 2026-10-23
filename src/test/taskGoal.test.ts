import { describe, it, expect } from 'vitest';
import { normalizeTaskGoal, taskGoalProgress } from '@/utils/taskGoal';

describe('task quantity goals', () => {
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