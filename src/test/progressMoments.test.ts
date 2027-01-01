import { describe, expect, it } from 'vitest';
import { consistencyIndex, gardenGrowth, memoryFor, winsJar } from '@/lib/progressMoments';
import type { FlowDay, FlowLedger } from '@/lib/flowPoints';

const day = (patch: Partial<FlowDay> = {}): FlowDay => ({ added: 0, features: 0, done: 0, onTime: 0, overdue: 0, goal: 5, off: false, ...patch });
const key = (d: number, m = 6) => `2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const settings = { daysOff: [] as number[], vacation: false };

describe('consistency this month', () => {
  it('is 87% when 26 of 30 days had work, with no reset for the missed days', () => {
    const ledger: FlowLedger = { '2026-05-01': day({ done: 1 }) };
    for (let d = 1; d <= 30; d += 1) if (![4, 11, 18, 25].includes(d)) ledger[key(d)] = day({ done: 1 });
    expect(consistencyIndex(ledger, settings, new Date(2026, 5, 30))).toEqual({ active: 26, total: 30, percent: 87 });
  });
  it('counts habits, notes and focus as work, but not only adding a task', () => {
    const ledger: FlowLedger = { [key(1)]: day({ habits: 1 }), [key(2)]: day({ notes: 1 }), [key(3)]: day({ focus: 1 }), [key(4)]: day({ added: 3 }) };
    expect(consistencyIndex(ledger, settings, new Date(2026, 5, 4))).toEqual({ active: 3, total: 4, percent: 75 });
  });
  it('starts counting on the first day the person used the app', () => {
    const ledger: FlowLedger = { [key(20)]: day({ done: 2 }), [key(21)]: day({ done: 1 }) };
    expect(consistencyIndex(ledger, settings, new Date(2026, 5, 22))).toEqual({ active: 2, total: 3, percent: 67 });
  });
  it('leaves out a day off without work', () => {
    const ledger: FlowLedger = { '2026-05-01': day({ done: 1 }), [key(1)]: day({ done: 1 }) };
    // 1 June 2026 is a Monday; Sunday the 7th is the day off.
    expect(consistencyIndex(ledger, { ...settings, daysOff: [0] }, new Date(2026, 5, 7)).total).toBe(6);
  });
});

describe('wins jar', () => {
  it('keeps every finished task as a win and names those of the last 60 days, newest first', () => {
    const now = new Date(2026, 5, 30);
    const ledger: FlowLedger = { '2026-01-10': day({ done: 100 }), [key(10)]: day({ done: 30 }), [key(29)]: day({ done: 10 }) };
    const jar = winsJar(ledger, [
      { id: 'a', text: 'Old win', completed: true, completedAt: new Date(2026, 0, 10) },
      { id: 'b', text: 'Pay rent', completed: true, completedAt: new Date(2026, 5, 10) },
      { id: 'c', text: 'Call mum', completed: true, completedAt: new Date(2026, 5, 29) },
      { id: 'd', text: 'Not done', completed: false },
    ], now);
    expect(jar.total).toBe(140);
    expect(jar.recent).toBe(40);
    expect(jar.wins.map(win => win.text)).toEqual(['Call mum', 'Pay rent']);
  });
});

describe('memory', () => {
  const now = new Date(2027, 0, 1);
  it('prefers one year ago over six months ago', () => {
    const memory = memoryFor([
      { text: 'Plan the move', completed: true, completedAt: new Date(2026, 0, 1) },
      { text: 'Half year', completed: true, completedAt: new Date(2026, 6, 1) },
    ], [], now);
    expect(memory).toEqual({ kind: 'task', span: 'year', title: 'Plan the move', date: '2026-01-01' });
  });
  it('falls back to six months ago and accepts a note', () => {
    expect(memoryFor([], [{ title: 'Ideas for the shop', createdAt: new Date(2026, 6, 2) }], now)).toEqual({ kind: 'note', span: 'halfYear', title: 'Ideas for the shop', date: '2026-07-02' });
  });
  it('never shows private, deleted or untitled notes, unfinished tasks or other dates', () => {
    expect(memoryFor(
      [{ text: 'Open task', completed: false, completedAt: new Date(2026, 0, 1) }, { text: 'Too far', completed: true, completedAt: new Date(2026, 0, 9) }],
      [{ title: 'Secret', createdAt: new Date(2026, 0, 1), isProtected: true }, { title: 'Hidden', createdAt: new Date(2026, 0, 1), isHidden: true },
        { title: 'Gone', createdAt: new Date(2026, 0, 1), isDeleted: true }, { title: '  ', createdAt: new Date(2026, 0, 1) }],
      now,
    )).toBeNull();
  });
});

describe('life garden', () => {
  it('grows 1 per finished task and 2 per focus session, a full tree every 30', () => {
    const garden = gardenGrowth({ [key(1)]: day({ done: 20 }), [key(2)]: day({ done: 5, focus: 10 }) }, new Date(2026, 5, 30));
    expect(garden).toEqual({ growth: 45, trees: 1, percent: 50 });
  });
  it('never shrinks on days without work', () => {
    const ledger: FlowLedger = { [key(1)]: day({ done: 12 }) };
    expect(gardenGrowth(ledger, new Date(2026, 11, 30))).toEqual(gardenGrowth(ledger, new Date(2026, 5, 1)));
  });
});
