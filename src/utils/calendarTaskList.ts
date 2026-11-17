import type { TodoItem } from '@/types/note';
import { isSameDay } from 'date-fns';

/** Calendar keeps every task accessible; selected-day tasks sort first. */
export const calendarTaskList = (tasks: TodoItem[], date: Date, status: 'all' | 'pending' | 'completed') =>
  tasks.filter(task => status === 'all' || (status === 'completed' ? task.completed : !task.completed))
    .sort((a, b) => Number(!!b.dueDate && isSameDay(new Date(b.dueDate), date)) - Number(!!a.dueDate && isSameDay(new Date(a.dueDate), date)));