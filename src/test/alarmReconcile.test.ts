import { describe, expect, it } from 'vitest';
import { alarmSignature, planAlarmReconcile } from '@/utils/alarmReconcile';
import { fitSquare } from '@/utils/alarmImageCrop';
import type { TodoItem } from '@/types/note';

const now = new Date('2026-12-18T08:00:00Z').getTime();
const task = (over: Partial<TodoItem>): TodoItem => ({ id: 'a', text: 'Buy milk', completed: false, reminderTime: new Date(now + 3_600_000), ...over } as TodoItem);

describe('alarms follow the saved task', () => {
  it('sets an alarm for a saved reminder this phone has not set yet', () => {
    const plan = planAlarmReconcile([task({})], {}, now);
    expect(plan.schedule.map(t => t.id)).toEqual(['a']);
  });
  it('re-sets the alarm when the saved time changes', () => {
    const known = { a: alarmSignature(task({})) };
    const plan = planAlarmReconcile([task({ reminderTime: new Date(now + 7_200_000) })], known, now);
    expect(plan.schedule).toHaveLength(1);
  });
  it('re-sets the alarm when the saved image changes', () => {
    const known = { a: alarmSignature(task({ imageUrl: 'idb:image:old' })) };
    expect(planAlarmReconcile([task({ imageUrl: 'idb:image:new' })], known, now).schedule).toHaveLength(1);
  });
  it('does nothing when time and image are unchanged', () => {
    const plan = planAlarmReconcile([task({})], { a: alarmSignature(task({})) }, now);
    expect(plan.schedule).toHaveLength(0);
    expect(plan.cancel).toHaveLength(0);
  });
  it('removes the alarm of a completed or deleted task', () => {
    const known = { a: 'x', b: 'y' };
    expect(planAlarmReconcile([task({ completed: true })], known, now).cancel.sort()).toEqual(['a', 'b']);
  });
  it('keeps a ringing or snoozed alarm whose time just passed', () => {
    const plan = planAlarmReconcile([task({ reminderTime: new Date(now - 60_000) })], { a: 'x' }, now);
    expect(plan.cancel).toHaveLength(0);
  });
  it('removes the final task alarm after an authoritative empty list', () => {
    expect(planAlarmReconcile([], { a: 'x' }, now, true).cancel).toEqual(['a']);
  });
  it('never cancels alarms because tasks have not loaded yet', () => {
    const plan = planAlarmReconcile([], { a: 'x' }, now);
    expect(plan.cancel).toHaveLength(0);
    expect(plan.next).toEqual({ a: 'x' });
  });
});

describe('alarm image is always a square', () => {
  it('centres a square on a wide photo with no detected subject', () => {
    expect(fitSquare(null, 1600, 900)).toEqual({ x: 350, y: 0, width: 900, height: 900 });
  });
  it('keeps the detected subject but forces a square inside the photo', () => {
    const rect = fitSquare({ x: 1200, y: 100, width: 600, height: 400 }, 1600, 900);
    expect(rect.width).toBe(rect.height);
    expect(rect.x + rect.width).toBeLessThanOrEqual(1600);
    expect(rect.y + rect.height).toBeLessThanOrEqual(900);
    expect(rect).toEqual({ x: 1200, y: 100, width: 400, height: 400 });
  });
});
