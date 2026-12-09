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

export const findFolderlessGrocerySection = (sections: TaskSection[], category: string): TaskSection | undefined =>
  sections.find(section => !section.folderId && section.name.trim().toLowerCase() === category.trim().toLowerCase());

export const grocerySectionId = (category: string): string =>
  `grocery-aisle-${category.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'other'}`;

/** Resolve or create a real global section, never a folder or folder-owned section. */
export const ensureStoredGrocerySection = async (category: string, knownSections: TaskSection[] = []): Promise<TaskSection> => {
  const known = findFolderlessGrocerySection(knownSections, category);
  if (known) return known;
  const { getSetting, setSetting } = await import('@/utils/settingsStorage');
  const stored = await getSetting<TaskSection[]>('todoSections', []);
  const existing = findFolderlessGrocerySection(stored, category);
  if (existing) return existing;
  const section: TaskSection = {
    id: grocerySectionId(category),
    name: category,
    color: '#127fff',
    isCollapsed: false,
    order: Math.max(0, ...stored.map(item => item.order || 0)) + 1,
  };
  const byId = new Map(stored.map(item => [item.id, item]));
  byId.set(section.id, section);
  await setSetting('todoSections', [...byId.values()]);
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('sectionsRestored'));
  return section;
};

type TaskDraft = Omit<TodoItem, 'id' | 'completed'>;
type EnsureSection = (name: string, folderId?: string | null, folderlessOnly?: boolean) => string | null;

/** Shared TaskInputSheet routing; parent handlers also preserve the folderless assignment. */
export const routeGroceryTask = async (
  task: TaskDraft,
  sections: TaskSection[],
  ensureSection?: EnsureSection,
): Promise<TaskDraft> => {
  const category = detectGroceryTaskCategory(task.text);
  if (!category) return task;

  let sectionId = findFolderlessGrocerySection(sections, category)?.id;
  if (!sectionId && ensureSection) {
    const candidate = ensureSection(category, null, true);
    const candidateSection = sections.find(section => section.id === candidate);
    if (candidate && !candidateSection?.folderId) sectionId = candidate;
  }
  if (!sectionId) sectionId = (await ensureStoredGrocerySection(category, sections)).id;

  return { ...task, folderId: undefined, sectionId, groceryCategory: category };
};
