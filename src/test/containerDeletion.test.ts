import { describe, expect, it, vi } from 'vitest';
import { folderDeletionPlan, hasSavedContainerList, removeTaskSection } from '@/utils/containerDeletion';
import { deleteHabitSection, loadHabitSections } from '@/utils/habitSectionsStorage';

vi.mock('@/utils/accountStore', () => ({ accountPut: vi.fn() }));
const folder = { id: 'one', name: 'Inbox', color: '', isDefault: true, createdAt: new Date('2026-11-02') };
const section = { id: 'one', name: 'Work', color: '', order: 0, isCollapsed: false };
describe('delete every container including the last', () => {
  it('allows the only folder to be deleted with no replacement', () => {
    const plan = folderDeletionPlan([folder], 'one');
    expect(plan.remaining).toEqual([]);
    expect(plan.fallbackId).toBeUndefined();
    expect(plan.removedIds.has('one')).toBe(true);
  });
  it('includes descendants and retains the oldest remaining fallback', () => {
    const plan = folderDeletionPlan([folder, { ...folder, id: 'child', parentId: 'one' }, { ...folder, id: 'other' }], 'one');
    expect([...plan.removedIds]).toEqual(['one', 'child']);
    expect(plan.fallbackId).toBe('other');
  });
  it('deletes the only task section without deleting its tasks', () => {
    const result = removeTaskSection([section], [{ id: 'task', text: 'Keep me', completed: false, sectionId: 'one' }], 'one');
    expect(result.remaining).toEqual([]);
    expect(result.items).toEqual([{ id: 'task', text: 'Keep me', completed: false, sectionId: undefined }]);
  });
  it('never moves a task into another folder’s section', () => {
    const result = removeTaskSection([section, { ...section, id: 'foreign', folderId: 'other' }], [{ id: 'task', text: 'Keep', completed: false, sectionId: 'one' }], 'one');
    expect(result.items[0].sectionId).toBeUndefined();
  });
  it('empty saved lists are deliberate and survive reload', () => {
    expect(hasSavedContainerList([])).toBe(true);
    expect(hasSavedContainerList(null)).toBe(false);
    localStorage.setItem('habit-sections-v1', JSON.stringify([{ id: 'only', name: 'Only', order: 0 }]));
    deleteHabitSection('only');
    expect(loadHabitSections()).toEqual([]);
    localStorage.removeItem('habit-sections-v1');
  });
});