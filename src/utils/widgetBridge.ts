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
import { Capacitor, registerPlugin, PluginListenerHandle } from '@capacitor/core';

interface WidgetTaskPayload {
  id: string;
  text: string;
  color: string;
  /** Empty string = Inbox (no folder). */
  folderId: string;
  /** Completed tasks render in the widget's Completed section. */
  done: boolean;
}

interface WidgetFolderPayload {
  id: string;
  name: string;
}

interface FlowistWidgetBridgePlugin {
  updateTasks(options: { tasks: WidgetTaskPayload[]; folders: WidgetFolderPayload[]; dark: boolean }): Promise<void>;
  consumeCompletions(): Promise<{ ids: string[] }>;
  acknowledgeCompletions(options: { ids: string[] }): Promise<void>;
  signalChange(): Promise<void>;
  addListener(event: 'tasksChanged', callback: () => void): Promise<PluginListenerHandle>;
}

const bridge = registerPlugin<FlowistWidgetBridgePlugin>('FlowistWidgetBridge');

const isAndroidNative = () =>
  Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

export const pushTasksToWidget = async (): Promise<void> => {
  const [{ loadTodoItems }, { getPriorities }, { loadFolders }] = await Promise.all([
    import('@/utils/todoItemsStorage'),
    import('@/utils/priorityStorage'),
    import('@/utils/folderStorage'),
  ]);
  const [items, priorities, folders] = await Promise.all([loadTodoItems(), getPriorities(), loadFolders()]);

  const colorOf = (priorityId?: string): string =>
    priorities.find((p) => p.id === (priorityId || 'none'))?.color || '#94a3b8';

  const toPayload = (t: (typeof items)[number], done: boolean): WidgetTaskPayload => ({
    id: t.id,
    text: t.text,
    color: colorOf(t.priority),
    folderId: t.folderId || '',
    done,
  });

  const openTasks = items
    .filter((t) => !t.completed)
    .sort((a, b) => {
      // Pinned first, then earliest due date, then original order — same
      // reading order the in-app list uses.
      if (!!a.isPinned !== !!b.isPinned) return a.isPinned ? -1 : 1;
      const ad = a.dueDate ? new Date(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
      const bd = b.dueDate ? new Date(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
      return ad - bd;
    })
    .map((t) => toPayload(t, false));

  // Newest completions first, capped so huge histories never bloat the widget.
  const doneTasks = items
    .filter((t) => t.completed)
    .sort((a, b) => new Date(b.completedAt ?? 0).getTime() - new Date(a.completedAt ?? 0).getTime())
    .slice(0, 50)
    .map((t) => toPayload(t, true));

  const folderPayload: WidgetFolderPayload[] = folders.map((f) => ({ id: f.id, name: f.name }));
  const dark = document.documentElement.classList.contains('dark');

  await bridge.updateTasks({ tasks: [...openTasks, ...doneTasks], folders: folderPayload, dark });
};

const consumeWidgetCompletions = async (): Promise<void> => {
  const { ids } = await bridge.consumeCompletions();
  if (!ids || ids.length === 0) return;
  const { updateTodoItem } = await import('@/utils/todoItemsStorage');
  const acknowledged: string[] = [];
  for (const id of ids) {
    if (await updateTodoItem(id, { completed: true, completedAt: new Date() })) acknowledged.push(id);
  }
  if (acknowledged.length) await bridge.acknowledgeCompletions({ ids: acknowledged });
};

export const signalWidgetTaskChange = async (): Promise<void> => {
  if (!isAndroidNative()) return;
  await pushTasksToWidget();
  await bridge.signalChange();
};

let started = false;
let work: Promise<void> = Promise.resolve();
const serialize = (action: () => Promise<void>) => {
  work = work.then(action).catch((error) => console.warn('[widget] refresh failed', error));
  return work;
};

export const startWidgetBridge = (): void => {
  if (started || typeof window === 'undefined' || !isAndroidNative()) return;
  started = true;
  const refresh = () => serialize(async () => {
    const { clearTasksCache } = await import('@/utils/taskStorage');
    clearTasksCache();
    await consumeWidgetCompletions();
    window.dispatchEvent(new Event('tasksRestored'));
    await pushTasksToWidget();
  });
  // Trailing debounce: bursts of task events (e.g. adding several tasks in a
  // row) collapse into one native push instead of one IPC round-trip each.
  let pushTimer: ReturnType<typeof setTimeout> | undefined;
  const schedulePush = () => {
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => { void serialize(pushTasksToWidget); }, 200);
  };
  // Native broadcasts reach every live WebView; no activity is launched.
  bridge.addListener('tasksChanged', () => { void refresh(); }).catch(() => {});
  void refresh();
  window.addEventListener('tasksUpdated', schedulePush);
  window.addEventListener('prioritiesChanged', schedulePush);
  // Widget follows the app theme: re-push whenever the root class changes.
  new MutationObserver(schedulePush).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void refresh();
  });
  window.addEventListener('focus', () => { void refresh(); });
  import('@capacitor/app').then(({ App }) =>
    App.addListener('appStateChange', ({ isActive }) => { if (isActive) void refresh(); })
  ).catch(() => {});
};
