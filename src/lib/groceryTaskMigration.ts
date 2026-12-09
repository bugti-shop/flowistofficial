import type { TodoItem } from '@/types/note';
import { detectGroceryCategory } from '@/lib/groceryCategories';
import { ensureStoredGrocerySection } from '@/lib/groceryTasks';

interface LegacyGroceryItem {
  id: string;
  name: string;
  quantity: string;
  brand: string;
  category: string;
  checked: boolean;
  createdAt: number;
}

const MIGRATION_KEY = 'groceryTasksMigrationV1';
const legacyTaskId = (id: string) => `legacy-grocery-${id}`;

/** Pure conversion keeps quantity, brand, category and bought state in the existing task model. */
export const legacyGroceryToTask = (item: LegacyGroceryItem, sectionId: string): TodoItem => {
  const createdAt = new Date(Number.isFinite(item.createdAt) ? item.createdAt : Date.now());
  const text = [item.quantity?.trim(), item.name?.trim()].filter(Boolean).join(' ');
  return {
    id: legacyTaskId(item.id),
    legacyGroceryItemId: item.id,
    text,
    completed: Boolean(item.checked),
    completedAt: item.checked ? createdAt : undefined,
    createdAt,
    modifiedAt: createdAt,
    sectionId,
    folderId: undefined,
    groceryCategory: item.category?.trim() || detectGroceryCategory(item.name),
    description: item.brand?.trim() ? `Brand: ${item.brand.trim()}` : undefined,
    status: item.checked ? 'completed' : 'not_started',
  };
};

export const migrateLegacyGroceryItems = async (): Promise<number> => {
  const [{ getSetting, setSetting }, { loadTasksFromDB, bulkPutTasksInDB }] = await Promise.all([
    import('@/utils/settingsStorage'), import('@/utils/taskStorage'),
  ]);
  if (await getSetting<boolean>(MIGRATION_KEY, false)) return 0;
  const legacy = await getSetting<LegacyGroceryItem[]>('groceryItems', []);
  if (!Array.isArray(legacy) || legacy.length === 0) {
    await setSetting(MIGRATION_KEY, true);
    return 0;
  }

  const [sections, existing] = await Promise.all([
    getSetting<import('@/types/note').TaskSection[]>('todoSections', []),
    loadTasksFromDB(),
  ]);
  const existingIds = new Set(existing.flatMap(task => [task.id, task.legacyGroceryItemId ? legacyTaskId(task.legacyGroceryItemId) : '']));
  const migrated: TodoItem[] = [];
  let knownSections = sections;
  for (const item of legacy) {
    if (!item?.id || !item.name?.trim() || existingIds.has(legacyTaskId(item.id))) continue;
    const category = item.category?.trim() || detectGroceryCategory(item.name);
    const section = await ensureStoredGrocerySection(category, knownSections);
    if (!knownSections.some(candidate => candidate.id === section.id)) knownSections = [...knownSections, section];
    migrated.push(legacyGroceryToTask({ ...item, category }, section.id));
  }

  if (migrated.length > 0 && !await bulkPutTasksInDB(migrated)) return 0;
  await setSetting(MIGRATION_KEY, true);
  if (migrated.length > 0 && typeof window !== 'undefined') window.dispatchEvent(new Event('tasksUpdated'));
  return migrated.length;
};

let started = false;
export const startLegacyGroceryMigration = () => {
  if (started || typeof window === 'undefined') return;
  started = true;
  window.setTimeout(() => {
    void migrateLegacyGroceryItems().catch(error => console.warn('[grocery] legacy move skipped', error));
  }, 3500);
};
