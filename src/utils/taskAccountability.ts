import type { TodoItem } from '@/types/note';
import { getTaskCreationDate } from './taskCreationDate';
const deleted = (t: TodoItem) => !!(t as TodoItem & { deletedAt?: unknown }).deletedAt;

export interface LauncherBadgeUpdate { at: number; count: number }

const hasBadgeReminder = (task: TodoItem) =>
  !!task.reminderTime || !!task.multiReminder || !!(task as TodoItem & { reminders?: unknown[] }).reminders?.length;
const badgeEligible = (task: TodoItem) =>
  !task.completed && !deleted(task) && task.priority === 'high' && hasBadgeReminder(task);
const repeats = (task: TodoItem) => !!task.repeatType && task.repeatType !== 'none';
const nextRepeatTime = (task: TodoItem): number | null => {
  if (!repeats(task)) return null;
  const value = task.dueDate ?? task.reminderTime;
  if (!value) return null;
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : null;
};

/** A future repeat does not become due merely because its next row was created. */
export const isLauncherBadgeTask = (task: TodoItem, now = new Date()) => {
  if (!badgeEligible(task)) return false;
  const occurrence = nextRepeatTime(task);
  return occurrence === null || occurrence <= now.getTime();
};

/** Launcher badge: currently due, unfinished High-priority tasks with reminders. */
export const deadlineBadgeCount = (tasks: TodoItem[], now = new Date()) =>
  tasks.filter(task => isLauncherBadgeTask(task, now)).length;

/** Absolute counts for future occurrences; Android can restore these while the app is closed. */
export const launcherBadgeSchedule = (tasks: TodoItem[], now = new Date()): LauncherBadgeUpdate[] => {
  const starts = new Set<number>();
  tasks.forEach(task => {
    if (!badgeEligible(task)) return;
    const at = nextRepeatTime(task);
    if (at !== null && at > now.getTime()) starts.add(at);
  });
  return [...starts].sort((a, b) => a - b).map(at => ({
    at,
    count: deadlineBadgeCount(tasks, new Date(at)),
  }));
};

export const earlyDeadlineTime = (task: TodoItem): Date | null => {
  if (task.completed || deleted(task) || !task.deadline) return null;
  const deadline = new Date(task.deadline).getTime();
  return Number.isFinite(deadline) ? new Date(deadline - 2 * 60 * 60 * 1000) : null;
};

export const taskAgeDays = (task: TodoItem, now = Date.now()) => {
  if (task.completed || deleted(task)) return 0;
  const anchor = getTaskCreationDate(task);
  if (!anchor) return 0;
  const time = new Date(anchor).getTime();
  return Number.isFinite(time) ? Math.max(0, Math.floor((now - time) / 86400000)) : 0;
};