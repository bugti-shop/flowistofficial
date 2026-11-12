/**
 * Fresh Reminder Scheduler
 * Clean implementation using @capacitor/local-notifications
 * Handles scheduling/cancelling reminders for tasks and notes
 */

import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { scheduleNativeAlarm, cancelNativeAlarm } from '@/utils/nativeAlarm';
import { getPrioritySound } from '@/utils/prioritySounds';

const taskPriority = async (id: string): Promise<string> => {
  const { loadTodoItems } = await import('@/utils/todoItemsStorage');
  return (await loadTodoItems()).find(item => item.id === id)?.priority || 'None';
};

// Generate a stable numeric ID from a string ID
const hashStringToId = (str: string): number => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0;
  }
  return Math.abs(hash) % 2147483647;
};

// Web reminder timers (for non-native platforms)
const webReminderTimers = new Map<string, ReturnType<typeof setTimeout>>();

const scheduleWebReminderTimer = async (
  id: string,
  type: 'task' | 'note',
  title: string,
  reminderTime: Date,
  isUrgent?: boolean,
  priority?: string
) => {
  // Clear existing timer
  cancelWebReminderTimer(id);

  const delay = reminderTime.getTime() - Date.now();
  if (delay <= 0) return;

  const timer = setTimeout(async () => {
    webReminderTimers.delete(id);
    console.log(`[Reminder] Web timer fired for ${type}:`, title);

    // Add to in-app notification store
    try {
      const { addNotification } = await import('@/utils/notificationStore');
      await addNotification({
        type: type === 'task' ? 'reminder' : 'note',
        title: isUrgent ? '🚨 Urgent Reminder' : type === 'task' ? '📋 Task Reminder' : '📝 Note Reminder',
        message: title,
        icon: isUrgent ? 'alert-triangle' : type === 'task' ? 'clock' : 'file-text',
        actionPath: type === 'task' ? '/todo/today' : '/notes',
      });
    } catch (e) {
      console.warn('[Reminder] Failed to add in-app notification:', e);
    }

    window.dispatchEvent(new CustomEvent('urgentReminderTriggered', {
      detail: { id: type === 'task' ? id : `note-${id}`, taskName: title, triggeredAt: new Date(), scheduledAt: reminderTime.toISOString(), canCompleteTask: type === 'task', priority },
    }));

    // Send web browser notification
    try {
      const { sendWebNotification, requestNotificationPermission } = await import('@/utils/webNotifications');
      await requestNotificationPermission();
      sendWebNotification(
        isUrgent ? '🚨 Urgent Reminder' : type === 'task' ? '📋 Task Reminder' : '📝 Note Reminder',
        { body: title, tag: `${type}-reminder-${id}`, requireInteraction: isUrgent }
      );
    } catch (e) {
      console.warn('[Reminder] Failed to send web notification:', e);
    }
  }, delay);

  webReminderTimers.set(id, timer);
  console.log(`[Reminder] Web timer set for ${type}:`, title, 'in', Math.round(delay / 1000), 'seconds');
};

const cancelWebReminderTimer = (id: string) => {
  const existing = webReminderTimers.get(id);
  if (existing) {
    clearTimeout(existing);
    webReminderTimers.delete(id);
  }
};

/**
 * Request notification permission (call once on app start)
 */
export const requestReminderPermission = async (): Promise<boolean> => {
  if (!Capacitor.isNativePlatform()) {
    // Request web notification permission
    try {
      const { requestNotificationPermission } = await import('@/utils/webNotifications');
      const result = await requestNotificationPermission();
      return result === 'granted';
    } catch {
      return false;
    }
  }
  
  try {
    const status = await LocalNotifications.checkPermissions();
    if (status.display === 'granted') return true;
    
    const result = await LocalNotifications.requestPermissions();
    return result.display === 'granted';
  } catch (e) {
    console.warn('[Reminder] Permission request failed:', e);
    return false;
  }
};

/**
 * Schedule a task reminder
 */
export const scheduleTaskReminder = async (
  taskId: string,
  taskText: string,
  reminderTime: Date,
  isUrgent?: boolean,
  priority?: string
): Promise<void> => {
  const now = new Date();
  if (reminderTime <= now) {
    console.log('[Reminder] Skipping past reminder for task:', taskText);
    return;
  }

  if (!Capacitor.isNativePlatform()) {
    // Schedule web timer for browser notifications + in-app notification
    scheduleWebReminderTimer(taskId, 'task', taskText, reminderTime, isUrgent, priority);
    return;
  }

  const notifId = hashStringToId(`task-${taskId}`);

  try {
    await cancelTaskReminder(taskId);
    const sound = await getPrioritySound(priority);
    const channelId = `task-sound-${sound}`;
    if (Capacitor.getPlatform() === 'android') await LocalNotifications.createChannel({ id: channelId, name: 'Task Reminders', importance: 4, sound: `${sound}.wav`, vibration: true });

    const notificationConfig: any = {
      id: notifId,
      smallIcon: 'flowist_notification_2028',
      largeIcon: 'flowist_notification_logo_2028',
      title: isUrgent ? '🚨 URGENT Task Reminder' : '📋 Task Reminder',
      body: taskText,
      schedule: { at: reminderTime, allowWhileIdle: true },
      channelId,
      sound: `${sound}.caf`,
      extra: { type: 'task', taskId, priority, isUrgent: isUrgent ? 'true' : 'false', scheduledAt: reminderTime.toISOString() },
    };

    // Real alarm first, so a notification failure never skips it. When the
    // native layer handled the reminder (Android alarm or iOS alarm
    // notification), skip the duplicate local notification.
    const handledNatively = await scheduleNativeAlarm(`task-${taskId}`, taskText, reminderTime, priority || 'None', 0, notifId);
    if (!handledNatively) await LocalNotifications.schedule({ notifications: [notificationConfig] });

    console.log('[Reminder] Scheduled task reminder:', taskText, 'at', reminderTime.toLocaleString(), isUrgent ? '(URGENT)' : '');
  } catch (e) {
    console.error('[Reminder] Failed to schedule task reminder:', e);
  }
};

/**
 * Cancel a task reminder
 */
export const cancelTaskReminder = async (taskId: string): Promise<void> => {
  cancelWebReminderTimer(taskId);

  if (!Capacitor.isNativePlatform()) return;

  const notifId = hashStringToId(`task-${taskId}`);
  await cancelNativeAlarm(`task-${taskId}`);
  try {
    await LocalNotifications.cancel({ notifications: [{ id: notifId }] });
  } catch (e) {
    console.warn('[Reminder] Cancel task reminder failed:', e);
  }
};

/**
 * Schedule a note reminder
 */
export const scheduleNoteReminder = async (
  noteId: string,
  noteTitle: string,
  reminderTime: Date
): Promise<void> => {
  if (!Capacitor.isNativePlatform()) {
    const now = new Date();
    if (reminderTime <= now) {
      console.log('[Reminder] Skipping past reminder for note:', noteTitle);
      return;
    }
    scheduleWebReminderTimer(noteId, 'note', noteTitle || 'You have a note reminder', reminderTime);
    return;
  }

  const now = new Date();
  if (reminderTime <= now) {
    console.log('[Reminder] Skipping past reminder for note:', noteTitle);
    return;
  }

  const notifId = hashStringToId(`note-${noteId}`);

  try {
    await cancelNoteReminder(noteId);

    await scheduleNativeAlarm(`note-${noteId}`, noteTitle || 'Note reminder', reminderTime, 'None', 0, notifId);
    await LocalNotifications.schedule({
      notifications: [{
        id: notifId,
        smallIcon: 'flowist_notification_2028',
        largeIcon: 'flowist_notification_logo_2028',
        title: '📝 Note Reminder',
        body: noteTitle || 'You have a note reminder',
        schedule: { at: reminderTime, allowWhileIdle: true },
        channelId: 'note-reminders',
        extra: { type: 'note', noteId },
      }],
    });

    console.log('[Reminder] Scheduled note reminder:', noteTitle, 'at', reminderTime.toLocaleString());
  } catch (e) {
    console.error('[Reminder] Failed to schedule note reminder:', e);
  }
};

/**
 * Cancel a note reminder
 */
export const cancelNoteReminder = async (noteId: string): Promise<void> => {
  cancelWebReminderTimer(noteId);
  
  if (!Capacitor.isNativePlatform()) return;

  const notifId = hashStringToId(`note-${noteId}`);
  await cancelNativeAlarm(`note-${noteId}`);
  try {
    await LocalNotifications.cancel({ notifications: [{ id: notifId }] });
  } catch (e) {
    console.warn('[Reminder] Cancel note reminder failed:', e);
  }
};

// ========== Extra reminders (independent of dueDate / reminderTime) ==========

export type ExtraReminderRecurring = 'none' | 'hourly' | 'daily' | 'weekly' | 'monthly';

const extraTimers = new Map<string, ReturnType<typeof setTimeout>>();
const extraReminderKey = (taskId: string) => `extra-${taskId}`;
const extraItemKey = (taskId: string, itemId: string) => `extra-${taskId}-${itemId}`;

/**
 * Advance a date to the next occurrence for the given recurrence pattern.
 * Does NOT compare against `now`; the caller is expected to loop until the
 * result lies in the future.
 */
const advanceOnce = (d: Date, recurring: ExtraReminderRecurring): Date => {
  const next = new Date(d);
  if (recurring === 'hourly') next.setHours(next.getHours() + 1);
  else if (recurring === 'daily') next.setDate(next.getDate() + 1);
  else if (recurring === 'weekly') next.setDate(next.getDate() + 7);
  else if (recurring === 'monthly') next.setMonth(next.getMonth() + 1);
  return next;
};

/**
 * Compute the next occurrence of an extra reminder.
 * For 'none' returns null when in the past. For recurring, rolls forward
 * until the resulting date is in the future. When `daysOfWeek` is provided
 * the next occurrence is additionally rolled forward one day at a time until
 * it lands on an allowed weekday.
 */
export const computeNextExtraReminder = (
  from: Date,
  recurring: ExtraReminderRecurring,
  now: Date = new Date(),
  daysOfWeek?: number[]
): Date | null => {
  let next = new Date(from);
  if (recurring === 'none') {
    return next.getTime() > now.getTime() ? next : null;
  }
  const allowedDays = daysOfWeek && daysOfWeek.length > 0 && daysOfWeek.length < 7
    ? new Set(daysOfWeek)
    : null;
  // Safety cap to avoid runaway loops.
  let guard = 0;
  while (guard < 10000) {
    const inFuture = next.getTime() > now.getTime();
    const dayOk = !allowedDays || allowedDays.has(next.getDay());
    if (inFuture && dayOk) return next;
    next = advanceOnce(next, recurring);
    guard++;
  }
  return null;
};


const persistExtraReminderTime = async (taskId: string, newTime: Date | null) => {
  try {
    const { loadTodoItems, saveTodoItems } = await import('@/utils/todoItemsStorage');
    const items = await loadTodoItems();
    let changed = false;
    const updated = items.map((it) => {
      if (it.id !== taskId) return it;
      if (newTime) {
        changed = true;
        return { ...it, extraReminderTime: newTime };
      }
      // clear one-shot
      if (it.extraReminderTime || it.extraReminderRecurring) {
        changed = true;
        const { extraReminderTime, extraReminderRecurring, extraReminderNotificationId, ...rest } = it;
        return rest as typeof it;
      }
      return it;
    });
    if (changed) {
      await saveTodoItems(updated);
      window.dispatchEvent(new CustomEvent('todoItemsUpdated'));
    }
  } catch (e) {
    console.warn('[Reminder] Failed to persist extra reminder update:', e);
  }
};

const fireExtraReminderEffects = async (
  taskId: string,
  taskText: string,
  reminderTime: Date
) => {
  if (!Capacitor.isNativePlatform()) {
    const priority = await taskPriority(taskId);
    window.dispatchEvent(new CustomEvent('urgentReminderTriggered', {
      detail: { id: `extra-${taskId}`, taskId, priority, taskName: taskText, triggeredAt: new Date(), scheduledAt: reminderTime.toISOString() },
    }));
  }
  try {
    const { addNotification } = await import('@/utils/notificationStore');
    await addNotification({
      type: 'reminder',
      title: '⏰ Extra Reminder',
      message: taskText,
      icon: 'bell',
      actionPath: '/todo/today',
    });
  } catch (e) {
    console.warn('[Reminder] Failed to add extra reminder notification:', e);
  }
  try {
    const { sendWebNotification, requestNotificationPermission } = await import('@/utils/webNotifications');
    await requestNotificationPermission();
    sendWebNotification('⏰ Extra Reminder', {
      body: taskText,
      tag: `extra-reminder-${taskId}`,
    });
  } catch (e) {
    console.warn('[Reminder] Failed to send extra reminder web notification:', e);
  }
};

const scheduleExtraWebTimer = (
  taskId: string,
  taskText: string,
  reminderTime: Date,
  recurring: ExtraReminderRecurring
) => {
  const key = extraReminderKey(taskId);
  const existing = extraTimers.get(key);
  if (existing) clearTimeout(existing);

  const delay = reminderTime.getTime() - Date.now();
  if (delay <= 0) return;

  const timer = setTimeout(async () => {
    extraTimers.delete(key);
    await fireExtraReminderEffects(taskId, taskText, reminderTime);

    if (recurring !== 'none') {
      // Re-schedule for the next occurrence and persist the new time.
      const next = computeNextExtraReminder(reminderTime, recurring);
      if (next) {
        await persistExtraReminderTime(taskId, next);
        scheduleExtraWebTimer(taskId, taskText, next, recurring);
      }
    } else {
      // One-shot fired — clear stored time so UI shows it cleanly.
      await persistExtraReminderTime(taskId, null);
    }
  }, delay);

  extraTimers.set(key, timer);
};

/**
 * Schedule an extra reminder (independent from dueDate / reminderTime).
 * Returns the actual scheduled time (recurring patterns may roll forward
 * if the chosen time is already in the past).
 */
export const scheduleExtraReminder = async (
  taskId: string,
  taskText: string,
  desiredTime: Date,
  recurring: ExtraReminderRecurring = 'none'
): Promise<Date | null> => {
  await cancelExtraReminder(taskId);

  const next = computeNextExtraReminder(desiredTime, recurring);
  if (!next) return null;

  if (!Capacitor.isNativePlatform()) {
    scheduleExtraWebTimer(taskId, taskText, next, recurring);
    return next;
  }

  // Web timer still drives recurring re-scheduling on native too,
  // since native scheduled notifications don't re-write the task field.
  scheduleExtraWebTimer(taskId, taskText, next, recurring);

  const notifId = hashStringToId(`extra-${taskId}`);
  try {
    const priority = await taskPriority(taskId);
    const handledNatively = await scheduleNativeAlarm(`extra-${taskId}`, taskText, next, priority, 0, notifId);
    if (!handledNatively) await LocalNotifications.schedule({
      notifications: [{
        id: notifId,
        smallIcon: 'flowist_notification_2028',
        largeIcon: 'flowist_notification_logo_2028',
        title: '⏰ Extra Reminder',
        body: taskText,
        schedule: { at: next, allowWhileIdle: true },
        channelId: 'task-reminders',
        extra: { type: 'extra-reminder', taskId },
      }],
    });
  } catch (e) {
    console.warn('[Reminder] Failed to schedule native extra reminder:', e);
  }
  return next;
};

/**
 * Cancel an extra reminder for a task.
 */
export const cancelExtraReminder = async (taskId: string): Promise<void> => {
  const key = extraReminderKey(taskId);
  const t = extraTimers.get(key);
  if (t) {
    clearTimeout(t);
    extraTimers.delete(key);
  }
  if (!Capacitor.isNativePlatform()) return;
  const notifId = hashStringToId(`extra-${taskId}`);
  await cancelNativeAlarm(`extra-${taskId}`);
  try {
    await LocalNotifications.cancel({ notifications: [{ id: notifId }] });
  } catch (e) {
    console.warn('[Reminder] Cancel extra reminder failed:', e);
  }
};

// ---------- Multi-item extra reminders (Pro) ----------

const scheduleExtraItemWebTimer = (
  taskId: string,
  taskText: string,
  itemId: string,
  reminderTime: Date,
  recurring: ExtraReminderRecurring,
  daysOfWeek?: number[]
) => {
  const key = extraItemKey(taskId, itemId);
  const existing = extraTimers.get(key);
  if (existing) clearTimeout(existing);
  const delay = reminderTime.getTime() - Date.now();
  if (delay <= 0) return;
  const timer = setTimeout(async () => {
    extraTimers.delete(key);
    await fireExtraReminderEffects(taskId, taskText, reminderTime);
    if (recurring !== 'none') {
      const seed = advanceOnce(reminderTime, recurring);
      const next = computeNextExtraReminder(seed, recurring, new Date(), daysOfWeek);
      if (next) {
        scheduleExtraItemWebTimer(taskId, taskText, itemId, next, recurring, daysOfWeek);
      }
    }
  }, delay);
  extraTimers.set(key, timer);
};

/**
 * Schedule a list of extra reminders for a single task. Cancels all previous
 * item-level timers/notifications for the task first. The legacy single
 * `scheduleExtraReminder` remains for backward compatibility with the first
 * item (mirrored into legacy task fields).
 */
export const scheduleExtraRemindersList = async (
  taskId: string,
  taskText: string,
  items: Array<{ id: string; time: Date; recurring: ExtraReminderRecurring; daysOfWeek?: number[] }>
): Promise<void> => {
  await cancelAllExtraReminders(taskId);
  for (const it of items) {
    const first = computeNextExtraReminder(new Date(it.time), it.recurring, new Date(), it.daysOfWeek);
    if (!first) continue;
    scheduleExtraItemWebTimer(taskId, taskText, it.id, first, it.recurring, it.daysOfWeek);
    if (Capacitor.isNativePlatform()) {
      const notifId = hashStringToId(extraItemKey(taskId, it.id));
      try {
        const priority = await taskPriority(taskId);
        const handledNatively = await scheduleNativeAlarm(extraItemKey(taskId, it.id), taskText, first, priority, 0, notifId);
        if (!handledNatively) await LocalNotifications.schedule({
          notifications: [{
            id: notifId,
            smallIcon: 'flowist_notification_2028',
            largeIcon: 'flowist_notification_logo_2028',
            title: '⏰ Extra Reminder',
            body: taskText,
            schedule: { at: first, allowWhileIdle: true },
            channelId: 'task-reminders',
            extra: { type: 'extra-reminder', taskId, itemId: it.id },
          }],
        });
      } catch (e) {
        console.warn('[Reminder] Failed to schedule native extra reminder item:', e);
      }
    }
  }
};

/**
 * Cancel every scheduled extra reminder (legacy + multi-item) for a task.
 */
export const cancelAllExtraReminders = async (taskId: string): Promise<void> => {
  await cancelExtraReminder(taskId);
  const prefix = `extra-${taskId}-`;
  const toCancelIds: number[] = [];
  for (const key of Array.from(extraTimers.keys())) {
    if (!key.startsWith(prefix)) continue;
    const t = extraTimers.get(key);
    if (t) clearTimeout(t);
    extraTimers.delete(key);
    toCancelIds.push(hashStringToId(key));
      await cancelNativeAlarm(key);
  }
  if (Capacitor.isNativePlatform() && toCancelIds.length > 0) {
    try {
      await LocalNotifications.cancel({ notifications: toCancelIds.map((id) => ({ id })) });
    } catch (e) {
      console.warn('[Reminder] Cancel multi extra reminders failed:', e);
    }
  }
};

const restoreExtraReminderTimers = async (): Promise<void> => {
  try {
    const { loadTodoItems } = await import('@/utils/todoItemsStorage');
    const items = await loadTodoItems();
    let restored = 0;
    for (const item of items) {
      if (item.completed) continue;
      // New multi-item reminders take precedence over the legacy single field.
      const multi = Array.isArray((item as any).extraReminders) ? (item as any).extraReminders : null;
      if (multi && multi.length > 0) {
        await scheduleExtraRemindersList(
          item.id,
          item.text,
          multi.map((r: any) => ({
            id: String(r.id),
            time: new Date(r.time),
            recurring: (r.recurring || 'none') as ExtraReminderRecurring,
            daysOfWeek: Array.isArray(r.daysOfWeek) ? r.daysOfWeek : undefined,
          }))
        );
        restored += multi.length;
        continue;
      }
      if (!item.extraReminderTime) continue;
      const recurring = (item.extraReminderRecurring || 'none') as ExtraReminderRecurring;
      const scheduled = await scheduleExtraReminder(
        item.id,
        item.text,
        new Date(item.extraReminderTime),
        recurring
      );
      if (scheduled) restored++;
    }
    if (restored > 0) {
      console.log(`[Reminder] Restored ${restored} extra reminder(s)`);
    }
  } catch (e) {
    console.warn('[Reminder] Failed to restore extra reminders:', e);
  }
};


/**
 * Create notification channels (call once on app init, Android only)
 */
export const createReminderChannels = async (): Promise<void> => {
  if (!Capacitor.isNativePlatform()) return;
  if (Capacitor.getPlatform() !== 'android') return;

  try {
    await LocalNotifications.createChannel({
      id: 'task-reminders',
      name: 'Task Reminders',
      description: 'Reminders for your tasks',
      importance: 4, // HIGH
      visibility: 1, // PUBLIC
      vibration: true,
      sound: 'default',
    });

    await LocalNotifications.createChannel({
      id: 'urgent-task-reminders',
      name: 'Urgent Task Reminders',
      description: 'Urgent full-screen reminders for critical tasks',
      importance: 5, // MAX
      visibility: 1, // PUBLIC
      vibration: true,
      sound: 'default',
    });

    await LocalNotifications.createChannel({
      id: 'note-reminders',
      name: 'Note Reminders',
      description: 'Reminders for your notes',
      importance: 4,
      visibility: 1,
      vibration: true,
      sound: 'default',
    });

    console.log('[Reminder] Notification channels created');
  } catch (e) {
    console.warn('[Reminder] Channel creation failed:', e);
  }
};

/**
 * Initialize the reminder system (call once on app start)
 */
export const initializeReminders = async (): Promise<void> => {
  void refreshTaskAlarmSounds();
  if (!taskSoundListenersInstalled) {
    taskSoundListenersInstalled = true;
    let debounce: ReturnType<typeof setTimeout>;
    const refresh = () => { clearTimeout(debounce); debounce = setTimeout(() => void refreshTaskAlarmSounds(), 350); };
    ['settingsUpdated', 'tasksUpdated', 'todoItemsUpdated', 'tasksRestored'].forEach(event => window.addEventListener(event, refresh));
  }
  // Restore web reminder timers for all tasks with reminders
  restoreWebReminderTimers().catch(console.warn);
  // Restore extra (independent) reminders + their recurring chain
  restoreExtraReminderTimers().catch(console.warn);

  if (!Capacitor.isNativePlatform()) {
    // Request web notification permission after a short delay
    setTimeout(() => requestReminderPermission(), 2000);
    return;
  }

  await createReminderChannels();
  
  // Request permission after a short delay
  setTimeout(async () => {
    await requestReminderPermission();
  }, 1500);
};

/**
 * Restore web reminder timers for all tasks with future reminders
 * Called on app start to ensure timers survive page refreshes
 */
const restoreWebReminderTimers = async (): Promise<void> => {
  if (Capacitor.isNativePlatform()) return;

  try {
    const { loadTodoItems } = await import('@/utils/todoItemsStorage');
    const items = await loadTodoItems();
    const now = new Date();
    let restored = 0;

    for (const item of items) {
      if (item.reminderTime && !item.completed) {
        const reminderDate = new Date(item.reminderTime);
        if (reminderDate > now) {
          scheduleWebReminderTimer(item.id, 'task', item.text, reminderDate, item.isUrgent, item.priority);
          restored++;
        }
      }
    }

    if (restored > 0) {
      console.log(`[Reminder] Restored ${restored} web reminder timer(s)`);
    }
  } catch (e) {
    console.warn('[Reminder] Failed to restore web timers:', e);
  }
};

let taskSoundListenersInstalled = false;
let soundRefresh: Promise<void> | undefined;
let soundRefreshQueued = false;
/** Reuse existing reminder times; never add a deadline alarm that the user did not set. */
export async function refreshTaskAlarmSounds(): Promise<void> {
  if (soundRefresh) { soundRefreshQueued = true; return soundRefresh; }
  soundRefresh = (async () => {
    do {
      soundRefreshQueued = false;
      const { loadTodoItems } = await import('@/utils/todoItemsStorage');
      const items = await loadTodoItems();
      for (const item of items) {
        if (item.completed) { await cancelTaskReminder(item.id); continue; }
        if (item.reminderTime && new Date(item.reminderTime).getTime() > Date.now())
          await scheduleTaskReminder(item.id, item.text, new Date(item.reminderTime), item.isUrgent, item.priority);
      }
      await restoreExtraReminderTimers();
    } while (soundRefreshQueued);
  })().catch(error => console.warn('[Reminder] Sound refresh failed', error)).finally(() => { soundRefresh = undefined; });
  return soundRefresh;
}

