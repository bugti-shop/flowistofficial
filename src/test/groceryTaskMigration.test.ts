import { beforeEach, describe, expect, it, vi } from 'vitest';
import { legacyGroceryToTask, migrateLegacyGroceryItems } from '@/lib/groceryTaskMigration';

const storage = vi.hoisted(() => ({ getSetting: vi.fn(), setSetting: vi.fn(), loadTasksFromDB: vi.fn(), bulkPutTasksInDB: vi.fn() }));
vi.mock('@/utils/settingsStorage', () => ({ getSetting: storage.getSetting, setSetting: storage.setSetting }));
vi.mock('@/utils/taskStorage', () => ({ loadTasksFromDB: storage.loadTasksFromDB, bulkPutTasksInDB: storage.bulkPutTasksInDB }));

const legacy = {
  id: 'abc-123', name: 'Milk', quantity: '2 dabba', brand: 'Everyday', category: 'Dairy', checked: false, createdAt: 1700000000000,
};

describe('legacy Grocery page move', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    storage.getSetting.mockImplementation(async (key, fallback) => key === 'groceryItems' ? [legacy] : fallback);
    storage.loadTasksFromDB.mockResolvedValue([]);
    storage.bulkPutTasksInDB.mockResolvedValue(true);
    storage.setSetting.mockResolvedValue(undefined);
  });

  it('preserves quantity and brand without an aisle section', () => {
    expect(legacyGroceryToTask(legacy)).toMatchObject({
      id: 'legacy-grocery-abc-123', legacyGroceryItemId: 'abc-123', text: '2 dabba Milk',
      sectionId: undefined, folderId: undefined, groceryCategory: 'Dairy', description: 'Brand: Everyday', completed: false,
    });
  });

  it('uses stable IDs and preserves bought state without inventing folders', () => {
    const bought = legacyGroceryToTask({ ...legacy, checked: true });
    expect(bought.id).toBe(legacyGroceryToTask({ ...legacy, checked: false }).id);
    expect(bought.completed).toBe(true);
    expect(bought.folderId).toBeUndefined();
  });

  it('moves legacy items without creating sections or deleting the original list', async () => {
    expect(await migrateLegacyGroceryItems()).toBe(1);
    expect(storage.bulkPutTasksInDB).toHaveBeenCalledWith([expect.objectContaining({ text: '2 dabba Milk', sectionId: undefined })]);
    expect(storage.setSetting.mock.calls).toEqual([['groceryTasksMigrationV1', true]]);
  });

  it('does not duplicate already moved tasks', async () => {
    storage.loadTasksFromDB.mockResolvedValue([legacyGroceryToTask(legacy)]);
    expect(await migrateLegacyGroceryItems()).toBe(0);
    expect(storage.bulkPutTasksInDB).not.toHaveBeenCalled();
    expect(storage.setSetting.mock.calls).toEqual([['groceryTasksMigrationV1', true]]);
  });
});
