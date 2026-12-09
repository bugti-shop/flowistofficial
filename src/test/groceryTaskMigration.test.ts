import { describe, expect, it } from 'vitest';
import { legacyGroceryToTask } from '@/lib/groceryTaskMigration';

const legacy = {
  id: 'abc-123', name: 'Milk', quantity: '2 dabba', brand: 'Everyday', category: 'Dairy', checked: false, createdAt: 1700000000000,
};

describe('legacy Grocery page move', () => {
  it('creates a folderless aisle task with quantity and brand preserved', () => {
    expect(legacyGroceryToTask(legacy, 'dairy-section')).toMatchObject({
      id: 'legacy-grocery-abc-123', legacyGroceryItemId: 'abc-123', text: '2 dabba Milk',
      sectionId: 'dairy-section', folderId: undefined, groceryCategory: 'Dairy', description: 'Brand: Everyday', completed: false,
    });
  });

  it('uses stable IDs and preserves bought state without inventing folders', () => {
    const bought = legacyGroceryToTask({ ...legacy, checked: true }, 'dairy-section');
    expect(bought.id).toBe(legacyGroceryToTask({ ...legacy, checked: false }, 'other').id);
    expect(bought.completed).toBe(true);
    expect(bought.folderId).toBeUndefined();
  });
});
