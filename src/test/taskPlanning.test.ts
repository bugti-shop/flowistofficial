import { describe, it, expect } from 'vitest';
import { effectiveQuadrant } from '@/components/task/TaskPlanningRows';
import { tasksToPin, pinNotificationId } from '@/utils/taskPinNotification';
const base = { id: 'a', text: 'x', completed: false } as any;
describe('task planning', () => {
  it('a high priority task can live in Delegate', () => {
    expect(effectiveQuadrant({ ...base, priority: 'high', quadrant: 'q3' })).toBe('q3');
  });
  it('falls back to priority when no quadrant chosen', () => {
    expect(effectiveQuadrant({ ...base, priority: 'medium' })).toBe('q2');
  });
  it('completed tasks drop their pinned notification', () => {
    expect(tasksToPin([{ ...base, pinnedNotification: true, completed: true }, { ...base, id: 'b', pinnedNotification: true }]).map(t => t.id)).toEqual(['b']);
  });
  it('pin ids are stable', () => { expect(pinNotificationId('abc')).toBe(pinNotificationId('abc')); });
});
