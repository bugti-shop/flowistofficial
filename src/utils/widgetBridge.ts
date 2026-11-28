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
import { buildCollectionWidgetPayload, applyWidgetHabitCheckIn, type WidgetHabitCheckIn } from '@/utils/collectionWidgetPayload';
import { ACCENT_THEMES } from '@/utils/accentThemes';
import { getAccentTheme } from '@/hooks/useAccentTheme';

const widgetAccent = () => {
  const theme = ACCENT_THEMES.find(t => t[0] === getAccentTheme()) ?? ACCENT_THEMES[0];
  return theme[document.documentElement.classList.contains('dark') ? 3 : 2];
};

// Resolve the real background token, including custom dark appearance themes.
const widgetBackground = () => {
  const probe = document.createElement('span');
  probe.style.color = 'hsl(var(--background))';
  probe.style.display = 'none';
  document.body.append(probe);
  const channels = getComputedStyle(probe).color.match(/[\d.]+/g)?.slice(0, 3);
  probe.remove();
  return channels?.length === 3 ? `#${channels.map(v => Math.round(Number(v)).toString(16).padStart(2, '0')).join('')}` : undefined;
};

interface FlowistWidgetBridgePlugin {
  requestTaskWidget(options: { taskId: string }): Promise<{ supported: boolean }>;
  setBadge(options: { count: number; updates?: { at: number; count: number }[] }): Promise<void>;
  requestBubblePermission(): Promise<{ granted: boolean }>;
  resumeTaskBubbles(): Promise<void>;
  reconcileTaskPins(options: { pins: { id: number; taskId: string; text: string; pinned: boolean; bubble: boolean; priority?: string; pressure: boolean; start?: number; end?: number; basis?: string }[] }): Promise<void>;
  updateCollections(options: ReturnType<typeof buildCollectionWidgetPayload> & { dark: boolean; accent: string; background?: string }): Promise<void>;
  consumeHabitCheckIns(): Promise<{ events: WidgetHabitCheckIn[] }>;
  acknowledgeHabitCheckIns(options: { ids: string[] }): Promise<void>;
  updateTasks(options: WidgetPayload & { dark: boolean; accent: string; background?: string }): Promise<void>;
  consumeCompletions(): Promise<{ ids: string[] }>;
  acknowledgeCompletions(options: { ids: string[] }): Promise<void>;
  signalChange(): Promise<void>;
  addListener(event: 'tasksChanged', callback: () => void): Promise<PluginListenerHandle>;
}

export const bridge = registerPlugin<FlowistWidgetBridgePlugin>('FlowistWidgetBridge');

const isAndroidNative = () =>
  Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

export const pushCollectionsToWidgets = async (): Promise<void> => {
  if (!isAndroidNative()) return;
  const [{ loadNotesFromDB }, { loadHabits }, { getSetting }] = await Promise.all([
    import('@/utils/noteStorage'), import('@/utils/habitStorage'), import('@/utils/settingsStorage'),
  ]);
  const [notes, habits, folders] = await Promise.all([(async () => {
    // Hidden WebViews may hold an outdated in-memory note list.
    if (document.visibilityState !== 'visible') (await import('@/utils/noteStorage')).clearNotesCache();
    return loadNotesFromDB();
  })(), loadHabits(), getSetting<Folder[]>('folders', [])]);
  await bridge.updateCollections({ ...buildCollectionWidgetPayload(notes, folders, habits),
    dark: document.documentElement.classList.contains('dark'), accent: widgetAccent(), background: widgetBackground() });
};

const consumeHabitCheckIns = async () => {
  const { events } = await bridge.consumeHabitCheckIns();
  if (!events?.length) return;
  const { loadHabits, saveHabit } = await import('@/utils/habitStorage');
  const acknowledged: string[] = [];
  for (const event of events) {
    const habit = (await loadHabits()).find(h => h.id === event.id);
    if (habit) {
      const next = applyWidgetHabitCheckIn(habit, event);
      if (next !== habit) await saveHabit(next);
    }
    acknowledged.push(event.eventId);
  }
  await bridge.acknowledgeHabitCheckIns({ ids: acknowledged });
};

export const signalCollectionWidgetChange = async () => {
  if (!isAndroidNative()) return;
  await pushCollectionsToWidgets();
  await bridge.signalChange();
};

export const pushTasksToWidget = async (): Promise<void> => {
  // Several WebViews (app + launcher host) share storage but not memory. A
  // long-lived host's in-memory list goes stale after edits elsewhere, so the
  // widget always reads stored tasks — never resurrects deleted/old tasks.
  const taskStorage = await import('@/utils/taskStorage');
  if (!taskStorage.hasPendingTaskWrite()) taskStorage.clearTasksCache();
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
  const live = items.filter((t) => !(t as { isDeleted?: boolean }).isDeleted);
  const payload = buildWidgetPayload(live, priorities, folders || [], sections || []);
  const dark = document.documentElement.classList.contains('dark');
  await bridge.updateTasks({ ...payload, dark, accent: widgetAccent(), background: widgetBackground() });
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
    await consumeHabitCheckIns();
    const { clearNotesCache } = await import('@/utils/noteStorage');
    clearNotesCache();
    window.dispatchEvent(new Event('notesRestored'));
    window.dispatchEvent(new CustomEvent('habitsUpdated', { detail: { fromWidget: true } }));
    window.dispatchEvent(new Event('tasksRestored'));
    await pushTasksToWidget();
    await pushCollectionsToWidgets();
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
  let collectionTimer: ReturnType<typeof setTimeout> | undefined;
  const scheduleCollections = () => {
    clearTimeout(collectionTimer);
    collectionTimer = setTimeout(() => { void serialize(pushCollectionsToWidgets); }, 200);
  };
  window.addEventListener('notesUpdated', scheduleCollections);
  window.addEventListener('notesRestored', scheduleCollections);
  window.addEventListener('habitsUpdated', scheduleCollections);
  window.addEventListener('foldersUpdated', scheduleCollections);
  // Leaving the app: flush immediately so the launcher shows the latest list.
  const flushNow = () => {
    clearTimeout(pushTimer); clearTimeout(collectionTimer);
    void serialize(async () => { await pushTasksToWidget(); await pushCollectionsToWidgets(); });
  };
  // Widget follows the app theme: re-push whenever the root class changes.
  new MutationObserver(() => { schedulePush(); scheduleCollections(); }).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class', 'data-accent'],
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
