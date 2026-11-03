import { describe, expect, it } from 'vitest';
import { getTaskCreationDate, parseCustomTaskCreation } from '@/utils/taskCreationDate';
import { taskDaysPassed } from '@/utils/taskDeadlineCountdown';

describe('custom task creation date', () => {
  const original = new Date(2026, 10, 2, 13, 58);
  const custom = new Date(2026, 9, 22, 9, 30);
  it('uses the chosen date for elapsed days without changing original creation', () => {
    const task = { createdAt: original, customCreatedAt: custom };
    expect(taskDaysPassed(getTaskCreationDate(task) ?? undefined, new Date(2026, 10, 2))).toBe(11);
    expect(task.createdAt).toEqual(original);
  });
  it('reset restores the original creation anchor', () => {
    expect(getTaskCreationDate({ createdAt: original, customCreatedAt: undefined })).toEqual(original);
  });
  it('does not invent missing creation dates', () => expect(getTaskCreationDate({})).toBeNull());
  it('validates and preserves the selected local date and time', () => {
    expect(parseCustomTaskCreation('2026-10-22T09:30')).toEqual(custom);
    expect(parseCustomTaskCreation('2026-02-30T09:30')).toBeNull();
    expect(parseCustomTaskCreation('')).toBeNull();
  });
});