import type { TodoItem } from '@/types/note';
import { NOTIFICATION_DECLINED_KEY } from '@/lib/firstLaunchRules';

export interface OnboardingTask { id?: string | null; title: string; priority: string; completed: boolean }
export interface OnboardingResult { goal?: string | null; notificationChoice?: string | null; tasks?: OnboardingTask[] }

const PRIORITIES = ['high', 'medium', 'low'];

/** Turns what the person typed during onboarding into real tasks; sample rows are never included. */
export function buildOnboardingTasks(tasks: OnboardingTask[] | undefined, now: Date, makeId: () => string): TodoItem[] {
  const seen = new Set<string>();
  return (Array.isArray(tasks) ? tasks : [])
    .map((task) => ({ ...task, title: String(task?.title || '').trim().slice(0, 500) }))
    .filter((task) => task.title && !seen.has(task.title.toLowerCase()) && !!seen.add(task.title.toLowerCase()))
    .slice(0, 20)
    .map((task, index) => ({
      id: makeId(),
      text: task.title,
      completed: task.completed === true,
      priority: PRIORITIES.includes(task.priority) ? task.priority : 'none',
      createdAt: new Date(now.getTime() + index),
    } as TodoItem));
}

/** A task made in the real task sheet during onboarding keeps everything chosen there, like one made on the Tasks page. */
export function buildOnboardingSheetTask(task: Omit<TodoItem, 'id' | 'completed'>, now: Date, id: string): TodoItem {
  return {
    id, completed: false, ...task,
    // Grocery tasks stay folderless in their aisle section.
    folderId: task.groceryCategory ? undefined : task.folderId ?? undefined,
    dueDate: task.dueDate || now,
    createdAt: now, modifiedAt: now,
    status: task.status || 'not_started',
    reminderTime: task.dueDate && !task.reminderTime ? task.dueDate : task.reminderTime,
  } as TodoItem;
}

export async function saveOnboardingResult(result: OnboardingResult): Promise<void> {
  if (result?.notificationChoice && result.notificationChoice !== 'granted') {
    try { localStorage.setItem(NOTIFICATION_DECLINED_KEY, 'true'); } catch {}
  }
  if (result?.goal && ['study', 'work', 'habits'].includes(result.goal)) {
    const { setSetting } = await import('@/utils/settingsStorage');
    void setSetting('onboarding_goal', result.goal).catch(() => {});
  }
  const { loadTodoItems, saveTodoItems } = await import('@/utils/todoItemsStorage');
  const existing = await loadTodoItems();
  // Tasks made in the real sheet are already saved; only their tick state from onboarding is applied.
  const ticked = new Map((result?.tasks || []).filter((task) => task?.id).map((task) => [String(task.id), task.completed === true]));
  const created = buildOnboardingTasks((result?.tasks || []).filter((task) => !task?.id), new Date(), () => crypto.randomUUID());
  const changed = existing.some((item) => ticked.has(item.id) && ticked.get(item.id) !== !!item.completed);
  if (!created.length && !changed) { void scheduleSavedReminders(existing, ticked, result); return; }
  const now = new Date();
  const updated = existing.map((item) => ticked.has(item.id) && ticked.get(item.id) !== !!item.completed
    ? { ...item, completed: ticked.get(item.id)!, completedAt: ticked.get(item.id) ? now : undefined, modifiedAt: now } as TodoItem : item);
  await saveTodoItems([...created.reverse(), ...updated]);
  window.dispatchEvent(new Event('tasksUpdated'));
  void scheduleSavedReminders(updated, ticked, result);
}

/** Reminders chosen in onboarding are set only once notifications were allowed there. */
async function scheduleSavedReminders(items: TodoItem[], made: Map<string, boolean>, result: OnboardingResult): Promise<void> {
  if (result?.notificationChoice !== 'granted') return;
  const due = items.filter((item) => made.has(item.id) && !item.completed && item.reminderTime && new Date(item.reminderTime).getTime() > Date.now());
  if (!due.length) return;
  try {
    const { scheduleTaskReminder } = await import('@/utils/reminderScheduler');
    for (const item of due) await scheduleTaskReminder(item.id, item.text, new Date(item.reminderTime!), item.isUrgent, item.priority).catch(() => {});
  } catch {}
}

/** Opens the real system prompt; called only after Allow is pressed in onboarding. */
export async function requestOnboardingNotifications(): Promise<string> {
  try {
    const { Capacitor } = await import('@capacitor/core');
    if (Capacitor.isNativePlatform()) {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      return (await LocalNotifications.requestPermissions()).display === 'granted' ? 'granted' : 'denied';
    }
    const { requestNotificationPermission } = await import('@/utils/webNotifications');
    return await requestNotificationPermission();
  } catch { return 'unavailable'; }
}

/** Sentence on the onboarding notification screen: names the person's own task, and its time when they set one. */
export function onboardingReminderLine(title: string, reminderTime: Date | string | undefined | null, now: Date, text: (sentence: string) => string, formatDate: (date: Date, pattern: string) => string): string {
  const name = (title || '').trim();
  if (!name) return text('I’ll remind you about your tasks so you never miss one!');
  const fill = (sentence: string, values: Record<string, string>) => text(sentence).replace(/\{\{(\w+)\}\}/g, (_match, key) => values[key] ?? '');
  const task = name.length > 40 ? `${name.slice(0, 39)}…` : name;
  const at = reminderTime ? new Date(reminderTime) : null;
  if (!at || Number.isNaN(at.getTime()) || at.getTime() <= now.getTime()) return fill('I’ll remind you about “{{task}}”.', { task });
  const day = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const days = Math.round((day(at) - day(now)) / 86400000);
  const time = formatDate(at, 'p');
  const when = days === 0 ? fill('today at {{time}}', { time }) : days === 1 ? fill('tomorrow at {{time}}', { time }) : fill('on {{date}} at {{time}}', { date: formatDate(at, 'MMM d'), time });
  return fill('I’ll remind you about “{{task}}” {{when}}.', { task, when });
}
