import { describe, expect, it } from 'vitest';
import { buildWidgetPayload } from '@/utils/widgetPayload';

const folders = [
  { id: 'inbox-1', name: 'Inbox', isDefault: true },
  { id: 'work', name: 'Work', isDefault: false },
];
const sections = [{ id: 'sec-a', name: 'Errands', color: '#f00', isCollapsed: false, order: 0 }];

describe('widget payload', () => {
  it('keeps all 40 completed tasks rather than dropping tasks after 30', () => {
    const tasks = Array.from({ length: 40 }, (_, i) => ({ id: `done-${i}`, text: 'Done', completed: true, folderId: 'work' }));
    expect(buildWidgetPayload(tasks, [], folders, []).tasks.length).toBe(40);
  });
  it('keeps goal quantities, units and priority for the launcher ring', () => {
    const goal = { current: 5, target: 8, unit: 'Glass', period: 'daily' as const };
    const p = buildWidgetPayload([{ id: 'goal', text: 'Drink 8 glasses', completed: false, priority: 'high', goal }], [{ id: 'high', color: '#ff3344' }], folders, []);
    expect(p.tasks[0].goal).toEqual(goal);
    expect(p.tasks[0].color).toBe('#ff3344');
  });
  it('omits invalid widget goals', () => {
    const p = buildWidgetPayload([{ id: 'bad', text: 'A', completed: false, goal: { current: 2, target: 0 } }], [], folders, []);
    expect(p.tasks[0].goal).toBeUndefined();
  });
  it('shows tasks saved in the default Inbox folder under the widget Inbox', () => {
    const p = buildWidgetPayload([{ id: 't1', text: 'A', completed: false, folderId: 'inbox-1' }], [], folders, []);
    expect(p.tasks[0].folderId).toBe('');
    expect(p.folders.map((f) => f.id)).toEqual(['work']);
  });
  it('keeps tasks of a real folder in that folder', () => {
    const p = buildWidgetPayload([{ id: 't1', text: 'A', completed: false, folderId: 'work' }], [], folders, []);
    expect(p.tasks[0].folderId).toBe('work');
  });
  it('keeps a valid section and drops unknown sections', () => {
    const p = buildWidgetPayload([
      { id: 't1', text: 'A', completed: false, sectionId: 'sec-a' },
      { id: 't2', text: 'B', completed: false, sectionId: 'gone' },
    ], [], folders, sections);
    expect(p.tasks.map((t) => t.sectionId)).toEqual(['sec-a', '']);
  });
  it('sends completed tasks with done=true after open tasks', () => {
    const p = buildWidgetPayload([
      { id: 'd', text: 'Done', completed: true },
      { id: 'o', text: 'Open', completed: false },
    ], [], folders, []);
    expect(p.tasks.map((t) => [t.id, t.done])).toEqual([['o', false], ['d', true]]);
  });
});

describe('task order', () => {
  it('lists open widget tasks oldest first, newest at the bottom', () => {
    const p = buildWidgetPayload([
      { id: 'new', text: 'New', completed: false, createdAt: new Date('2026-10-22T10:00:00Z') },
      { id: 'old', text: 'Old', completed: false, createdAt: new Date('2026-10-20T10:00:00Z') },
    ] as never, [], folders, []);
    expect(p.tasks.map((t) => t.id)).toEqual(['old', 'new']);
  });
});
