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
import type { Folder, TaskSection } from '@/types/note';
import { buildWidgetPayload, type WidgetPayload } from '@/utils/widgetPayload';

interface FlowistWidgetBridgePlugin {
  updateTasks(options: WidgetPayload & { dark: boolean }): Promise<void>;
  consumeCompletions(): Promise<{ ids: string[] }>;
  acknowledgeCompletions(options: { ids: string[] }): Promise<void>;
  signalChange(): Promise<void>;
  addListener(event: 'tasksChanged', callback: () => void): Promise<PluginListenerHandle>;
}

const bridge = registerPlugin<FlowistWidgetBridgePlugin>('FlowistWidgetBridge');

const isAndroidNative = () =>
  Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

export const pushTasksToWidget = async (): Promise<void> => {
  const [{ loadTodoItems }, { getPriorities }, { getSetting }] = await Promise.all([
    import('@/utils/todoItemsStorage'),
    import('@/utils/priorityStorage'),
    import('@/utils/settingsStorage'),
  ]);
  // Task folders/sections live in the To-Do settings (not the Notes folders).
  const [items, priorities, folders, sections] = await Promise.all([
    loadTodoItems(),
    getPriorities(),
    getSetting<Folder[] | null>('todoFolders', null),
    getSetting<TaskSection[]>('todoSections', []),
  ]);
  const payload = buildWidgetPayload(items, priorities, folders || [], sections || []);
  const dark = document.documentElement.classList.contains('dark');
  await bridge.updateTasks({ ...payload, dark });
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
// Each step is capped so one hung native call can't stall every later refresh.
const capped = (action: () => Promise<void>) => () => Promise.race([
  action(),
  new Promise<void>((_, reject) => setTimeout(() => reject(new Error('widget step timed out')), 8000)),
]);
const serialize = (action: () => Promise<void>) => {
  work = work.then(capped(action)).catch((error) => console.warn('[widget] refresh failed', error));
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
  // Folder / section edits change the widget's grouping too.
  window.addEventListener('foldersUpdated', schedulePush);
  window.addEventListener('sectionsUpdated', schedulePush);
  window.addEventListener('widgetSourceChanged', schedulePush);
  // Leaving the app: flush immediately so the launcher shows the latest list.
  const flushNow = () => { clearTimeout(pushTimer); void serialize(pushTasksToWidget); };
  // Widget follows the app theme: re-push whenever the root class changes.
  new MutationObserver(schedulePush).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void refresh();
    else flushNow();
  });
  window.addEventListener('focus', () => { void refresh(); });
  import('@capacitor/app').then(({ App }) =>
    App.addListener('appStateChange', ({ isActive }) => { if (isActive) void refresh(); else flushNow(); })
  ).catch(() => {});
};
