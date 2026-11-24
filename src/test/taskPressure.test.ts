import { describe, expect, it } from 'vitest';
import { taskPressureWindow, pressureState, toughLoveAlert, morningDebtTasks, isOpenPressureTask } from '@/utils/taskPressure';
import type { TodoItem } from '@/types/note';
const date = (day: number, hour = 0) => new Date(2026, 10, day, hour);
const task: TodoItem = { id: 'pressure', text: 'Study', completed: false, createdAt: date(23, 8), deadline: date(23, 20) };
describe('task-specific pressure windows', () => {
  it('uses the actual deadline without altering it and turns red at 75%', () => {
    const window = taskPressureWindow(task);
    expect(window).toEqual({ start: date(23, 8).getTime(), end: date(23, 20).getTime(), basis: 'Deadline' });
    if (!window) throw new Error('Missing window');
    expect(pressureState(window, date(23, 17).getTime())).toMatchObject({ elapsed: 75, remaining: 25, tone: 'danger' });
    expect(task.deadline?.getTime()).toBe(date(23, 20).getTime());
  });
  it('daily repeats consume the saved occurrence day, never the entire task lifetime', () => {
    const window = taskPressureWindow({ ...task, deadline: undefined, repeatType: 'daily', dueDate: date(23) });
    expect(window).toEqual({ start: date(23).getTime(), end: date(24).getTime(), basis: 'Daily' });
    if (!window) throw new Error('Missing window');
    expect(pressureState(window, date(23, 18).getTime()).remaining).toBe(25);
  });
  it('weekly repeats consume seven calendar days up to the scheduled occurrence', () => {
    expect(taskPressureWindow({ ...task, deadline: undefined, repeatType: 'weekly', dueDate: date(29) })).toEqual({ start: date(23).getTime(), end: date(30).getTime(), basis: 'Weekly' });
  });
  it('a real deadline takes precedence over repeat windows', () => {
    expect(taskPressureWindow({ ...task, repeatType: 'weekly' })?.end).toBe(date(23, 20).getTime());
  });
  it('completed or deleted tasks have no bubble/pressure/notification eligibility', () => {
    expect(taskPressureWindow({ ...task, completed: true })).toBeNull();
    expect(isOpenPressureTask({ ...task, isDeleted: true } as TodoItem)).toBe(false);
    expect(isOpenPressureTask({ ...task, deletedAt: date(23) } as TodoItem)).toBe(false);
  });
  it('unscheduled nonrepeat tasks never get an invented deadline', () => {
    expect(taskPressureWindow({ ...task, deadline: undefined })).toBeNull();
  });
  it('Tough Love is opt-in and schedules once at 75% of the actual window', () => {
    expect(toughLoveAlert(task)).toBeNull();
    expect(toughLoveAlert({ ...task, toughLove: true })?.at.getTime()).toBe(date(23, 17).getTime());
  });
  it('morning debt includes only opted-in unfinished previous-day commitments', () => {
    const overdue = { ...task, toughLove: true };
    expect(morningDebtTasks([overdue, { ...overdue, id: 'done', completed: true }, { ...overdue, id: 'off', toughLove: false }, { ...overdue, id: 'future', deadline: date(25) }], date(24, 8).getTime()).map(t => t.id)).toEqual(['pressure']);
  });
  it('missed recurring occurrences remain overdue until existing recurrence logic advances them', () => {
    const window = taskPressureWindow({ ...task, deadline: undefined, repeatType: 'daily', dueDate: date(22) }, date(23, 8).getTime());
    if (!window) throw new Error('Missing window');
    expect(pressureState(window, date(23, 8).getTime()).remaining).toBe(0);
  });
});