import { describe, expect, it } from 'vitest';
import {
  computeFlow, deriveFlowLedger, flowLevelFor, mergeFlowLedger, normalizeFlowSettings, sealVacation,
  DEFAULT_FLOW_SETTINGS, FLOW_LEVELS, type FlowDay, type FlowLedger,
} from '@/lib/flowPoints';

const now = new Date(2026, 11, 30, 12); // Wednesday
const day = (patch: Partial<FlowDay>): FlowDay => ({ added: 0, features: 0, done: 0, onTime: 0, overdue: 0, goal: 5, off: false, ...patch });
const settings = DEFAULT_FLOW_SETTINGS;

describe('Flow Points levels', () => {
  it('uses the eight levels from Beginner to Enlightened', () => {
    expect(FLOW_LEVELS.map(level => [level.key, level.min])).toEqual([
      ['beginner', 0], ['novice', 500], ['intermediate', 2500], ['professional', 5000],
      ['expert', 7500], ['master', 10000], ['grandMaster', 20000], ['enlightened', 50000],
    ]);
    expect(flowLevelFor(499).key).toBe('beginner');
    expect(flowLevelFor(500).key).toBe('novice');
    expect(flowLevelFor(120).toNext).toBe(380);
    expect(flowLevelFor(50000)).toMatchObject({ key: 'enlightened', nextKey: null, toNext: 0 });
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
