import type { TodoItem } from '@/types/note';
import { getTaskDeadline } from './taskDeadlineCountdown';

/** User-selected display anchor is independent of the original audit timestamp. */
export const getTaskCreationDate = (task: Pick<TodoItem, 'createdAt' | 'customCreatedAt'>): Date | null =>
  getTaskDeadline(task.customCreatedAt) ?? getTaskDeadline(task.createdAt);

export const parseCustomTaskCreation = (value: string): Date | null => {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  const [day] = value.split('T');
  const actual = `${date.getFullYear().toString().padStart(4, '0')}-${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')}`;
  return day === actual ? date : null;
};