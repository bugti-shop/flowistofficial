/**
 * Bridge between the React app and the native Android Tasks widget.
 *
 * Push: whenever tasks change, the visible list (id, title, ring color) is
 * pushed to the native SharedPreferences store, so the home-screen widget
 * always mirrors the app — even while the app is closed.
 *
 * Pull: tasks completed from the widget's ring are queued natively; on app
 * start/resume we consume those ids and apply them to real storage, so
 * widget completions show up in the app (and in the account) as well.
 *
 * Runs in both WebViews (MainActivity and the Quick-Add overlay), so adding a
 * task from the launcher overlay refreshes the widget instantly.
 */
import { Capacitor, registerPlugin } from '@capacitor/core';

interface WidgetTaskPayload {
  id: string;
  text: string;
  color: string;
}

interface FlowistWidgetBridgePlugin {
  updateTasks(options: { tasks: WidgetTaskPayload[] }): Promise<void>;
  consumeCompletions(): Promise<{ ids: string[] }>;
}

const bridge = registerPlugin<FlowistWidgetBridgePlugin>('FlowistWidgetBridge');

const isAndroidNative = () =>
  Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

const pushTasksToWidget = async (): Promise<void> => {
  const [{ loadTodoItems }, { getPriorities }] = await Promise.all([
    import('@/utils/todoItemsStorage'),
    import('@/utils/priorityStorage'),
  ]);
  const [items, priorities] = await Promise.all([loadTodoItems(), getPriorities()]);

  const colorOf = (priorityId?: string): string =>
    priorities.find((p) => p.id === (priorityId || 'none'))?.color || '#94a3b8';

  const tasks: WidgetTaskPayload[] = items
    .filter((t) => !t.completed && !t.parentId)
    .sort((a, b) => {
      // Pinned first, then earliest due date, then original order — same
      // reading order the in-app list uses.
      if (!!a.isPinned !== !!b.isPinned) return a.isPinned ? -1 : 1;
      const ad = a.dueDate ? new Date(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
      const bd = b.dueDate ? new Date(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
      return ad - bd;
    })
    .slice(0, 100)
    .map((t) => ({ id: t.id, text: t.text, color: colorOf(t.priority) }));

  await bridge.updateTasks({ tasks });
};

const consumeWidgetCompletions = async (): Promise<void> => {
  const { ids } = await bridge.consumeCompletions();
  if (!ids || ids.length === 0) return;
  const { updateTodoItem } = await import('@/utils/todoItemsStorage');
  for (const id of ids) {
    await updateTodoItem(id, { completed: true });
  }
};

let started = false;

export const startWidgetBridge = (): void => {
  if (started || typeof window === 'undefined' || !isAndroidNative()) return;
  started = true;

  const refresh = () => {
    consumeWidgetCompletions()
      .catch(() => {})
      .then(() => pushTasksToWidget().catch(() => {}));
  };

  // Initial: apply anything completed from the widget, then mirror the list.
  refresh();

  // Every task save/add/delete dispatches 'tasksUpdated' — mirror it (debounced).
  let timer: ReturnType<typeof setTimeout> | null = null;
  window.addEventListener('tasksUpdated', () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => pushTasksToWidget().catch(() => {}), 400);
  });

  // Coming back to the app: pick up completions made on the launcher.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refresh();
  });
  window.addEventListener('focus', () => {
    consumeWidgetCompletions().catch(() => {});
  });
};
