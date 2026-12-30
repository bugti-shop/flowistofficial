/**
 * Flow Points: the one progress system. Pure rules only — points, levels, daily/weekly goals and their streaks
 * are all computed from a per-day ledger, so every device reading the same ledger shows the same numbers.
 */

export const FLOW_LEVELS = [
  { key: 'starter', min: 0 },
  { key: 'planner', min: 500 },
  { key: 'builder', min: 2500 },
  { key: 'achiever', min: 5000 },
  { key: 'pro', min: 7500 },
  { key: 'master', min: 10000 },
  { key: 'grandmaster', min: 20000 },
  { key: 'flowist', min: 50000 },
] as const;

export type FlowLevelKey = typeof FLOW_LEVELS[number]['key'];

export const FLOW_RULES = {
  addTask: 1,
  feature: 1,
  completeOnTime: 5,
  completeLate: 2,
  dailyGoal: 10,
  weeklyGoal: 25,
  streakBonusCap: 10,
  overduePerTask: 2,
  overdueDailyCap: 20,
  overdueAfterDays: 5,
  habitDone: 3,
  noteAdded: 2,
  notesDailyCap: 10,
  focusSession: 3,
  focusMinSeconds: 300,
  focusDailyCap: 8,
  firstUse: 10,
} as const;

/** Every feature that pays a one-time bonus the first time it is used. */
export const FLOW_FIRSTS = [
  'task', 'finish', 'dueDate', 'reminder', 'repeat', 'tag', 'priority', 'subtask', 'taskGoal',
  'note', 'sketch', 'habit', 'habitDone', 'focus',
] as const;
export type FlowFirstKey = typeof FLOW_FIRSTS[number];
/** Feature -> the day its bonus was earned. Never shrinks. */
export type FlowFirsts = Partial<Record<FlowFirstKey, string>>;

export interface FlowSettings {
  enabled: boolean;
  dailyGoal: number;
  weeklyGoal: number;
  /** Weekdays (0 = Sunday) that never break a streak. */
  daysOff: number[];
  vacation: boolean;
  /** First day of the current vacation, so days nobody opened the app still count as off. */
  vacationSince?: string;
  celebrations: boolean;
}

export const DEFAULT_FLOW_SETTINGS: FlowSettings = {
  enabled: true, dailyGoal: 5, weeklyGoal: 25, daysOff: [], vacation: false, celebrations: true,
};

export interface FlowDay {
  added: number;
  features: number;
  done: number;
  onTime: number;
  /** Tasks five or more days overdue on that day. */
  overdue: number;
  /** Habit check-ins, notes written, focus sessions finished and features tried for the first time that day. */
  habits?: number;
  notes?: number;
  focus?: number;
  firsts?: number;
  /** Daily goal in force that day; 0 means goals were off. */
  goal: number;
  /** Day off or vacation: cannot break a streak. */
  off: boolean;
}

export type FlowLedger = Record<string, FlowDay>;

export interface FlowTask {
  completed?: boolean;
  createdAt?: unknown;
  completedAt?: unknown;
  dueDate?: unknown;
  reminderTime?: unknown;
  repeatType?: unknown;
  advancedRepeat?: unknown;
  tags?: unknown[];
  tagIds?: unknown[];
  priority?: unknown;
  subtasks?: unknown[];
  goal?: unknown;
}

export interface FlowHabit { completions?: Array<{ date?: string; completed?: boolean; status?: unknown }> }
export interface FlowNote { createdAt?: unknown; type?: unknown; isDeleted?: boolean }
export interface FlowFocus { type?: unknown; completedAt?: unknown; durationSec?: unknown }
export interface FlowActivity { habits?: FlowHabit[]; notes?: FlowNote[]; focus?: FlowFocus[]; firsts?: FlowFirsts }

const pad = (value: number) => (value < 10 ? `0${value}` : String(value));
export const dayKey = (date: Date): string => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const fromKey = (key: string): Date => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (date: Date, days: number): Date => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
const toDate = (value: unknown): Date | null => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value as string | number);
  return isNaN(date.getTime()) ? null : date;
};
const clampGoal = (value: unknown, fallback: number): number => {
  const number = Math.floor(Number(value));
  return Number.isFinite(number) && number >= 0 ? Math.min(number, 999) : fallback;
};

export const normalizeFlowSettings = (value: unknown): FlowSettings => {
  const raw = (value && typeof value === 'object' ? value : {}) as Partial<FlowSettings>;
  return {
    enabled: raw.enabled !== false,
    dailyGoal: clampGoal(raw.dailyGoal, DEFAULT_FLOW_SETTINGS.dailyGoal),
    weeklyGoal: clampGoal(raw.weeklyGoal, DEFAULT_FLOW_SETTINGS.weeklyGoal),
    daysOff: Array.isArray(raw.daysOff) ? [...new Set(raw.daysOff.filter(day => Number.isInteger(day) && day >= 0 && day <= 6))].sort() : [],
    vacation: raw.vacation === true,
    vacationSince: raw.vacation === true && typeof raw.vacationSince === 'string' ? raw.vacationSince : undefined,
    celebrations: raw.celebrations !== false,
  };
};

const repeats = (task: FlowTask): boolean => (!!task.repeatType && task.repeatType !== 'none') || !!task.advancedRepeat;
const tagged = (task: FlowTask): boolean => (Array.isArray(task.tags) && task.tags.length > 0) || (Array.isArray(task.tagIds) && task.tagIds.length > 0);
const usesFeature = (task: FlowTask): boolean => !!task.reminderTime || repeats(task) || tagged(task);
const habitDone = (record: { completed?: boolean; status?: unknown }): boolean => record.status ? record.status === 'done' : record.completed === true;
const realFocus = (session: FlowFocus): boolean => session.type === 'focus' && Number(session.durationSec) >= FLOW_RULES.focusMinSeconds;

/** Which one-time feature bonuses the stored data has earned so far. */
export const detectFlowFirsts = (tasks: FlowTask[], activity: FlowActivity = {}): FlowFirstKey[] => {
  const found = new Set<FlowFirstKey>();
  for (const task of tasks) {
    found.add('task');
    if (task.completed) found.add('finish');
    if (task.dueDate) found.add('dueDate');
    if (task.reminderTime) found.add('reminder');
    if (repeats(task)) found.add('repeat');
    if (tagged(task)) found.add('tag');
    if (task.priority && task.priority !== 'none') found.add('priority');
    if (Array.isArray(task.subtasks) && task.subtasks.length > 0) found.add('subtask');
    if (task.goal) found.add('taskGoal');
  }
  for (const note of activity.notes || []) { found.add('note'); if (note.type === 'sketch') found.add('sketch'); }
  for (const habit of activity.habits || []) { found.add('habit'); if ((habit.completions || []).some(habitDone)) found.add('habitDone'); }
  if ((activity.focus || []).some(realFocus)) found.add('focus');
  return FLOW_FIRSTS.filter(key => found.has(key));
};

/** Adds newly earned bonuses on today's date; a bonus already earned keeps its day even if the item is deleted. */
export const mergeFlowFirsts = (stored: FlowFirsts | null | undefined, detected: FlowFirstKey[], today: string): FlowFirsts => {
  const merged: FlowFirsts = {};
  for (const key of FLOW_FIRSTS) {
    const saved = stored?.[key];
    if (typeof saved === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(saved)) merged[key] = saved;
    else if (detected.includes(key)) merged[key] = today;
  }
  return merged;
};

const emptyDay = (goal: number, off: boolean): FlowDay => ({ added: 0, features: 0, done: 0, onTime: 0, overdue: 0, habits: 0, notes: 0, focus: 0, firsts: 0, goal, off });

/** What the stored tasks, habits, notes and focus sessions say happened on each day. */
export const deriveFlowLedger = (tasks: FlowTask[], settings: FlowSettings, now: Date, activity: FlowActivity = {}): FlowLedger => {
  const ledger: FlowLedger = {};
  const today = dayKey(now);
  const day = (key: string): FlowDay => (ledger[key] ||= emptyDay(settings.dailyGoal, settings.daysOff.includes(fromKey(key).getDay())));
  const overdueBefore = dayKey(addDays(now, -FLOW_RULES.overdueAfterDays));
  day(today).off = settings.vacation || day(today).off;
  for (const task of tasks) {
    const created = toDate(task.createdAt);
    if (created && dayKey(created) <= today) {
      const record = day(dayKey(created));
      record.added += 1;
      if (usesFeature(task)) record.features += 1;
    }
    const due = toDate(task.dueDate);
    if (task.completed) {
      const completed = toDate(task.completedAt);
      if (completed && dayKey(completed) <= today) {
        const record = day(dayKey(completed));
        record.done += 1;
        if (!due || dayKey(completed) <= dayKey(due)) record.onTime += 1;
      }
    } else if (due && dayKey(due) <= overdueBefore) {
      day(today).overdue += 1;
    }
  }
  for (const habit of activity.habits || []) {
    const counted = new Set<string>();
    for (const record of habit.completions || []) {
      const key = record.date;
      if (!key || !/^\d{4}-\d{2}-\d{2}$/.test(key) || key > today || counted.has(key) || !habitDone(record)) continue;
      counted.add(key);
      day(key).habits! += 1;
    }
  }
  for (const note of activity.notes || []) {
    const created = toDate(note.createdAt);
    if (created && !note.isDeleted && dayKey(created) <= today) day(dayKey(created)).notes! += 1;
  }
  for (const session of activity.focus || []) {
    const finished = toDate(session.completedAt);
    if (finished && realFocus(session) && dayKey(finished) <= today) day(dayKey(finished)).focus! += 1;
  }
  for (const key of Object.values(activity.firsts || {})) {
    if (key && key <= today) day(key).firsts! += 1;
  }
  return ledger;
};

/**
 * Keeps the highest count ever seen for each day, so deleting a finished task later never takes points back.
 * Past days keep the goal they were played under; today follows the current settings.
 */
export const mergeFlowLedger = (stored: FlowLedger | null | undefined, derived: FlowLedger, today: string): FlowLedger => {
  const merged: FlowLedger = { ...(stored || {}) };
  for (const [key, next] of Object.entries(derived)) {
    const previous = merged[key];
    if (!previous) { merged[key] = next; continue; }
    merged[key] = {
      added: Math.max(previous.added || 0, next.added),
      features: Math.max(previous.features || 0, next.features),
      done: Math.max(previous.done || 0, next.done),
      onTime: Math.max(previous.onTime || 0, next.onTime),
      overdue: Math.max(previous.overdue || 0, next.overdue),
      habits: Math.max(previous.habits || 0, next.habits || 0),
      notes: Math.max(previous.notes || 0, next.notes || 0),
      focus: Math.max(previous.focus || 0, next.focus || 0),
      firsts: Math.max(previous.firsts || 0, next.firsts || 0),
      goal: key === today ? next.goal : previous.goal,
      off: key === today ? next.off : previous.off,
    };
  }
  return merged;
};

export const flowLedgersEqual = (a: FlowLedger, b: FlowLedger): boolean => JSON.stringify(a) === JSON.stringify(b);

export const flowLevelFor = (points: number) => {
  let index = 0;
  for (let i = 0; i < FLOW_LEVELS.length; i += 1) if (points >= FLOW_LEVELS[i].min) index = i;
  const level = FLOW_LEVELS[index];
  const next = FLOW_LEVELS[index + 1];
  return {
    index,
    key: level.key as FlowLevelKey,
    nextKey: next ? (next.key as FlowLevelKey) : null,
    toNext: next ? next.min - points : 0,
    progress: next ? Math.min(1, (points - level.min) / (next.min - level.min)) : 1,
  };
};

export interface FlowSummary {
  points: number;
  peakPoints: number;
  level: ReturnType<typeof flowLevelFor>;
  /** Running total at the end of each of the last seven days, oldest first. */
  trend: Array<{ date: string; points: number; change: number }>;
  daily: { done: number; goal: number; met: boolean; off: boolean; streak: number; longest: number; todayPoints: number };
  weekly: { done: number; goal: number; met: boolean; streak: number; longest: number };
  days: Array<{ date: string; done: number; goal: number }>;
  weeks: Array<{ start: string; done: number }>;
}

const MAX_DAYS = 365 * 5;

export const computeFlow = (ledger: FlowLedger, settings: FlowSettings, now: Date, weekStartsOn = 0): FlowSummary => {
  const today = dayKey(now);
  const keys = Object.keys(ledger).filter(key => /^\d{4}-\d{2}-\d{2}$/.test(key) && key <= today).sort();
  let cursor = keys.length ? fromKey(keys[0]) : fromKey(today);
  const earliest = addDays(fromKey(today), -MAX_DAYS);
  if (cursor < earliest) cursor = earliest;

  let points = 0;
  let peakPoints = 0;
  let streak = 0; let longest = 0;
  let weekStreak = 0; let weekLongest = 0;
  let weekDone = 0; let weekMet = false; let weekAllOff = true; let weekStart = dayKey(cursor);
  const history: Array<{ date: string; points: number; change: number; done: number; goal: number }> = [];
  const weeks: Array<{ start: string; done: number }> = [];
  let todayRecord = emptyDay(settings.dailyGoal, settings.vacation || settings.daysOff.includes(now.getDay()));
  let todayMet = false; let todayPoints = 0;

  for (let date = cursor; dayKey(date) <= today; date = addDays(date, 1)) {
    const key = dayKey(date);
    const isToday = key === today;
    if (date.getDay() === weekStartsOn || key === dayKey(cursor)) { weekDone = 0; weekMet = false; weekAllOff = true; weekStart = key; }
    const onVacation = settings.vacation && (isToday || (!!settings.vacationSince && key >= settings.vacationSince));
    const record = ledger[key] || emptyDay(settings.dailyGoal, onVacation || settings.daysOff.includes(date.getDay()));
    const goal = isToday ? settings.dailyGoal : record.goal;
    const off = isToday ? (settings.vacation || settings.daysOff.includes(date.getDay())) : (record.off || onVacation);

    let change = record.added * FLOW_RULES.addTask + record.features * FLOW_RULES.feature
      + record.onTime * FLOW_RULES.completeOnTime + Math.max(0, record.done - record.onTime) * FLOW_RULES.completeLate
      + (record.habits || 0) * FLOW_RULES.habitDone
      + Math.min(FLOW_RULES.notesDailyCap, record.notes || 0) * FLOW_RULES.noteAdded
      + Math.min(FLOW_RULES.focusDailyCap, record.focus || 0) * FLOW_RULES.focusSession
      + (record.firsts || 0) * FLOW_RULES.firstUse
      - Math.min(FLOW_RULES.overdueDailyCap, record.overdue * FLOW_RULES.overduePerTask);

    const met = goal > 0 && record.done >= goal;
    if (met) {
      streak += 1;
      change += FLOW_RULES.dailyGoal + Math.min(streak - 1, FLOW_RULES.streakBonusCap);
    } else if (!off && goal > 0 && !isToday) {
      streak = 0;
    }
    longest = Math.max(longest, streak);

    if (!off) weekAllOff = false;
    weekDone += record.done;
    if (!weekMet && settings.weeklyGoal > 0 && weekDone >= settings.weeklyGoal) {
      weekMet = true; weekStreak += 1; weekLongest = Math.max(weekLongest, weekStreak);
      change += FLOW_RULES.weeklyGoal;
    }
    const weekEnds = addDays(date, 1).getDay() === weekStartsOn;
    if (weekEnds && !isToday && !weekMet && !weekAllOff && settings.weeklyGoal > 0) weekStreak = 0;
    if (weekEnds || isToday) weeks.push({ start: weekStart, done: weekDone });

    const before = points;
    points = Math.max(0, points + change);
    peakPoints = Math.max(peakPoints, points);
    history.push({ date: key, points, change: points - before, done: record.done, goal });
    if (isToday) { todayRecord = { ...record, goal, off }; todayMet = met; todayPoints = points - before; }
  }

  const lastSeven: FlowSummary['trend'] = [];
  const days: FlowSummary['days'] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const key = dayKey(addDays(now, -offset));
    const entry = history.find(item => item.date === key);
    lastSeven.push({ date: key, points: entry ? entry.points : 0, change: entry ? entry.change : 0 });
    days.push({ date: key, done: entry ? entry.done : 0, goal: entry ? entry.goal : settings.dailyGoal });
  }

  return {
    points,
    peakPoints,
    level: flowLevelFor(points),
    trend: lastSeven,
    daily: { done: todayRecord.done, goal: settings.dailyGoal, met: todayMet, off: todayRecord.off, streak, longest, todayPoints },
    weekly: { done: weekDone, goal: settings.weeklyGoal, met: weekMet, streak: weekStreak, longest: weekLongest },
    days,
    weeks: weeks.slice(-4),
  };
};

/** Marks every day of a finished vacation as off, so ending it never breaks the streak it protected. */
export const sealVacation = (ledger: FlowLedger, settings: FlowSettings, now: Date): FlowLedger => {
  if (!settings.vacationSince) return ledger;
  const sealed: FlowLedger = { ...ledger };
  const today = dayKey(now);
  let guard = 0;
  for (let date = fromKey(settings.vacationSince); dayKey(date) < today && guard < MAX_DAYS; date = addDays(date, 1), guard += 1) {
    const key = dayKey(date);
    sealed[key] = { ...(sealed[key] || emptyDay(settings.dailyGoal, true)), off: true };
  }
  return sealed;
};
