import { describe, it, expect } from 'vitest';
import type { Note, Folder } from '@/types/note';
import type { Habit } from '@/types/habit';
import { buildCollectionWidgetPayload, COLLECTION_VISIBLE_ROWS, applyWidgetHabitCheckIn } from '@/utils/collectionWidgetPayload';

const today = new Date('2026-10-22T12:00:00');
const note = (id: string, extra: Partial<Note> = {}): Note => ({ id, type: 'regular', title: id,
  content: '<p>Real opening text</p>', voiceRecordings: [], createdAt: today, updatedAt: today, ...extra });
const habit: Habit = { id: 'water', name: 'Drink water', emoji: '💧', color: '#f00', frequency: 'daily',
  completions: [], currentStreak: 0, bestStreak: 0, isArchived: false, createdAt: today.toISOString(), updatedAt: today.toISOString() };
const folders: Folder[] = [{ id: 'inbox', name: 'Inbox', isDefault: true, color: '', createdAt: today },
  { id: 'work', name: 'Work', isDefault: false, color: '', createdAt: today }];

describe('launcher collection widget rules', () => {
  it('does not let an old launcher snapshot overwrite six glasses recorded in the app', () => {
    const fresh = { ...habit, goalType: 'amount' as const, goalAmount: 8, completions: [{ date: '2026-10-22', amount: 6, completed: false }] };
    expect(applyWidgetHabitCheckIn(fresh, { id: 'water', eventId: 'old', date: '2026-10-22', baseAmount: 2, amount: 3, done: false })).toBe(fresh);
  });
  it('accepts an acknowledged-base launcher check-in once', () => {
    const fresh = { ...habit, goalType: 'amount' as const, goalAmount: 8, completions: [{ date: '2026-10-22', amount: 2, completed: false }] };
    const event = { id: 'water', eventId: 'new', date: '2026-10-22', baseAmount: 2, amount: 3, done: false };
    const result = applyWidgetHabitCheckIn(fresh, event);
    expect(result.completions[0].amount).toBe(3);
    expect(applyWidgetHabitCheckIn(result, event).completions[0].amount).toBe(3);
  });
  it('updates the daily dial for every glass without waiting for completion', () => {
    for (const amount of [1, 2, 6, 8]) {
      const result = buildCollectionWidgetPayload([], [], [{ ...habit, goalType: 'amount', goalAmount: 8, goalSettings: { period: 'daily' }, completions: [{ date: '2026-10-22', amount, completed: amount === 8 }] }], today).habits[0];
      expect(result.goalCurrent).toBe(amount);
      expect(result.days.find(d => d.date === result.today)?.amount).toBe(amount);
    }
  });
  it('separates a weekly dial total from the quantity in each weekday', () => {
    const result = buildCollectionWidgetPayload([], [], [{ ...habit, frequency: 'weekly', goalType: 'amount', goalAmount: 20, completions: [{ date: '2026-10-21', amount: 6, completed: false }, { date: '2026-10-22', amount: 2, completed: false }] }], today).habits[0];
    expect(result.goalCurrent).toBe(8);
    expect(result.days.find(d => d.date === result.today)?.amount).toBe(2);
  });
  it('provides the selected habit emoji and unit with today’s partial quantity', () => {
    const result = buildCollectionWidgetPayload([], [], [{ ...habit, goalType: 'amount', goalAmount: 8,
      goalUnit: 'glasses', completions: [{ date: '2026-10-22', completed: false, amount: 3 }] }], today).habits[0];
    expect(result.emoji).toBe('💧');
    expect(result.goalUnit).toBe('glasses');
    expect(result.goalAmount).toBe(8);
    expect(result.goalType).toBe('amount');
    expect(result.days.find(d => d.date === result.today)?.amount).toBe(3);
  });
  it('keeps a non-quantity habit unit empty rather than labeling the dial Days', () => {
    const result = buildCollectionWidgetPayload([], [], [habit], today).habits[0];
    expect(result.goalUnit).toBe('');
    expect(result.goalAmount).toBe(1);
  });
  it('keeps fractional habit amounts through an absolute widget check-in', () => {
    const result = applyWidgetHabitCheckIn(habit, { id: 'water', eventId: 'fraction', date: '2026-10-22', done: false, amount: 1.5 });
    expect(result.completions[0].amount).toBe(1.5);
  });
  it('allocates four visible Notes and three Habits without limiting scrolling data', () => {
    expect(COLLECTION_VISIBLE_ROWS).toEqual({ notes: 4, habits: 3 });
    const payload = buildCollectionWidgetPayload(Array.from({ length: 12 }, (_, i) => note(String(i))), [],
      Array.from({ length: 8 }, (_, i) => ({ ...habit, id: String(i) })), today);
    expect(payload.notes).toHaveLength(12);
    expect(payload.habits).toHaveLength(8);
  });
  it('uses Notes folders and maps the default Inbox while keeping real opening content', () => {
    const result = buildCollectionWidgetPayload([note('a', { folderId: 'inbox' }), note('b', { folderId: 'work' })], folders, [], today);
    expect(result.folders).toEqual([{ id: 'work', name: 'Work' }]);
    expect(result.notes.map(n => n.folderId)).toEqual(['', 'work']);
    expect(result.notes[0].preview).toBe('Real opening text');
  });
  it('never exposes hidden, protected, trashed or archived notes on the launcher', () => {
    expect(buildCollectionWidgetPayload([note('safe'), note('hidden', { isHidden: true }),
      note('private', { isProtected: true }), note('trash', { isDeleted: true }), note('archived', { isArchived: true })], [], [], today)
      .notes.map(n => n.id)).toEqual(['safe']);
  });
  it('shows a seven-day week and locks future and paused check-ins', () => {
    const payload = buildCollectionWidgetPayload([], [], [{ ...habit, pausedRanges: [{ start: '2026-10-21', end: '2026-10-21' }] }], today);
    expect(payload.habits[0].days).toHaveLength(7);
    expect(payload.habits[0].days.filter(d => d.disabled).map(d => d.date)).toEqual(['2026-10-21', '2026-10-23', '2026-10-24', '2026-10-25']);
  });
  it('retries an absolute check-in without double toggles or duplicate date records', () => {
    const event = { id: 'water', eventId: 'event-1', date: '2026-10-22', done: true, amount: 3 };
    const saved = applyWidgetHabitCheckIn(applyWidgetHabitCheckIn({ ...habit,
      completions: [{ date: '2026-10-22', completed: false, note: 'Reflection' }] }, event), event);
    expect(saved.completions).toEqual([{ date: '2026-10-22', completed: true, status: 'done', amount: 3, note: 'Reflection' }]);
  });
});