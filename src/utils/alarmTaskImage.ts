import type { TodoItem } from '@/types/note';
import { loadTodoItems, resolveTaskMediaUrl } from '@/utils/todoItemsStorage';

export const alarmTaskId = (key: string): string | null => {
  if (key.startsWith('note-') || key.startsWith('habit-') || key === 'test-alarm') return null;
  return key.replace(/^(task-|extra-)/, '');
};

export const resolveAlarmTaskImage = async (key: string): Promise<string> => {
  const id = alarmTaskId(key);
  if (!id) return '';
  const tasks = await loadTodoItems();
  const task: TodoItem | undefined = tasks.find(item => item.id === id || (key.startsWith('extra-') && key.startsWith(`extra-${item.id}-`)));
  if (!task?.imageUrl) return '';
  return resolveTaskMediaUrl(task.imageUrl);
};
