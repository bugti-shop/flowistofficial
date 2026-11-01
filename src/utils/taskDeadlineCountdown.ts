import { addMonths, addYears, differenceInCalendarDays, differenceInMonths, differenceInYears } from 'date-fns';

export type DeadlineCountdownView = 'auto' | 'hours' | 'days' | 'months' | 'years';
export const DEADLINE_DAY_MS = 86_400_000;

export const getTaskDeadline = (deadline: Date | string | number | undefined): Date | null => {
  if (deadline === undefined || deadline === '') return null;
  const date = new Date(deadline);
  return Number.isFinite(date.getTime()) ? date : null;
};

const calendarAmount = (start: Date, end: Date, years: boolean): number => {
  const whole = years ? differenceInYears(end, start) : differenceInMonths(end, start);
  const anchor = years ? addYears(start, whole) : addMonths(start, whole);
  const next = years ? addYears(start, whole + 1) : addMonths(start, whole + 1);
  return whole + (end.getTime() - anchor.getTime()) / (next.getTime() - anchor.getTime());
};

/** Original creation day is the anchor; old tasks without it have no invented start. */
export const taskDaysPassed = (createdAt: Date | string | number | undefined, now: Date): number | null => {
  const start = getTaskDeadline(createdAt);
  if (!start || !Number.isFinite(now.getTime())) return null;
  return Math.max(0, differenceInCalendarDays(now, start));
};

export const taskDeadlineCountdown = (deadline: Date, now: Date, view: DeadlineCountdownView = 'auto') => {
  const delta = deadline.getTime() - now.getTime();
  const remaining = Math.abs(delta);
  const overdue = delta < 0;
  const reached = delta === 0;
  const seconds = Math.floor(remaining / 1000);
  const hours = Math.floor(seconds / 3600);
  const clock = `${hours.toString().padStart(2, '0')}:${Math.floor(seconds / 60 % 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
  const resolvedView = view === 'auto' ? (remaining < DEADLINE_DAY_MS ? 'hours' : 'days') : view;
  const start = overdue ? deadline : now;
  const end = overdue ? now : deadline;
  const amount = resolvedView === 'months' ? calendarAmount(start, end, false)
    : resolvedView === 'years' ? calendarAmount(start, end, true)
    : Math.floor(remaining / DEADLINE_DAY_MS);
  return { overdue, reached, resolvedView, clock, amount, remaining };
};