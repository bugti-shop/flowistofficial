import type { TodoItem } from '@/types/note';

/** Offline suggestions are editable starting points, never claimed as AI plans. */
export function suggestMicroSteps(title: string): string[] {
  if (/write|essay|assignment|report|likh/i.test(title)) return ['Open the document or notebook', 'Write one rough sentence', 'Work on the next paragraph for 2 minutes'];
  if (/study|read|learn|revise|parh/i.test(title)) return ['Open the book or study material', 'Read one paragraph', 'Write down one thing you learned'];
  if (/gym|run|walk|exercise|workout/i.test(title)) return ['Put on your shoes', 'Start with 2 minutes of movement', 'Choose your next small exercise'];
  if (/clean|tidy|organize/i.test(title)) return ['Choose one small area', 'Put away three items', 'Continue for 2 minutes'];
  if (/groc|shop|buy/i.test(title)) return ['Write down the first item you need', 'Open your shopping list', 'Choose where to get that item'];
  return [`Get ready to start: ${title}`, 'Do the smallest first action for 2 minutes', 'Choose the next small action'];
}

export function appendMicroSteps(task: TodoItem, titles: string[], makeId: () => string): TodoItem {
  const existing = task.subtasks ?? [];
  const seen = new Set(existing.map(step => step.text.trim().toLowerCase()));
  const added = titles.map(text => text.trim()).filter(text => {
    if (!text || seen.has(text.toLowerCase())) return false;
    seen.add(text.toLowerCase()); return true;
  }).map(text => ({ id: makeId(), text, completed: false }));
  return { ...task, subtasks: [...existing, ...added] };
}

export const FOCUS_EXTENSION_MINUTES = 5;
export const isTaskCompletion = (before: TodoItem | undefined, after: TodoItem) =>
  Boolean(before && !before.completed && after.completed);