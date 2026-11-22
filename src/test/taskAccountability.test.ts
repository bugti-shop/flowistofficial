import { describe, expect, it } from 'vitest';
import { deadlineBadgeCount, earlyDeadlineTime, taskAgeDays } from '@/utils/taskAccountability';
import { remainingBlurIds } from '@/utils/sectionBlur';
import type { Habit } from '@/types/habit';
const task = { id: 'a', text: 'Assignment', completed: false, deadline: new Date('2026-11-21T20:00:00Z'), createdAt: new Date('2026-11-18T08:00:00Z') };
describe('task accountability rules', () => {
  it('badge counts only unfinished deadline tasks, not repeating or merely scheduled ones', () => {
    expect(deadlineBadgeCount([task, { ...task, id: 'b', completed: true }, { ...task, id: 'c', repeatType: 'daily' }, { ...task, id: 'd', deadline: undefined, dueDate: task.deadline }])).toBe(1);
  });
  it('early warning is exactly two hours before the unchanged real deadline', () => {
    expect(earlyDeadlineTime(task)?.toISOString()).toBe('2026-11-21T18:00:00.000Z');
    expect(task.deadline.toISOString()).toBe('2026-11-21T20:00:00.000Z');
    expect(earlyDeadlineTime({ ...task, completed: true })).toBeNull();
  });
  it('three-day aging excludes completed tasks', () => {
    expect(taskAgeDays(task, Date.parse('2026-11-21T08:00:00Z'))).toBe(3);
    expect(taskAgeDays({ ...task, completed: true }, Date.parse('2026-11-21T08:00:00Z'))).toBe(0);
  });
  it('task blur releases only completed/deleted selected tasks', () => {
    expect(remainingBlurIds({ ids: ['a', 'b', 'missing'], date: '2026-11-21' }, 'tasks', [task, { ...task, id: 'b', completed: true }], [])).toEqual(['a']);
  });
  it('habit blur requires completion on its anchored day and ignores task completion', () => {
    const habit = { id: 'h', isArchived: false, completions: [{ date: '2026-11-20', completed: true }] } as Habit;
    const session = { ids: ['h'], date: '2026-11-21' };
    expect(remainingBlurIds(session, 'habits', [{ ...task, completed: true }], [habit])).toEqual(['h']);
    expect(remainingBlurIds(session, 'habits', [], [{ ...habit, completions: [{ date: '2026-11-21', completed: true }] }])).toEqual([]);
  });
});