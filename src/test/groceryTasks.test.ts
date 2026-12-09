import { describe, expect, it } from 'vitest';
import { detectGroceryTaskCategory, findFolderlessGrocerySection, grocerySectionId, routeGroceryTask } from '@/lib/groceryTasks';
import type { TaskSection, TodoItem } from '@/types/note';

const draft = (text: string): Omit<TodoItem, 'id' | 'completed'> => ({ text, folderId: 'work', sectionId: 'work-section' });

describe('intelligent grocery tasks', () => {
  it.each([
    ['Apple laini hai', 'Produce'],
    ['milk laina', 'Dairy'],
    ['2 dabba milk', 'Dairy'],
    ['2 kg rice', 'Pantry'],
    ['Buy groceries', 'Other'],
  ])('%s routes to %s', (text, category) => {
    expect(detectGroceryTaskCategory(text)).toBe(category);
  });

  it('does not turn an ordinary work task into groceries', () => {
    expect(detectGroceryTaskCategory('Read Apple annual report')).toBeNull();
    expect(detectGroceryTaskCategory('Call mom')).toBeNull();
  });

  it('removes any selected folder and uses the folderless aisle section', async () => {
    const sections: TaskSection[] = [{ id: 'dairy', name: 'Dairy', color: 'red', isCollapsed: false, order: 0 }];
    const routed = await routeGroceryTask(draft('2 dabba milk'), sections);
    expect(routed).toMatchObject({ folderId: undefined, sectionId: 'dairy', groceryCategory: 'Dairy' });
  });

  it('never reuses a same-named section owned by a folder', () => {
    const sections: TaskSection[] = [{ id: 'folder-dairy', name: 'Dairy', color: 'red', isCollapsed: false, order: 0, folderId: 'work' }];
    expect(findFolderlessGrocerySection(sections, 'Dairy')).toBeUndefined();
  });

  it('uses deterministic section IDs so migration/retries cannot duplicate a section', () => {
    expect(grocerySectionId('Meat & Fish')).toBe('grocery-aisle-meat-fish');
  });
});
