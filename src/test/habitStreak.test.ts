import { describe, expect, it } from 'vitest';
import { habitStreak } from '@/utils/habitStreak';
import type { Habit } from '@/types/habit';
const base: Habit = { id: 'h', name: 'Water', emoji: '💧', color: '', frequency: 'daily', startDate: '2026-10-19', createdAt: '2026-10-19', updatedAt: '', currentStreak: 99, bestStreak: 0, isArchived: false, completions: [] };
describe('repeat-aware deterministic streaks', () => {
  it('does not count partial 5/8 or 6000/10000 as completed days', () => {
    expect(habitStreak({ ...base, goalType: 'amount', goalAmount: 8, completions: [{ date: '2026-10-23', amount: 5, completed: false }] }, new Date(2026, 9, 24)).current).toBe(0);
  });
  it('keeps yesterday streak while today is still incomplete', () => {
    expect(habitStreak({ ...base, completions: ['2026-10-22','2026-10-23'].map(date => ({ date, completed: true })) }, new Date(2026, 9, 24)).current).toBe(2);
  });
  it('skips unscheduled weekly weekdays and ignores duplicate dates', () => {
    expect(habitStreak({ ...base, frequency: 'weekly', weeklyDays: [1,3,5], completions: ['2026-10-19','2026-10-21','2026-10-23','2026-10-23'].map(date => ({ date, completed: true })) }, new Date(2026, 9, 24)).current).toBe(3);
  });
  it('counts monthly anchored occurrences rather than intervening days', () => {
    expect(habitStreak({ ...base, frequency: 'monthly', startDate: '2026-08-24', completions: ['2026-08-24','2026-09-24','2026-10-24'].map(date => ({ date, completed: true })) }, new Date(2026, 9, 24)).current).toBe(3);
  });
  it('does not turn freezes into invented completions', () => {
    expect(habitStreak({ ...base, completions: [{ date: '2026-10-22', completed: true }], freezeState: { freezesPerMonth: 2, freezesUsedThisMonth: 1, freezeMonth: '2026-10', frozenDates: ['2026-10-23'] } }, new Date(2026, 9, 24)).current).toBe(1);
  });
});