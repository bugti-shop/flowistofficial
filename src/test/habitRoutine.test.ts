import { describe, it, expect } from 'vitest';
import { routineForHour, habitInRoutine, habitFocusMinutes, habitHeatmap } from '@/utils/habitRoutine';
import type { Habit } from '@/types/habit';

const base = (p: Partial<Habit> = {}): Habit => ({
  id: 'h', name: 'Water', emoji: '💧', color: '#00f', frequency: 'daily',
  completions: [], currentStreak: 0, bestStreak: 0, isArchived: false,
  createdAt: '2026-01-01', updatedAt: '2026-01-01', ...p,
});

describe('habit routine', () => {
  it('6 AM to 12 PM is morning', () => {
    expect(routineForHour(6)).toBe('morning');
    expect(routineForHour(11)).toBe('morning');
    expect(routineForHour(12)).toBe('afternoon');
    expect(routineForHour(20)).toBe('evening');
  });
  it('evening habits are hidden from morning, anytime habits show everywhere', () => {
    expect(habitInRoutine(base({ timeOfDay: 'evening' }), 'morning')).toBe(false);
    expect(habitInRoutine(base(), 'morning')).toBe(true);
  });
  it('"Read 30 mins" gets a 30 minute focus session', () => {
    expect(habitFocusMinutes(base({ name: 'Read 30 mins' }))).toBe(30);
    expect(habitFocusMinutes(base({ name: 'Water' }))).toBeNull();
  });
  it('counter dot opacity follows target percentage', () => {
    const h = base({ goalType: 'amount', goalAmount: 8, completions: [{ date: '2026-10-11', completed: false, amount: 4 }] });
    const dots = habitHeatmap(h, new Date(2026, 9, 11));
    expect(dots).toHaveLength(14);
    expect(dots[13]).toMatchObject({ date: '2026-10-11', state: 'partial', level: 0.5 });
    expect(dots[0].state).toBe('missed');
  });
});
