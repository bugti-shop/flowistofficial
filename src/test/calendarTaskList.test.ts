import { describe, it, expect } from 'vitest';
import { calendarTaskList } from '@/utils/calendarTaskList';
import type { TodoItem } from '@/types/note';

describe('all tasks in Calendar', () => {
  const tasks: TodoItem[] = [
    { id: 'unfiled', text: 'Unscheduled', completed: false },
    { id: 'future', text: 'Future', completed: false, folderId: 'work', dueDate: new Date(2027, 1, 1) },
    { id: 'today', text: 'Today', completed: true, dueDate: new Date(2026, 10, 16) },
  ];
  it('includes all three tasks regardless of folder/date with selected-day tasks first', () => {
    expect(calendarTaskList(tasks, new Date(2026, 10, 16), 'all').map(t => t.id)).toEqual(['today', 'unfiled', 'future']);
  });
  it('honors explicit completion filtering without excluding unscheduled tasks', () => {
    expect(calendarTaskList(tasks, new Date(2026, 10, 16), 'pending').map(t => t.id)).toEqual(['unfiled', 'future']);
  });
});