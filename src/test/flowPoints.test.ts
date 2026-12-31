import { describe, expect, it } from 'vitest';
import {
  computeFlow, deriveFlowLedger, detectFlowFirsts, flowLevelFor, mergeFlowFirsts, mergeFlowLedger, normalizeFlowSettings, sealVacation,
  DEFAULT_FLOW_SETTINGS, FLOW_FIRSTS, FLOW_LEVELS, type FlowDay, type FlowLedger,
} from '@/lib/flowPoints';

const now = new Date(2026, 11, 30, 12); // Wednesday
const day = (patch: Partial<FlowDay>): FlowDay => ({ added: 0, features: 0, done: 0, onTime: 0, overdue: 0, goal: 5, off: false, ...patch });
const settings = DEFAULT_FLOW_SETTINGS;

describe('Flow Points levels', () => {
  it('uses the eight owner-named levels from Starter to Flowist', () => {
    expect(FLOW_LEVELS.map(level => [level.key, level.min])).toEqual([
      ['starter', 0], ['planner', 150], ['builder', 500], ['achiever', 1500],
      ['pro', 3500], ['master', 7500], ['grandmaster', 15000], ['flowist', 50000],
    ]);
    expect(flowLevelFor(120).toNext).toBe(30);
    expect(flowLevelFor(50000)).toMatchObject({ key: 'flowist', nextKey: null, toNext: 0 });
  });
  it.each([
    ['starter', 0, 'planner', 150],
    ['planner', 150, 'builder', 500],
    ['builder', 500, 'achiever', 1500],
    ['achiever', 1500, 'pro', 3500],
    ['pro', 3500, 'master', 7500],
    ['master', 7500, 'grandmaster', 15000],
    ['grandmaster', 15000, 'flowist', 50000],
  ])('%s progresses to %s at the exact threshold', (key, min, nextKey, nextMin) => {
    expect(flowLevelFor(min as number)).toMatchObject({ key, nextKey, toNext: (nextMin as number) - (min as number), progress: 0 });
    expect(flowLevelFor((nextMin as number) - 1)).toMatchObject({ key, nextKey, toNext: 1 });
    expect(flowLevelFor(nextMin as number).key).toBe(nextKey);
  });
});

describe('Flow Points goals', () => {
  it('starts with 5 tasks a day and 25 a week, and 0 turns a goal off', () => {
    expect(normalizeFlowSettings(null)).toMatchObject({ enabled: true, dailyGoal: 5, weeklyGoal: 25, vacation: false, celebrations: true });
    expect(normalizeFlowSettings({ dailyGoal: 0, weeklyGoal: -3 })).toMatchObject({ dailyGoal: 0, weeklyGoal: 25 });
    const off = computeFlow({ '2026-12-30': day({ done: 9, onTime: 9, goal: 0 }) }, { ...settings, dailyGoal: 0, weeklyGoal: 0 }, now);
    expect(off.daily).toMatchObject({ met: false, streak: 0 });
    expect(off.points).toBe(45);
  });
});

describe('earning and losing Flow Points', () => {
  it('reads adds, features, on-time and late completions and long-overdue tasks from stored tasks', () => {
    const ledger = deriveFlowLedger([
      { createdAt: new Date(2026, 11, 30, 9), reminderTime: new Date(2026, 11, 30, 10) },
      { createdAt: new Date(2026, 11, 29), completed: true, completedAt: new Date(2026, 11, 30, 10), dueDate: new Date(2026, 11, 30) },
      { createdAt: new Date(2026, 11, 20), completed: true, completedAt: new Date(2026, 11, 30, 11), dueDate: new Date(2026, 11, 28) },
      { createdAt: new Date(2026, 11, 1), dueDate: new Date(2026, 11, 25) },
      { createdAt: new Date(2026, 11, 1), dueDate: new Date(2026, 11, 26) },
    ], settings, now);
    expect(ledger['2026-12-30']).toMatchObject({ added: 1, features: 1, done: 2, onTime: 1, overdue: 1 });
    expect(ledger['2026-12-29']).toMatchObject({ added: 1, done: 0 });
  });
  it('scores one day: +1 add, +1 feature, +5 on time, +2 late, -2 per long-overdue task', () => {
    const summary = computeFlow({ '2026-12-30': day({ added: 1, features: 1, done: 2, onTime: 1, overdue: 1 }) }, settings, now);
    expect(summary.points).toBe(1 + 1 + 5 + 2 - 2);
    expect(summary.daily.todayPoints).toBe(7);
  });
  it('never drops below zero', () => {
    expect(computeFlow({ '2026-12-30': day({ overdue: 8 }) }, settings, now).points).toBe(0);
  });
  it('keeps points when a finished task is deleted later', () => {
    const stored: FlowLedger = { '2026-12-29': day({ done: 4, onTime: 4 }) };
    const merged = mergeFlowLedger(stored, { '2026-12-29': day({ done: 1, onTime: 1 }), '2026-12-30': day({ added: 2 }) }, '2026-12-30');
    expect(merged['2026-12-29'].done).toBe(4);
    expect(merged['2026-12-30'].added).toBe(2);
  });
});

describe('Flow Points streaks', () => {
  const met = day({ done: 5, onTime: 5 });
  it('reaching the daily goal adds +10 and a growing streak bonus', () => {
    const summary = computeFlow({ '2026-12-28': met, '2026-12-29': met, '2026-12-30': met }, settings, now);
    expect(summary.daily).toMatchObject({ met: true, streak: 3, longest: 3 });
    // 3 days x 25 task points + daily bonuses 10, 11, 12
    expect(summary.points).toBe(75 + 33);
  });
  it('a missed past day breaks the streak; an unfinished today does not', () => {
    expect(computeFlow({ '2026-12-27': met, '2026-12-29': met }, settings, now).daily).toMatchObject({ streak: 1, longest: 1, met: false });
    expect(computeFlow({ '2026-12-28': met, '2026-12-29': met, '2026-12-30': day({ done: 1, onTime: 1 }) }, settings, now).daily.streak).toBe(2);
  });
  it('days off and vacation never break a streak', () => {
    const withDayOff = computeFlow({ '2026-12-27': met, '2026-12-28': day({ off: true }), '2026-12-29': met }, settings, now);
    expect(withDayOff.daily.streak).toBe(2);
    const onVacation = { ...settings, vacation: true, vacationSince: '2026-12-28' };
    expect(computeFlow({ '2026-12-27': met }, onVacation, now).daily.streak).toBe(1);
    const sealed = sealVacation({ '2026-12-27': met }, onVacation, now);
    expect(computeFlow(sealed, settings, now).daily.streak).toBe(1);
  });
  it('reaching the weekly goal adds +25 once and counts a weekly streak', () => {
    const week: FlowLedger = {};
    for (const key of ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25']) week[key] = met;
    for (const key of ['2026-12-27', '2026-12-28', '2026-12-29']) week[key] = met;
    const summary = computeFlow(week, settings, now);
    expect(summary.weekly).toMatchObject({ done: 15, met: false, streak: 1, longest: 1 });
    const reached = computeFlow({ ...week, '2026-12-30': day({ done: 10, onTime: 10 }) }, settings, now);
    expect(reached.weekly).toMatchObject({ done: 25, met: true, streak: 2 });
  });
  it('shows a seven-day trend ending today', () => {
    const summary = computeFlow({ '2026-12-30': day({ added: 3 }) }, settings, now);
    expect(summary.trend).toHaveLength(7);
    expect(summary.trend[6]).toEqual({ date: '2026-12-30', points: 3, change: 3 });
  });
});

describe('Flow Points from habits, notes and focus', () => {
  const activity = {
    habits: [
      { completions: [{ date: '2026-12-30', completed: true }, { date: '2026-12-29', completed: true, status: 'skipped' }, { date: '2026-12-28', completed: false }] },
      { completions: [{ date: '2026-12-30', completed: true }, { date: '2026-12-30', completed: true }] },
    ],
    notes: [{ createdAt: new Date(2026, 11, 30, 8), type: 'regular' }, { createdAt: new Date(2026, 11, 29), type: 'sketch' }, { createdAt: new Date(2026, 11, 30), isDeleted: true }],
    focus: [
      { type: 'focus', completedAt: new Date(2026, 11, 30, 9).getTime(), durationSec: 1500 },
      { type: 'focus', completedAt: new Date(2026, 11, 30, 10).getTime(), durationSec: 60 },
      { type: 'break', completedAt: new Date(2026, 11, 30, 11).getTime(), durationSec: 600 },
    ],
  };
  it('counts each habit once per checked-in day, notes by the day written and real focus sessions', () => {
    const ledger = deriveFlowLedger([], settings, now, activity);
    expect(ledger['2026-12-30']).toMatchObject({ habits: 2, notes: 1, focus: 1 });
    expect(ledger['2026-12-29']).toMatchObject({ habits: 0, notes: 1 });
    expect(ledger['2026-12-28']).toBeUndefined();
  });
  it('scores +3 a habit check-in, +2 a note (10 a day at most) and +3 a focus session (8 a day at most)', () => {
    expect(computeFlow({ '2026-12-30': day({ habits: 2, notes: 1, focus: 1 }) }, settings, now).points).toBe(6 + 2 + 3);
    expect(computeFlow({ '2026-12-30': day({ notes: 40, focus: 20 }) }, settings, now).points).toBe(20 + 24);
  });
  it('habits, notes and focus do not count towards the task goals', () => {
    expect(computeFlow({ '2026-12-30': day({ habits: 9, notes: 9 }) }, settings, now).daily).toMatchObject({ done: 0, met: false });
  });
  it('keeps habit points when the check-in is undone later', () => {
    const merged = mergeFlowLedger({ '2026-12-29': day({ habits: 3 }) }, { '2026-12-29': day({ habits: 1 }) }, '2026-12-30');
    expect(merged['2026-12-29'].habits).toBe(3);
  });
});

describe('one-time bonus for trying each feature', () => {
  it('finds every feature the stored data has used', () => {
    expect(detectFlowFirsts([], {})).toEqual([]);
    expect(detectFlowFirsts([{ createdAt: now, priority: 'none' }])).toEqual(['task']);
    const all = detectFlowFirsts(
      [{ completed: true, dueDate: now, reminderTime: now, repeatType: 'daily', tagIds: ['a'], priority: 'high', subtasks: [{}], goal: { current: 0, target: 3 } }],
      { notes: [{ type: 'sketch' }], habits: [{ completions: [{ date: '2026-12-30', completed: true }] }], focus: [{ type: 'focus', completedAt: 1, durationSec: 600 }] },
    );
    expect(all).toEqual([...FLOW_FIRSTS]);
  });
  it('pays +10 once per feature, on the day it was first used, and never again', () => {
    const first = mergeFlowFirsts(null, ['task', 'note'], '2026-12-29');
    expect(first).toEqual({ task: '2026-12-29', note: '2026-12-29' });
    const later = mergeFlowFirsts(first, ['task', 'habit'], '2026-12-30');
    expect(later).toEqual({ task: '2026-12-29', note: '2026-12-29', habit: '2026-12-30' });
    const ledger = deriveFlowLedger([], settings, now, { firsts: later });
    expect(ledger['2026-12-29'].firsts).toBe(2);
    expect(computeFlow(ledger, settings, now).points).toBe(30);
    expect(computeFlow(mergeFlowLedger(ledger, deriveFlowLedger([], settings, now, { firsts: later }), '2026-12-30'), settings, now).points).toBe(30);
  });
});
