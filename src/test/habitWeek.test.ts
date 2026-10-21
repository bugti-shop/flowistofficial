import { describe, expect, it } from 'vitest';
import { habitFrequencyFields, habitWeekDates, toggleHabitWeekDay } from '@/utils/habitWeek';
import type { Habit } from '@/types/habit';

const habit: Habit = { id: 'h', name: 'Water', emoji: '💧', color: '', frequency: 'daily', completions: [], currentStreak: 0, bestStreak: 0, isArchived: false, createdAt: '', updatedAt: '' };
describe('weekly habit checklist', () => {
  it('shows Monday to Sunday for the selected week', () => {
    expect(habitWeekDates(new Date(2026, 9, 13)).map(d => d.getDate())).toEqual([12, 13, 14, 15, 16, 17, 18]);
  });
  it('saves 3 days/week without all seven weekdays overriding the quota', () => {
    expect(habitFrequencyFields('weekly', 3, [0,1,2,3,4,5,6], 'count', 2)).toMatchObject({ weeklyCount: 3, weeklyDays: undefined });
  });
  it('supports every weekly target from 1 through 7', () => {
    expect([1,2,3,4,5,6,7].map(n => habitFrequencyFields('weekly', n, [], 'count', 2).weeklyCount)).toEqual([1,2,3,4,5,6,7]);
  });
  it('preserves explicitly selected legacy weekdays', () => {
    expect(habitFrequencyFields('weekly', 2, [1,3], 'specific', 2)).toMatchObject({ weeklyDays: [1,3], weeklyCount: undefined });
  });
  it('checks and unchecks only the tapped date while keeping another date intact', () => {
    const original = { ...habit, completions: [{ date: '2026-10-12', completed: true }] };
    const checked = toggleHabitWeekDay(original, new Date(2026, 9, 13));
    expect(checked.completions.filter(c => c.completed).map(c => c.date)).toEqual(['2026-10-12', '2026-10-13']);
    expect(toggleHabitWeekDay(checked, new Date(2026, 9, 13)).completions).toEqual(original.completions);
  });
  it('8 glasses takes eight increments before the day is done', () => {
    let counter: Habit = { ...habit, goalType: 'amount', goalAmount: 8 };
    for (let i = 0; i < 7; i++) counter = toggleHabitWeekDay(counter, new Date(2026, 9, 13));
    expect(counter.completions[0]).toMatchObject({ amount: 7, completed: false });
    counter = toggleHabitWeekDay(counter, new Date(2026, 9, 13));
    expect(counter.completions[0]).toMatchObject({ amount: 8, completed: true });
  });
});
