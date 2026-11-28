import { describe, expect, it } from 'vitest';
import { deadlineBadgeCount, earlyDeadlineTime, launcherBadgeSchedule, taskAgeDays } from '@/utils/taskAccountability';
const task = { id: 'a', text: 'Assignment', completed: false, deadline: new Date('2026-11-21T20:00:00Z'), createdAt: new Date('2026-11-18T08:00:00Z') };
describe('task accountability rules', () => {
  it('badge counts all unfinished high-priority tasks, with or without reminders', () => {
    const now = new Date('2026-11-21T10:00:00Z');
    const r = { ...task, priority: 'high' as const, reminderTime: new Date('2026-11-21T09:00:00Z') };
    expect(deadlineBadgeCount([r, { ...r, id: 'rep', repeatType: 'daily' as const }], now)).toBe(2);
    expect(deadlineBadgeCount([{ ...r, completed: true }, { ...r, priority: 'medium' as const }], now)).toBe(0);
    expect(deadlineBadgeCount([{ ...r, reminderTime: undefined, deadline: undefined }], now)).toBe(1);
  });
  it('removes a completed daily repeat and restores its number the next day', () => {
    const now = new Date('2026-11-27T09:00:00Z');
    const old = { ...task, priority: 'high' as const, completed: true, dueDate: now, reminderTime: now, repeatType: 'daily' as const };
    const next = { ...old, id: 'daily-next', seriesId: old.id, completed: false, dueDate: new Date('2026-11-28T09:00:00Z'), reminderTime: new Date('2026-11-28T09:00:00Z') };
    expect(deadlineBadgeCount([old, next], now)).toBe(0);
    expect(deadlineBadgeCount([old, next], new Date('2026-11-28T09:00:00Z'))).toBe(1);
  });
  it('holds a weekly repeat for a week and schedules absolute future counts', () => {
    const now = new Date('2026-11-27T09:00:00Z');
    const daily = { ...task, id: 'daily', seriesId: 'original', priority: 'high' as const, dueDate: new Date('2026-11-28T09:00:00Z'), reminderTime: new Date('2026-11-28T09:00:00Z'), repeatType: 'daily' as const };
    const weekly = { ...daily, id: 'weekly', dueDate: new Date('2026-12-04T09:00:00Z'), reminderTime: new Date('2026-12-04T09:00:00Z'), repeatType: 'weekly' as const };
    expect(deadlineBadgeCount([daily, weekly], now)).toBe(0);
    expect(deadlineBadgeCount([daily, weekly], new Date('2026-12-04T09:00:00Z'))).toBe(2);
    expect(launcherBadgeSchedule([daily, weekly], now)).toEqual([
      { at: Date.parse('2026-11-28T09:00:00Z'), count: 1 },
      { at: Date.parse('2026-12-04T09:00:00Z'), count: 2 },
    ]);
  });
  it('restores a monthly repeat at next month\'s occurrence, not immediately', () => {
    const now = new Date('2026-11-27T09:00:00Z');
    const monthly = { ...task, seriesId: 'original', priority: 'high' as const, dueDate: new Date('2026-12-27T09:00:00Z'), reminderTime: new Date('2026-12-27T09:00:00Z'), repeatType: 'monthly' as const };
    expect(deadlineBadgeCount([monthly], now)).toBe(0);
    expect(launcherBadgeSchedule([monthly], now)).toEqual([{ at: Date.parse('2026-12-27T09:00:00Z'), count: 1 }]);
    expect(deadlineBadgeCount([monthly], new Date('2026-12-27T09:00:00Z'))).toBe(1);
  });
  it('does not postpone a future one-time high-priority reminder', () => {
    const once = { ...task, priority: 'high' as const, dueDate: new Date('2026-12-01T09:00:00Z'), reminderTime: new Date('2026-12-01T09:00:00Z') };
    expect(deadlineBadgeCount([once], new Date('2026-11-27T09:00:00Z'))).toBe(1);
    expect(launcherBadgeSchedule([once], new Date('2026-11-27T09:00:00Z'))).toEqual([]);
  });
  it('early warning is exactly two hours before the unchanged real deadline', () => {
    expect(earlyDeadlineTime(task)?.toISOString()).toBe('2026-11-21T18:00:00.000Z');
    expect(task.deadline.toISOString()).toBe('2026-11-21T20:00:00.000Z');
    expect(earlyDeadlineTime({ ...task, completed: true })).toBeNull();
  });
  it('counts a newly added repeat immediately even with a future schedule and no reminder', () => {
    const added = { ...task, priority: 'high' as const, deadline: undefined, repeatType: 'weekly' as const, dueDate: new Date('2026-12-04T09:00:00Z') };
    expect(deadlineBadgeCount([added], new Date('2026-11-27T09:00:00Z'))).toBe(1);
  });
  it('supports 10000 unfinished high-priority tasks without an account or date', () => {
    const tasks = Array.from({ length: 10000 }, (_, i) => ({ id: String(i), text: 'Work', completed: false, priority: 'high' as const }));
    expect(deadlineBadgeCount(tasks)).toBe(10000);
    expect(deadlineBadgeCount(tasks.map(t => ({ ...t, completed: true })))).toBe(0);
  });
  it('excludes soft-deleted high-priority tasks', () => {
    const removed = { ...task, priority: 'high' as const, isDeleted: true };
    expect(deadlineBadgeCount([removed])).toBe(0);
  });
  it('three-day aging excludes completed tasks', () => {
    expect(taskAgeDays(task, Date.parse('2026-11-21T08:00:00Z'))).toBe(3);
    expect(taskAgeDays({ ...task, completed: true }, Date.parse('2026-11-21T08:00:00Z'))).toBe(0);
  });
});
