import type { TodoItem } from '@/types/note';
import { getTaskCreationDate } from './taskCreationDate';
const deleted = (t: TodoItem) => !!(t as TodoItem & { deletedAt?: unknown }).deletedAt;

export const deadlineBadgeCount = (tasks: TodoItem[]) => tasks.filter(t =>
  !t.completed && !deleted(t) && !!t.deadline && Number.isFinite(new Date(t.deadline).getTime()) &&
  (!t.repeatType || t.repeatType === 'none') && !t.advancedRepeat
).length;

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