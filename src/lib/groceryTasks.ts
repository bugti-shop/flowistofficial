import type { TaskSection, TodoItem } from '@/types/note';
import { findGroceryCategory } from '@/lib/groceryCategories';

const SHOPPING_INTENT = /\b(?:buy|purchase|shop(?:ping)?|get|bring|order|pick\s+up|lena|leni|laina|laini|chahiye|kharid(?:na|ni)?|khareed(?:na|ni)?|mangwa(?:na|ni)?)\b/i;
const NON_SHOPPING_ACTION = /^\s*(?:call|email|read|write|study|watch|research|prepare|plan|book|attend|clean|check|review|pay)\b/i;
const GENERIC_GROCERY = /\b(?:grocery|groceries|rashan)\b/i;

/** Detect grocery tasks in English and Roman Urdu without hijacking work such as "Read Apple report". */
export const detectGroceryTaskCategory = (text: string): string | null => {
  const category = findGroceryCategory(text);
  if (category) {
    if (!SHOPPING_INTENT.test(text) && NON_SHOPPING_ACTION.test(text)) return null;
    return category;
  }
  return SHOPPING_INTENT.test(text) && GENERIC_GROCERY.test(text) ? 'Other' : null;
};

type TaskDraft = Omit<TodoItem, 'id' | 'completed'>;
type EnsureSection = (name: string, folderId?: string | null, folderlessOnly?: boolean) => string | null;

/** Grocery text never overrides the normal composer destination or creates sections. */
export const routeGroceryTask = async (
  task: TaskDraft,
  _sections: TaskSection[],
  _ensureSection?: EnsureSection,
): Promise<TaskDraft> => {
  return task;
};
