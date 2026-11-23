import type { TodoItem } from '@/types/note';
import type { Habit } from '@/types/habit';
export type BlurSection = 'tasks' | 'habits';
export type BlurSession = { ids: string[]; date: string };
export const remainingBlurIds = (session: BlurSession | null, section: BlurSection, tasks: TodoItem[], habits: Habit[]): string[] => {
  if (!session) return [];
  return session.ids.filter(id => section === 'tasks'
    ? tasks.some(t => t.id === id && !t.completed)
    : habits.some(h => h.id === id && !h.isArchived && !h.completions.some(c => c.date === session.date && c.completed)));
};
export const openSectionBlur = (section: BlurSection) => {
  // Let the source menu finish dismissing before opening a separate modal.
  window.setTimeout(() => window.dispatchEvent(new CustomEvent('openSectionBlur', { detail: section })), 150);
};