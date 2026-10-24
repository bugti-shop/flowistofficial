import { describe, it, expect } from 'vitest';
import type { Habit } from '@/types/habit';
import { detectHabitEmoji, habitQuantityGoal, setHabitQuantity } from '@/utils/habitGoal';
import { isHabitDueOnDate, getNextDueDate } from '@/utils/habitScheduler';
import { format } from 'date-fns';
const base: Habit = { id: 'h', name: 'Drink 8 Glasses of Water', emoji: '', color: '', frequency: 'daily', goalType: 'amount', goalAmount: 8, goalUnit: 'Glass', completions: [], currentStreak: 0, bestStreak: 0, isArchived: false, createdAt: '2026-10-23', updatedAt: '' };
const date = new Date(2026, 9, 23);
describe('habit quantity confirmation', () => {
  it('keeps progress unchanged until a confirmed quantity is supplied', () => {
    expect(habitQuantityGoal(base, date)?.current).toBe(0);
    expect(setHabitQuantity(base, date, NaN)).toBeUndefined();
    expect(base.completions).toEqual([]);
  });
  it('records 2 of 8 glasses as partial and 8 as completed', () => {
    const partial = setHabitQuantity(base, date, 2);
    expect(partial?.completions[0]).toMatchObject({ amount: 2, completed: false });
    expect(setHabitQuantity(base, date, 8)?.completions[0]).toMatchObject({ amount: 8, completed: true, status: 'done' });
  });
  it('preserves fractional quantities, another day and the reflection with one record per date', () => {
    const original = { ...base, completions: [{ date: '2026-10-22', amount: 4, completed: false }, { date: '2026-10-23', amount: 1, completed: false, note: 'Morning' }] };
    const updated = setHabitQuantity(original, date, 1.5);
    expect(updated?.completions).toEqual([{ date: '2026-10-22', amount: 4, completed: false }, { date: '2026-10-23', amount: 1.5, completed: false, status: undefined, note: 'Morning' }]);
  });
  it('detects an emoji from water and meditation titles', () => {
    expect(detectHabitEmoji('Drink 8 glasses of water')).toBe('💧');
    expect(detectHabitEmoji('Meditate for 10 minutes')).toBe('🧘');
  });
  it('never replaces a user-selected emoji', () => { expect(detectHabitEmoji('Drink water', '🍌')).toBe('🍌'); });
  it('uses an explicit emoji in the title before keyword detection', () => { expect(detectHabitEmoji('Drink water 🥤')).toBe('🥤'); });
});
describe('period-aware goal ring progress', () => {
  const twoDays: Habit = { ...base, completions: [
    { date: '2026-10-22', amount: 6, completed: false },
    { date: '2026-10-23', amount: 6, completed: false }] };
  it('a Total goal accumulates every recorded day toward the target', () => {
    const total: Habit = { ...twoDays, goalAmount: 20, goalSettings: { period: 'total' } };
    expect(habitQuantityGoal(total, date)?.current).toBe(12);
  });
  it('an explicit daily goal counts only the selected date', () => {
    const daily: Habit = { ...twoDays, goalAmount: 20, goalSettings: { period: 'daily' } };
    expect(habitQuantityGoal(daily, date)?.current).toBe(6);
  });
  it('a weekly repeat sums the whole week and a monthly repeat the whole month', () => {
    const weekly: Habit = { ...twoDays, goalAmount: 20, frequency: 'weekly' };
    expect(habitQuantityGoal(weekly, date)?.current).toBe(12);
    const monthly: Habit = { ...twoDays, goalAmount: 20, frequency: 'monthly',
      completions: [...twoDays.completions, { date: '2026-09-30', amount: 9, completed: false }] };
    expect(habitQuantityGoal(monthly, date)?.current).toBe(12);
  });
  it('a legacy daily habit without a saved period stays per-day', () => {
    expect(habitQuantityGoal({ ...twoDays, goalAmount: 20 }, date)?.current).toBe(6);
  });
});
describe('habit calendar repeats', () => {
  it('supports Daily and Weekly without changing stored weekday choices', () => {
    expect(isHabitDueOnDate(base, date)).toBe(true);
    expect(isHabitDueOnDate({ ...base, frequency: 'weekly', weeklyDays: [5] }, date)).toBe(true);
    // A non-today Saturday avoids the scheduler's intentional one-day make-up rule.
    expect(isHabitDueOnDate({ ...base, frequency: 'weekly', weeklyDays: [5] }, new Date(2026,9,31))).toBe(false);
  });
  it('Monthly repeats anchor the original date and handle February without drifting in March', () => {
    const h = { ...base, frequency: 'monthly' as const, startDate: '2026-01-31' };
    expect(isHabitDueOnDate(h, new Date(2026,1,28))).toBe(true);
    expect(isHabitDueOnDate(h, new Date(2026,2,28))).toBe(false);
    expect(format(getNextDueDate(h, new Date(2026,2,1)), 'yyyy-MM-dd')).toBe('2026-03-31');
  });
  it('Yearly repeats retain February 29 on leap years', () => {
    const h = { ...base, frequency: 'yearly' as const, startDate: '2024-02-29' };
    expect(isHabitDueOnDate(h, new Date(2026,1,28))).toBe(true);
    expect(format(getNextDueDate(h, new Date(2028,0,1)), 'yyyy-MM-dd')).toBe('2028-02-29');
  });
});