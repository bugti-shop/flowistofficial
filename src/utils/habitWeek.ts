import { addDays, format, startOfWeek } from 'date-fns';
import type { Habit, HabitFrequencyType } from '@/types/habit';

export const habitWeekDates = (date: Date): Date[] => {
  const monday = startOfWeek(date, { weekStartsOn: 1 });
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
};

export const habitFrequencyFields = (
  frequency: HabitFrequencyType, weeklyCount: number, weeklyDays: number[],
  mode: 'count' | 'specific', intervalDays: number,
): Pick<Habit, 'frequency' | 'weeklyDays' | 'weeklyCount' | 'intervalDays'> => ({
  frequency,
  weeklyDays: frequency === 'weekly' && mode === 'specific' ? weeklyDays : undefined,
  weeklyCount: frequency === 'weekly' && mode === 'count'
    ? Math.max(1, Math.min(7, Math.round(weeklyCount) || 1)) : undefined,
  intervalDays: frequency === 'interval' ? intervalDays : undefined,
});

/** Each cell edits its own date; counters increment until reached, then reset. */
export const toggleHabitWeekDay = (habit: Habit, date: Date): Habit => {
  const key = format(date, 'yyyy-MM-dd');
  const record = habit.completions.find(c => c.date === key);
  const completions = habit.completions.filter(c => c.date !== key);
  if (!record?.completed && record?.status !== 'done') {
    const counter = habit.goalType === 'amount' && (habit.goalAmount ?? 0) > 0;
    const amount = counter ? (record?.amount ?? 0) + 1 : undefined;
    const completed = !counter || (amount ?? 0) >= (habit.goalAmount ?? 1);
    completions.push({ date: key, completed, status: completed ? 'done' : undefined, amount, note: record?.note });
  } else if (record.note) {
    completions.push({ date: key, completed: false, note: record.note });
  }
  return { ...habit, completions, updatedAt: new Date().toISOString() };
};
