import { addDays, addHours, addMonths, addYears, startOfDay } from 'date-fns';
import type { TodoItem } from '@/types/note';
import { getTaskCreationDate } from './taskCreationDate';

export type PressureWindow = { start: number; end: number; basis: 'Deadline' | 'Daily' | 'Weekly' | 'Repeat' };
const validTime = (value: Date | string | undefined) => {
  const time = value ? new Date(value).getTime() : NaN;
  return Number.isFinite(time) ? time : null;
};
export const isOpenPressureTask = (task: TodoItem) => !task.completed &&
  !(task as TodoItem & { deletedAt?: unknown; isDeleted?: boolean }).deletedAt &&
  !(task as TodoItem & { isDeleted?: boolean }).isDeleted;

/** Display windows only; never change deadlines or fabricate a completion. */
export const taskPressureWindow = (task: TodoItem, now = Date.now()): PressureWindow | null => {
  if (!isOpenPressureTask(task)) return null;
  const deadline = validTime(task.deadline);
  if (deadline !== null) {
    const created = validTime(getTaskCreationDate(task) ?? undefined);
    const start = created !== null && created < deadline ? created : startOfDay(new Date(deadline)).getTime();
    return { start, end: Math.max(start + 1, deadline), basis: 'Deadline' };
  }
  const repeat = task.advancedRepeat?.frequency ?? task.repeatType;
  if (!repeat || repeat === 'none') return null;
  const occurrence = new Date(validTime(task.dueDate) ?? now);
  const interval = Math.max(1, task.advancedRepeat?.interval ?? 1);
  const end = addDays(startOfDay(occurrence), 1);
  if (repeat === 'hourly') return { start: occurrence.getTime(), end: addHours(occurrence, interval).getTime(), basis: 'Repeat' };
  const start = repeat === 'weekly' ? addDays(end, -7 * interval)
    : repeat === 'monthly' ? addMonths(end, -interval)
    : repeat === 'yearly' ? addYears(end, -interval) : addDays(end, -interval);
  return { start: start.getTime(), end: end.getTime(), basis: repeat === 'weekly' ? 'Weekly' : repeat === 'daily' ? 'Daily' : 'Repeat' };
};
export const pressureState = (window: PressureWindow, now = Date.now()) => {
  const elapsed = Math.min(100, Math.max(0, Math.floor((now - window.start) / Math.max(1, window.end - window.start) * 100)));
  return { elapsed, remaining: 100 - elapsed, tone: elapsed >= 75 ? 'danger' : elapsed >= 50 ? 'warning' : 'safe',
    label: now >= window.end ? `${window.basis} · Overdue` : `${window.basis} · ${elapsed}% of time used` } as const;
};
export const toughLoveAlert = (task: TodoItem, now = Date.now()) => {
  if (!task.toughLove) return null;
  const window = taskPressureWindow(task, now);
  if (!window) return null;
  const at = window.start + (window.end - window.start) * .75;
  return { at: new Date(at), body: `${task.text} — 75% of your time is gone. Start one small step now.` };
};
export const morningDebtTasks = (tasks: TodoItem[], now = Date.now()) => tasks.filter(task => {
  if (!task.toughLove || !isOpenPressureTask(task)) return false;
  const end = taskPressureWindow(task, now)?.end;
  const created = validTime(getTaskCreationDate(task) ?? undefined);
  return end !== undefined ? end <= startOfDay(new Date(now)).getTime()
    : created !== null && created < startOfDay(new Date(now)).getTime();
});