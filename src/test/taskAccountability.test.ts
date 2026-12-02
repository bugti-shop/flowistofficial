import { describe, expect, it } from 'vitest';
import { deadlineBadgeCount, earlyDeadlineTime, taskAgeDays } from '@/utils/taskAccountability';
const task = { id: 'a', text: 'Assignment', completed: false, deadline: new Date('2026-11-21T20:00:00Z'), createdAt: new Date('2026-11-18T08:00:00Z') };
describe('task accountability rules', () => {
  it('badge counts unfinished high-priority tasks with a reminder, repeating included', () => {
    const r = { ...task, priority: 'high' as const, reminderTime: new Date('2026-11-21T09:00:00Z') };
    expect(deadlineBadgeCount([r, { ...r, id: 'rep', repeatType: 'daily' as const }])).toBe(2);
    expect(deadlineBadgeCount([{ ...r, completed: true }, { ...r, priority: 'medium' as const }, { ...r, reminderTime: undefined }])).toBe(0);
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
});
