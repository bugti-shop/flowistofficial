import { describe, expect, it } from 'vitest';
import { ALL_JOURNEYS, getJourneyMilestoneProgress } from '@/utils/virtualJourneyStorage';

describe('longer Virtual Journey milestones', () => {
  it('adds a 180-task world journey with nine ordered milestones', () => {
    const journey = ALL_JOURNEYS.find(item => item.id === 'around_world');
    expect(journey).toBeDefined();
    expect(journey!.totalTasks).toBe(180);
    expect(journey!.milestones).toHaveLength(9);
    expect(journey!.milestones.at(-1)!.tasksRequired).toBe(180);
    expect(journey!.milestones.every((milestone, index, all) => index === 0 || milestone.tasksRequired > all[index - 1].tasksRequired)).toBe(true);
  });

  it('counts only the tasks remaining in the current milestone', () => {
    const journey = ALL_JOURNEYS.find(item => item.id === 'around_world')!;
    expect(getJourneyMilestoneProgress(journey, 1, 6)).toEqual({ completed: 6, target: 16, remaining: 10, percent: 37.5 });
    expect(getJourneyMilestoneProgress(journey, 1, 99)).toEqual({ completed: 16, target: 16, remaining: 0, percent: 100 });
  });
});
