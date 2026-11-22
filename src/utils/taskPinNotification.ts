/**
 * Ongoing "pinned task" notifications. A task with `pinnedNotification` stays in the
 * notification drawer and on the lock screen until it is completed, deleted or unpinned.
 * Reconciled from stored tasks on every task change and app resume.
 */
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { TodoItem } from '@/types/note';
import { deadlineBadgeCount, earlyDeadlineTime } from './taskAccountability';
import { setDeadlineBadge, nativeTaskPins } from './accountabilityNative';

export const PIN_CHANNEL_ID = 'flowist_pinned_tasks_lockscreen_v2';
const PIN_ID_BASE = 700_000_000;

/** Stable positive notification id for a task. */
export const pinNotificationId = (taskId: string): number => {
  let h = 0;
  for (let i = 0; i < taskId.length; i++) h = (h * 31 + taskId.charCodeAt(i)) | 0;
  return PIN_ID_BASE + (Math.abs(h) % 99_000_000);
};

/** Tasks that should currently show a pinned notification. */
export const tasksToPin = (tasks: TodoItem[]): TodoItem[] =>
  tasks.filter((t) => t.pinnedNotification && !t.completed && !(t as any).deletedAt);

let channelReady = false;
let shown = new Map<number, string>();

export const reconcilePinnedTaskNotifications = async (tasks: TodoItem[]) => {
  if (!Capacitor.isNativePlatform()) return;
  try {
    if (Capacitor.getPlatform() === 'android') {
      const permission = await LocalNotifications.checkPermissions();
      if (permission.display !== 'granted' && tasksToPin(tasks).length) {
        if ((await LocalNotifications.requestPermissions()).display !== 'granted') return;
      }
      await nativeTaskPins.reconcileTaskPins({ pins: tasksToPin(tasks).map(t => ({ id: pinNotificationId(t.id), taskId: t.id, text: t.text })) });
      return;
    }
    if (!channelReady && Capacitor.getPlatform() === 'android') {
      await LocalNotifications.createChannel({
        id: PIN_CHANNEL_ID, name: 'Pinned tasks', description: 'Tasks pinned to the notification bar',
        importance: 3, visibility: 1, vibration: false,
      });
      channelReady = true;
    }
    const wanted = new Map(tasksToPin(tasks).map((t) => [pinNotificationId(t.id), t] as const));
    const stale = [...shown.keys()].filter((id) => !wanted.has(id));
    // Also clear any leftover pins from a previous app run.
    try {
      const delivered = await LocalNotifications.getDeliveredNotifications();
      delivered.notifications.forEach((n) => {
        if (n.id >= PIN_ID_BASE && n.id < PIN_ID_BASE + 99_000_000 && !wanted.has(n.id) && !stale.includes(n.id)) stale.push(n.id);
      });
    } catch { /* not supported */ }
    if (stale.length) {
      await LocalNotifications.cancel({ notifications: stale.map((id) => ({ id })) });
      await LocalNotifications.removeDeliveredNotifications?.({ notifications: stale.map((id) => ({ id, title: '', body: '' })) as any }).catch(() => {});
    }
    stale.forEach((id) => shown.delete(id));
    const toPost = [...wanted].filter(([id, t]) => shown.get(id) !== t.text);
    if (toPost.length) {
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') {
        const req = await LocalNotifications.requestPermissions();
        if (req.display !== 'granted') return;
      }
      await LocalNotifications.schedule({
        notifications: toPost.map(([id, t]) => ({
          id, title: t.text || 'Task', body: 'Pinned task — tap to open',
          channelId: PIN_CHANNEL_ID, ongoing: true, autoCancel: false,
          extra: { taskId: t.id, type: 'pinned-task' },
        })),
      });
      toPost.forEach(([id, t]) => shown.set(id, t.text));
    }
  } catch (e) {
    console.warn('Pinned task notification failed', e);
  }
};

let installed = false;
const earlyShown = new Map<number, string>();
const reconcileEarlyAlerts = async (tasks: TodoItem[]) => {
  const wanted = tasks.filter(t => t.earlyDeadlineAlert).flatMap(t => {
    const at = earlyDeadlineTime(t);
    return at && at.getTime() > Date.now() ? [{ task: t, at, id: pinNotificationId(t.id) - 100_000_000 }] : [];
  });
  const pending = await LocalNotifications.getPending();
  const stale = pending.notifications.filter(n => n.id >= 600_000_000 && n.id < 699_000_000 && !wanted.some(w => w.id === n.id));
  if (stale.length) await LocalNotifications.cancel({ notifications: stale.map(n => ({ id: n.id })) });
  stale.forEach(n => earlyShown.delete(n.id));
  const changed = wanted.filter(w => earlyShown.get(w.id) !== `${w.at.toISOString()}:${w.task.text}`);
  if (!changed.length) return;
  if ((await LocalNotifications.checkPermissions()).display !== 'granted') return;
  await LocalNotifications.schedule({ notifications: changed.map(w => ({ id: w.id, title: '2 hours until your deadline', body: w.task.text, schedule: { at: w.at }, extra: { taskId: w.task.id, type: 'early-deadline' } })) });
  changed.forEach(w => earlyShown.set(w.id, `${w.at.toISOString()}:${w.task.text}`));
};
/** Keep pinned notifications in step with stored tasks. */
export const installPinnedTaskNotifications = () => {
  if (installed || !Capacitor.isNativePlatform()) return;
  installed = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const run = () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const { loadTodoItems } = await import('@/utils/todoItemsStorage');
      const tasks = await loadTodoItems();
      await reconcilePinnedTaskNotifications(tasks);
      await setDeadlineBadge(deadlineBadgeCount(tasks)).catch(() => {});
      await reconcileEarlyAlerts(tasks).catch(() => {});
    }, 400);
  };
  window.addEventListener('tasksUpdated', run);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) run(); });
  run();
};
