/**
 * The four calm Progress cards next to Flow Points: a memory from one year or six months ago, the Wins Jar,
 * this month's consistency and the Life Garden. Pure rules only; counts come from the Flow ledger, which never
 * shrinks, so a win, an active day or a grown tree is never taken back.
 */
import { dayKey, type FlowLedger, type FlowSettings } from '@/lib/flowPoints';

export const WINS_WINDOW_DAYS = 60;
export const WINS_LIST_LIMIT = 40;
/** Growth needed for one full tree: a finished task adds 1, a focus session adds 2. */
export const TREE_GROWTH = 30;
export const FOCUS_GROWTH = 2;
/** A memory may sit this many days either side of the exact date. */
export const MEMORY_WINDOW_DAYS = 3;

export interface MomentTask { id?: string; text?: unknown; completed?: boolean; completedAt?: unknown }
export interface MomentNote { id?: string; title?: unknown; createdAt?: unknown; isDeleted?: boolean; isHidden?: boolean; isProtected?: boolean; isArchived?: boolean }

export interface Consistency { active: number; total: number; percent: number }
export interface WinsJar { total: number; recent: number; wins: Array<{ id: string; text: string; date: string }> }
export interface Memory { kind: 'task' | 'note'; span: 'year' | 'halfYear'; title: string; date: string }
export interface Garden { growth: number; trees: number; percent: number }
export interface ProgressMoments { consistency: Consistency; jar: WinsJar; memory: Memory | null; garden: Garden }

const KEY = /^\d{4}-\d{2}-\d{2}$/;
const fromKey = (key: string): Date => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (date: Date, days: number): Date => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
const toDate = (value: unknown): Date | null => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value as string | number);
  return isNaN(date.getTime()) ? null : date;
};
const label = (value: unknown): string => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '');
const worked = (day: FlowLedger[string] | undefined): boolean => !!day && (day.done || 0) + (day.habits || 0) + (day.notes || 0) + (day.focus || 0) > 0;

/**
 * Share of this month's days with real work (a finished task, habit check-in, note or focus session).
 * Counting starts on the first day the person ever used the app, and a day off without work is left out,
 * so neither joining mid-month nor resting lowers the number.
 */
export const consistencyIndex = (ledger: FlowLedger, settings: Pick<FlowSettings, 'daysOff' | 'vacation' | 'vacationSince'>, now: Date): Consistency => {
  const today = dayKey(now);
  const first = Object.keys(ledger).filter(key => KEY.test(key)).sort()[0];
  let date = new Date(now.getFullYear(), now.getMonth(), 1);
  if (first && first > dayKey(date) && first <= today) date = fromKey(first);
  let active = 0; let total = 0;
  for (; dayKey(date) <= today; date = addDays(date, 1)) {
    const key = dayKey(date);
    const record = ledger[key];
    if (worked(record)) { active += 1; total += 1; continue; }
    const off = record?.off || settings.daysOff.includes(date.getDay()) || (settings.vacation && !!settings.vacationSince && key >= settings.vacationSince);
    if (!off) total += 1;
  }
  return { active, total, percent: total > 0 ? Math.round((active / total) * 100) : 0 };
};

/** Every finished task ever counts as a win; the list names the ones from the last 60 days, newest first. */
export const winsJar = (ledger: FlowLedger, tasks: MomentTask[], now: Date): WinsJar => {
  const today = dayKey(now);
  const since = dayKey(addDays(now, -(WINS_WINDOW_DAYS - 1)));
  let total = 0; let recent = 0;
  for (const [key, day] of Object.entries(ledger)) {
    if (!KEY.test(key) || key > today) continue;
    total += day.done || 0;
    if (key >= since) recent += day.done || 0;
  }
  const wins: WinsJar['wins'] = [];
  for (const task of tasks) {
    const finished = task.completed ? toDate(task.completedAt) : null;
    const text = label(task.text);
    if (!finished || !text) continue;
    const date = dayKey(finished);
    if (date >= since && date <= today) wins.push({ id: String(task.id ?? `${date}-${text}`), text, date });
  }
  wins.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  return { total, recent, wins: wins.slice(0, WINS_LIST_LIMIT) };
};

/** A finished task or a note from one year ago, else from six months ago; private notes never surface. */
export const memoryFor = (tasks: MomentTask[], notes: MomentNote[], now: Date): Memory | null => {
  const items: Array<{ kind: Memory['kind']; title: string; at: Date }> = [];
  for (const task of tasks) {
    const at = task.completed ? toDate(task.completedAt) : null;
    const title = label(task.text);
    if (at && title) items.push({ kind: 'task', title, at });
  }
  for (const note of notes) {
    if (note.isDeleted || note.isHidden || note.isProtected || note.isArchived) continue;
    const at = toDate(note.createdAt);
    const title = label(note.title);
    if (at && title) items.push({ kind: 'note', title, at });
  }
  const targets: Array<{ span: Memory['span']; date: Date }> = [
    { span: 'year', date: new Date(now.getFullYear() - 1, now.getMonth(), now.getDate()) },
    { span: 'halfYear', date: new Date(now.getFullYear(), now.getMonth() - 6, now.getDate()) },
  ];
  for (const target of targets) {
    let best: { item: typeof items[number]; gap: number } | null = null;
    for (const item of items) {
      const gap = Math.abs(Math.round((fromKey(dayKey(item.at)).getTime() - target.date.getTime()) / 86400000));
      if (gap <= MEMORY_WINDOW_DAYS && (!best || gap < best.gap)) best = { item, gap };
    }
    if (best) return { kind: best.item.kind, span: target.span, title: best.item.title, date: dayKey(best.item.at) };
  }
  return null;
};

/** Finished tasks and focus sessions grow one tree after another; nothing ever makes the garden smaller. */
export const gardenGrowth = (ledger: FlowLedger, now: Date): Garden => {
  const today = dayKey(now);
  let growth = 0;
  for (const [key, day] of Object.entries(ledger)) if (KEY.test(key) && key <= today) growth += (day.done || 0) + (day.focus || 0) * FOCUS_GROWTH;
  return { growth, trees: Math.floor(growth / TREE_GROWTH), percent: Math.round(((growth % TREE_GROWTH) / TREE_GROWTH) * 100) };
};

export const computeMoments = (ledger: FlowLedger, settings: FlowSettings, tasks: MomentTask[], notes: MomentNote[], now: Date): ProgressMoments => ({
  consistency: consistencyIndex(ledger, settings, now),
  jar: winsJar(ledger, tasks, now),
  memory: memoryFor(tasks, notes, now),
  garden: gardenGrowth(ledger, now),
});
