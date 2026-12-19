import type { TodoItem } from '@/types/note';
import { loadTodoItems, resolveTaskMediaUrl } from '@/utils/todoItemsStorage';
import { squareAlarmImage } from '@/utils/alarmImageCrop';

export const alarmTaskId = (key: string): string | null => {
  if (key.startsWith('note-') || key.startsWith('habit-') || key === 'test-alarm') return null;
  return key.replace(/^(task-|extra-)/, '');
};

// Cropping is the slow part; reuse it until the picture itself changes.
const squareCache = new Map<string, { original: string; square: string }>();

export const resolveAlarmTaskImage = async (key: string): Promise<string> => {
  const id = alarmTaskId(key);
  if (!id) return '';
  const tasks = await loadTodoItems();
  const task: TodoItem | undefined = tasks.find(item => item.id === id || (key.startsWith('extra-') && key.startsWith(`extra-${item.id}-`)));
  if (!task?.imageUrl) return '';
  const original = await resolveTaskMediaUrl(task.imageUrl);
  if (!original) return '';
  const cached = squareCache.get(task.imageUrl);
  if (cached && cached.original === original) return cached.square;
  const square = await squareAlarmImage(original);
  if (squareCache.size >= 8) squareCache.delete(squareCache.keys().next().value);
  squareCache.set(task.imageUrl, { original, square });
  return square;
};
