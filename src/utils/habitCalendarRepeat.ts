import { addMonths, addYears, differenceInCalendarMonths, differenceInCalendarYears, isValid, parseISO, startOfDay } from 'date-fns';
import type { Habit } from '@/types/habit';

export function calendarHabitDate(habit: Habit, ref: Date): Date {
  const parsed = parseISO(habit.startDate || habit.createdAt);
  const anchor = isValid(parsed) ? startOfDay(parsed) : startOfDay(ref);
  const offset = habit.frequency === 'yearly' ? differenceInCalendarYears(ref, anchor) : differenceInCalendarMonths(ref, anchor);
  return habit.frequency === 'yearly' ? addYears(anchor, Math.max(0, offset)) : addMonths(anchor, Math.max(0, offset));
}

export function nextCalendarHabitDate(habit: Habit, ref: Date): Date {
  const candidate = calendarHabitDate(habit, ref);
  if (candidate >= startOfDay(ref)) return candidate;
  const nextPeriod = habit.frequency === 'yearly' ? addYears(ref, 1) : addMonths(ref, 1);
  return calendarHabitDate(habit, nextPeriod);
}