// Keeps this phone's alarms in step with the tasks saved in the account, so a
// reminder time or picture changed anywhere is what rings here.
import { Capacitor } from '@capacitor/core';
import type { TodoItem } from '@/types/note';
import { getAccountUserId } from '@/utils/accountStore';

const STORE_KEY = 'flowist_alarm_signatures_v1';
type Known = Record<string, string>;

const reminderMs = (task: TodoItem) => (task.reminderTime ? new Date(task.reminderTime).getTime() : NaN);

export const alarmSignature = (task: TodoItem) =>
  [reminderMs(task), task.text, task.imageUrl ?? '', task.priority ?? '', task.isUrgent ? 1 : 0].join('|');

export const planAlarmReconcile = (tasks: TodoItem[], known: Known, now = Date.now(), authoritative = false) => {
  const next: Known = {};
  const schedule: TodoItem[] = [];
  const cancel: string[] = [];
  const byId = new Map(tasks.map(task => [task.id, task]));
  for (const task of tasks) {
    const at = reminderMs(task);
    if (task.completed || !Number.isFinite(at) || at <= now) continue;
    const signature = alarmSignature(task);
    next[task.id] = signature;
    if (known[task.id] !== signature) schedule.push(task);
  }
  // An empty read is treated as "not loaded yet", never as "everything was deleted".
  if (tasks.length || authoritative) {
    for (const id of Object.keys(known)) {
      if (next[id]) continue;
      const task = byId.get(id);
      // A reminder whose time simply passed may be ringing or snoozed: leave it alone.
      if (!task || task.completed || !task.reminderTime) cancel.push(id);
    }
  } else Object.assign(next, known);
  return { schedule, cancel, next };
};

const readKnown = (key: string): Known => {
  try { return JSON.parse(localStorage.getItem(key) || '{}'); } catch { return {}; }
};

let running = false;
let again = false;
let loaded = false;
export const reconcileTaskAlarms = async () => {
  if (running) { again = true; return; }
  running = true;
  try {
    const { loadTodoItems } = await import('@/utils/todoItemsStorage');
    const { scheduleTaskReminder, cancelTaskReminder } = await import('@/utils/reminderScheduler');
    const owner = getAccountUserId() || 'device';
    const key = `${STORE_KEY}:${owner}`;
    const tasks = await loadTodoItems();
    if ((getAccountUserId() || 'device') !== owner) return;
    const plan = planAlarmReconcile(tasks, readKnown(key), Date.now(), loaded);
    for (const id of plan.cancel) await cancelTaskReminder(id).catch(() => {});
    for (const task of plan.schedule) {
      await scheduleTaskReminder(task.id, task.text, new Date(task.reminderTime!), task.isUrgent, task.priority, true).catch(() => { delete plan.next[task.id]; });
    }
    localStorage.setItem(key, JSON.stringify(plan.next));
  } catch (error) {
    console.warn('[Alarm] Could not refresh alarms from saved tasks', error);
  } finally {
    running = false;
    if (again) { again = false; void reconcileTaskAlarms(); }
  }
};

let installed = false;
export const installAlarmReconcile = () => {
  if (installed || !Capacitor.isNativePlatform()) return;
  installed = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const run = () => { clearTimeout(timer); timer = setTimeout(() => void reconcileTaskAlarms(), 800); };
  ['tasksUpdated', 'tasksRestored', 'accountHydrated'].forEach(name => window.addEventListener(name, () => { loaded = true; run(); }));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) run(); });
  run();
};
