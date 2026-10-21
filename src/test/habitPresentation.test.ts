import { describe, expect, it } from 'vitest';
import { habitPresentation } from '@/utils/habitPresentation';

describe('habit title goal separation', () => {
  it('extracts the requested water goal without changing saved input', () => {
    const habit = { name: 'Drink 8 Glasses of Water daily', frequency: 'daily' as const };
    expect(habitPresentation(habit)).toEqual({ title: 'Drink Water', goal: 'Aim for 8 glasses a day' });
    expect(habit.name).toBe('Drink 8 Glasses of Water daily');
  });
  it('preserves numbers that are not recognized goals', () => {
    expect(habitPresentation({ name: 'Learn Chapter 8', frequency: 'daily' }).title).toBe('Learn Chapter 8');
  });
  it('separates quantified reading and weekly cadence', () => {
    expect(habitPresentation({ name: 'Read 20 pages daily', frequency: 'daily' })).toEqual({ title: 'Read', goal: 'Aim for 20 pages a day' });
    expect(habitPresentation({ name: 'Walk 5 km weekly', frequency: 'weekly' })).toEqual({ title: 'Walk', goal: 'Aim for 5 km a week' });
  });
});