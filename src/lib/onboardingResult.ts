import type { TodoItem } from '@/types/note';
import { NOTIFICATION_DECLINED_KEY } from '@/lib/firstLaunchRules';

export interface OnboardingTask { title: string; priority: string; completed: boolean }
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

export async function saveOnboardingResult(result: OnboardingResult): Promise<void> {
  if (result?.notificationChoice && result.notificationChoice !== 'granted') {
    try { localStorage.setItem(NOTIFICATION_DECLINED_KEY, 'true'); } catch {}
  }
  if (result?.goal && ['study', 'work', 'habits'].includes(result.goal)) {
    const { setSetting } = await import('@/utils/settingsStorage');
    void setSetting('onboarding_goal', result.goal).catch(() => {});
  }
  const created = buildOnboardingTasks(result?.tasks, new Date(), () => crypto.randomUUID());
  if (!created.length) return;
  const { loadTodoItems, saveTodoItems } = await import('@/utils/todoItemsStorage');
  const existing = await loadTodoItems();
  await saveTodoItems([...created.reverse(), ...existing]);
  window.dispatchEvent(new Event('tasksUpdated'));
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
