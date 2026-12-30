import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { TaskInputSheet } from "@/components/TaskInputSheet";
import { getSetting } from "@/utils/settingsStorage";
import { loadTodoItems, deleteTodoItem, saveTodoItem } from "@/utils/todoItemsStorage";
import { genId } from "@/utils/genId";
import { TodoItem, Folder, TaskSection } from "@/types/note";
import { toast } from "sonner";
import { TaskDetailPage } from "@/components/TaskDetailPage";
import { signalWidgetTaskChange } from "@/utils/widgetBridge";
import { clearTasksCache } from "@/utils/taskStorage";
import { TaskGoalQuantityDialog } from '@/components/task/TaskGoalQuantityDialog';
import { validateTaskGoal } from '@/utils/taskGoal';
import { useSubscription } from '@/contexts/SubscriptionContext';
import { isFreeWidget } from '@/utils/freeFeatures';
import { Button } from '@/components/ui/button';
import { PremiumCrown } from '@/components/PremiumCrown';

// Native bridge exposed by QuickAddOverlayActivity/QuickAddOverlayPlugin.
// On web / iOS (no plugin registered) close() is a no-op — we fall back to
// closing the sheet in-page.
interface LaunchContext { taskId?: string; goalQuantity?: boolean; habitDate?: string; folderId?: string; kind?: 'tasks' | 'notes' | 'habits'; itemId?: string; widgetType?: string }
interface QuickAddOverlayPlugin {
  close(): Promise<{ ok: boolean }>;
  getLaunchContext(): Promise<LaunchContext>;
  showKeyboard(): Promise<void>;
}
const QuickAddOverlay = registerPlugin<QuickAddOverlayPlugin>("QuickAddOverlay");

const SAVE_TIMEOUT_MS = 6000;
/** A hung storage call must never freeze the Send button until app restart. */
const withTimeout = <T,>(work: Promise<T>, ms = SAVE_TIMEOUT_MS): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("save timed out")), ms);
    work.then(
      (value) => { clearTimeout(timer); resolve(value); },
      (error) => { clearTimeout(timer); reject(error); },
    );
  });

const readLaunchContext = (): Promise<LaunchContext> =>
  Capacitor.getPlatform() === 'android'
    ? withTimeout(QuickAddOverlay.getLaunchContext(), 1500).catch(() => ({}))
    : Promise.resolve({});

/**
 * Lightweight route rendered inside the translucent Android overlay Activity.
 *
 * Mounts the REAL <TaskInputSheet/> the in-app flow uses, wired to the same
 * providers (Subscription, i18n, GlobalTags) already installed by App.tsx and
 * to the same task-persistence layer (loadTodoItems / saveTodoItems).
 *
 * The page background is transparent so the native activity's dim scrim
 * shows through behind the sheet.
 */
const QuickAdd = () => {
  useTranslation();
  const [folders, setFolders] = useState<Folder[]>([]);
  const [sections] = useState<TaskSection[]>([]);
  const [isOpen, setIsOpen] = useState(true);
  const [ready, setReady] = useState(false);
  const [taskId, setTaskId] = useState<string>();
  const [quantityOpen, setQuantityOpen] = useState(false);
  const [launchFolderId, setLaunchFolderId] = useState<string | null>(null);
  // Bumped on every widget reopen: remounts the sheet so no stale "sending"
  // state from a previous session can block the Send button.
  const [sessionKey, setSessionKey] = useState(0);
  const [items, setItems] = useState<TodoItem[]>([]);

  useEffect(() => {
    let active = true;
    (async () => {
      const context = await readLaunchContext();
      if (!active) return;
      setTaskId(context.taskId);
      setQuantityOpen(!!context.goalQuantity);
      setLaunchFolderId(context.folderId || null);
      // Adding a task needs no task list: show the sheet now, load in background.
      if (!context.taskId) setReady(true);
      clearTasksCache();
      const loaded = await withTimeout(loadTodoItems()).catch(() => [] as TodoItem[]);
      if (!active) return;
      setItems(loaded);
      setReady(true);
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!ready || taskId || !isOpen || Capacitor.getPlatform() !== 'android') return;
    const timer = setTimeout(() => { QuickAddOverlay.showKeyboard().catch(() => {}); }, 60);
    return () => clearTimeout(timer);
  }, [ready, taskId, isOpen, sessionKey]);

  // The native overlay activity is parked (not finished) when the sheet
  // closes, so the next widget tap arrives here as 'quickAddReopen' on the
  // warm WebView: reset the sheet instantly, no reload.
  useEffect(() => {
    if (Capacitor.getPlatform() !== 'android') return;
    const onReopen = (event: Event) => {
      const id = (event as CustomEvent<{ taskId?: string }>).detail?.taskId;
      setTaskId(id || undefined);
      setSessionKey(key => key + 1);
      setIsOpen(true);
      void (async () => {
        const context = await readLaunchContext();
        setQuantityOpen(!!context.goalQuantity);
        setLaunchFolderId(context.folderId || null);
        clearTasksCache();
        const loaded = await withTimeout(loadTodoItems()).catch(() => null);
        if (loaded) setItems(loaded);
        const f = await getSetting<Folder[]>("todoFolders", []).catch(() => null);
        if (Array.isArray(f)) setFolders(f);
      })();
    };
    window.addEventListener('quickAddReopen', onReopen);
    return () => window.removeEventListener('quickAddReopen', onReopen);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const f = await getSetting<Folder[]>("todoFolders", []);
        if (Array.isArray(f)) setFolders(f);
      } catch {}
    })();
  }, []);

  // Make the WebView + document transparent so the launcher shows through
  // behind the sheet (fixes the white background on Android overlay).
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const root = document.getElementById("root");
    const prev = {
      htmlBg: html.style.background,
      bodyBg: body.style.background,
      rootBg: root?.style.background ?? "",
      htmlColor: (html.style as CSSStyleDeclaration).backgroundColor,
      bodyColor: (body.style as CSSStyleDeclaration).backgroundColor,
    };
    html.style.background = "transparent";
    body.style.background = "transparent";
    (html.style as CSSStyleDeclaration).backgroundColor = "transparent";
    (body.style as CSSStyleDeclaration).backgroundColor = "transparent";
    if (root) root.style.background = "transparent";
    document.body.classList.add("quick-add-overlay");
    return () => {
      html.style.background = prev.htmlBg;
      body.style.background = prev.bodyBg;
      (html.style as CSSStyleDeclaration).backgroundColor = prev.htmlColor;
      (body.style as CSSStyleDeclaration).backgroundColor = prev.bodyColor;
      if (root) root.style.background = prev.rootBg;
      document.body.classList.remove("quick-add-overlay");
    };
  }, []);

  const closeOverlay = useCallback(() => {
    setIsOpen(false);
    if (Capacitor.isNativePlatform()) {
      QuickAddOverlay.close().catch(() => {});
    }
  }, []);

  const handleAddTask = useCallback(
    async (task: Omit<TodoItem, "id" | "completed">) => {
      // Send clears the sheet immediately; the write finishes in the background.
      // A slow phone write used to hold Send even though the task was saved.
      const id = genId();
      const newItem: TodoItem = { id, completed: false, createdAt: new Date(), ...task };
      setItems(previous => [...previous.filter(item => item.id !== id), newItem]);
      void (async () => {
        // Same id on every attempt, so a late-finishing write never duplicates.
        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            const { persisted } = await withTimeout(saveTodoItem(newItem), 15000);
            if (!persisted) throw new Error("persist failed");
            void notifyChange(id);
            const reminderTime = newItem.reminderTime;
            if (reminderTime) {
              import("@/utils/reminderScheduler").then(({ scheduleTaskReminder }) => {
                scheduleTaskReminder(id, newItem.text, new Date(reminderTime), newItem.isUrgent, newItem.priority).catch(() => {});
              });
            }
            return;
          } catch (e) {
            console.warn("[quick-add] save attempt failed", e);
            clearTasksCache();
            await new Promise(resolve => setTimeout(resolve, 600));
          }
        }
        setItems(previous => previous.filter(item => item.id !== id));
        toast.error(`Could not save "${newItem.text}" — please add it again`);
      })();
    },
    [],
  );

  const handleCreateFolder = useCallback(
    async (name: string, color: string) => {
      const newFolder: Folder = {
        id: genId(),
        name,
        color,
        isDefault: false,
        createdAt: new Date(),
      };
      const next = [...folders, newFolder];
      setFolders(next);
      const { setSetting } = await import("@/utils/settingsStorage");
      await setSetting("todoFolders", next);
    },
    [folders],
  );

  const notifyChange = async (id: string) => {
    window.dispatchEvent(new Event('tasksUpdated'));
    try {
      const channel = new BroadcastChannel('flowist:tasks');
      channel.postMessage({ type: 'task-added', id, source: 'quick-add' });
      channel.close();
      localStorage.setItem('quickAdd:lastAddedAt', String(Date.now()));
      localStorage.setItem('quickAdd:lastAddedId', id);
    } catch {}
    // Notification failure must not turn a successfully saved task into a retry.
    await withTimeout(signalWidgetTaskChange(), 4000).catch(() => {});
  };

  const updateTask = async (task: TodoItem) => {
    const result = await saveTodoItem(task);
    if (!result.persisted) { toast.error(i18n.t("auto.couldNotSaveTask_49ec6", "Could not save task")); return; }
    setItems(previous => previous.map(item => item.id === task.id ? result.item : item));
    await notifyChange(task.id);
  };
  const deleteTask = async (id: string) => {
    if (!await deleteTodoItem(id)) { toast.error(i18n.t("auto.couldNotDeleteTask_e249f", "Could not delete task")); return; }
    setItems(previous => previous.filter(item => item.id !== id));
    await notifyChange(id);
    closeOverlay();
  };
  const convertTask = async (task: TodoItem) => {
    try {
      const { saveNoteToDBSingle } = await import('@/utils/noteStorage');
      await saveNoteToDBSingle({
        id: genId(), type: 'regular', title: task.text, content: task.description || '',
        voiceRecordings: [], images: task.imageUrl ? [task.imageUrl] : [],
        createdAt: new Date(), updatedAt: new Date(),
      });
      await deleteTask(task.id);
    } catch { toast.error(i18n.t("auto.couldNotConvertTask_c2cc5", "Could not convert task")); }
  };
  const selectedTask = items.find(item => item.id === taskId) ?? null;
  const selectedGoal = validateTaskGoal(selectedTask?.goal);

  return (
    <div className="fixed inset-0 pointer-events-auto">
      {ready && selectedGoal && selectedTask && <TaskGoalQuantityDialog key={sessionKey} open={quantityOpen} goal={selectedGoal}
        onOpenChange={open => { setQuantityOpen(open); if (!open) closeOverlay(); }}
        onConfirm={goal => { void updateTask({ ...selectedTask, goal, completed: goal.current >= goal.target }); }} />}
      {ready && taskId ? <>
        <div className="absolute inset-0" onClick={closeOverlay} />
        <TaskDetailPage
          launcherOverlay isOpen={isOpen} task={selectedTask} folders={folders} allTasks={items}
          onClose={closeOverlay} onUpdate={updateTask} onDelete={deleteTask}
          onDuplicate={async task => {
            const duplicate = { ...task, id: genId(), completed: false };
            const saved = await saveTodoItem(duplicate);
            if (!saved.persisted) { toast.error(i18n.t("auto.couldNotSaveTask_49ec6", "Could not save task")); return; }
            setItems(previous => [saved.item, ...previous]);
            await notifyChange(duplicate.id);
          }}
          onConvertToNote={convertTask}
          onMoveToFolder={(id, folderId) => {
            const task = items.find(item => item.id === id);
            if (task) void updateTask({ ...task, folderId: folderId ?? undefined });
          }}
        />
      </> : ready && <TaskInputSheet
        key={sessionKey}
        isOpen={isOpen} onClose={closeOverlay} onAddTask={handleAddTask}
        folders={folders} selectedFolderId={launchFolderId} onCreateFolder={handleCreateFolder} sections={sections}
      />}
    </div>
  );
};

const CollectionOverlay = lazy(() => import('@/components/LauncherCollectionOverlay').then(m => ({ default: m.LauncherCollectionOverlay })));

const LauncherHost = () => {
  useTranslation();
  const { isPro, isLoading, requireProFeature } = useSubscription();
  const [context, setContext] = useState<LaunchContext | null>(null);
  const [open, setOpen] = useState(true);
  const [session, setSession] = useState(0);
  const close = useCallback(() => {
    setOpen(false);
    if (Capacitor.isNativePlatform()) void QuickAddOverlay.close().catch(() => {});
  }, []);
  useEffect(() => {
    let active = true;
    const read = async () => {
      // Web-only inspection path; native always takes its explicit Intent context.
      const webKind = new URLSearchParams(window.location.search).get('kind');
      const value = Capacitor.isNativePlatform() ? await readLaunchContext()
        : { kind: webKind === 'notes' || webKind === 'habits' ? webKind : 'tasks', widgetType: new URLSearchParams(window.location.search).get('widgetType') ?? (webKind === 'notes' ? 'notes' : webKind === 'habits' ? 'habits' : 'add-task') } as LaunchContext;
      if (active) { setContext(value); setOpen(true); setSession(n => n + 1); }
    };
    void read();
    window.addEventListener('quickAddReopen', read);
    return () => { active = false; window.removeEventListener('quickAddReopen', read); };
  }, []);
  useEffect(() => {
    if (context?.kind !== 'notes' && context?.kind !== 'habits') return;
    document.body.classList.add('quick-add-overlay');
    const nodes = [document.documentElement, document.body, document.getElementById('root')].filter((n): n is HTMLElement => !!n);
    const previous = nodes.map(n => n.style.background);
    nodes.forEach(n => { n.style.background = 'transparent'; });
    return () => {
      nodes.forEach((n, i) => { n.style.background = previous[i]; });
      document.body.classList.remove('quick-add-overlay');
    };
  }, [context?.kind]);
  const allowed = isPro || isFreeWidget(context?.widgetType ?? 'tasks');
  useEffect(() => {
    if (context && open && !isLoading && !allowed) requireProFeature('premium_widgets');
  }, [session, isLoading, allowed, open, context, requireProFeature]);
  if (!context || !open) return null;
  if (isLoading && !isFreeWidget(context.widgetType ?? 'tasks')) return null;
  if (!allowed) return <div className="fixed inset-0 flex items-end justify-center pb-8" onClick={close}>
    <Button variant="outline" className="gap-2" onClick={event => { event.stopPropagation(); requireProFeature('premium_widgets'); }}><PremiumCrown size={20} />{i18n.t("auto.unlockWidget_e03f1", "Unlock widget")}</Button>
  </div>;
  if (context.kind === 'notes' || context.kind === 'habits') return <Suspense fallback={null}>
    <CollectionOverlay key={session} kind={context.kind} itemId={context.itemId} folderId={context.folderId} goalQuantity={context.goalQuantity} habitDate={context.habitDate} onClose={close} />
  </Suspense>;
  return <QuickAdd key={`task-${session}`} />;
};

export default LauncherHost;
