import { describe, expect, it, vi } from 'vitest';
import { detectGroceryTaskCategory, routeGroceryTask } from '@/lib/groceryTasks';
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

  it.each(['2 dabba milk', '2 kg rice', 'Apple laini hai', 'Buy groceries'])('keeps the selected destination for %s without creating sections', async (text) => {
    const sections: TaskSection[] = [{ id: 'dairy', name: 'Dairy', color: 'red', isCollapsed: false, order: 0 }];
    const ensureSection = vi.fn();
    const task = draft(text);
    const routed = await routeGroceryTask(task, sections, ensureSection);
    expect(routed).toEqual(task);
    expect(routed.groceryCategory).toBeUndefined();
    expect(ensureSection).not.toHaveBeenCalled();
  });

  it('does not invent a section when none is selected', async () => {
    const routed = await routeGroceryTask({ text: 'milk laina' }, []);
    expect(routed.sectionId).toBeUndefined();
    expect(routed.folderId).toBeUndefined();
  });
});
