import { describe, expect, it } from 'vitest';
import { assignOrphanNotes, assignOrphanTasks } from '@/utils/folderAutoAssign';

const folder = (id: string, name: string, extra = {}) => ({ id, name, isDefault: false, createdAt: new Date(), ...extra }) as any;

describe('unfiled items go to an existing folder', () => {
  it('moves tasks without a folder into the first real folder, never Inbox', () => {
    const folders = [folder('inbox', 'Inbox', { isDefault: true }), folder('work', 'Work')];
    const out = assignOrphanTasks([{ id: 'a', text: 'x' }, { id: 'b', text: 'y', folderId: 'work' }] as any, folders);
    expect(out.map(t => [t.id, t.folderId])).toEqual([['a', 'work']]);
  });
  it('never auto-assigns a grocery task to a folder', () => {
    const out = assignOrphanTasks([{ id: 'milk', text: '2 dabba milk', groceryCategory: 'Dairy' }] as any, [folder('work', 'Work')]);
    expect(out).toEqual([]);
  });
  it('uses the existing Inbox when it is the only folder', () => {
    expect(assignOrphanTasks([{ id: 'a', text: 'x' }] as any, [folder('inbox', 'Inbox', { isDefault: true })]).map(t => t.folderId)).toEqual(['inbox']);
  });
  it('moves notes with no or missing folder into an existing folder', () => {
    const out = assignOrphanNotes([{ id: 'n1', type: 'regular' }, { id: 'n2', type: 'regular', folderId: 'gone' }, { id: 'n3', type: 'regular', folderId: 'f1' }] as any, [folder('f1', 'Ideas')]);
    expect(out.map(n => [n.id, n.folderId])).toEqual([['n1', 'f1'], ['n2', 'f1']]);
  });
});
