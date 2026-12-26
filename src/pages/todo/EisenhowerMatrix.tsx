import { displayText, exampleHint } from '@/i18n/displayText';
import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import { useEffect, useMemo, useState, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Plus, MoreVertical, LayoutGrid, Eye, EyeOff, Check, Settings2, Trash2 } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
} from '@/components/ui/dropdown-menu';
import { loadTasksFromDB, putTaskInDB, updateTaskInDB, deleteTaskFromDB } from '@/utils/taskStorage';
import { TodoItem, Priority, Folder } from '@/types/note';
import { TodoBottomNavigation } from '@/components/TodoBottomNavigation';
import { TaskInputSheet } from '@/components/TaskInputSheet';
import { AppLogo } from '@/components/AppLogo';
import { SectionHeaderRow } from '@/components/SectionHeaderRow';
import { cn } from '@/lib/utils';
import { triggerHaptic } from '@/utils/haptics';
import { toast } from 'sonner';
import { genId } from '@/utils/genId';
import { getSetting, setSetting } from '@/utils/settingsStorage';
import { useSubscription } from '@/contexts/SubscriptionContext';
import { Button } from '@/components/ui/button';
import { FloatingAddButton } from '@/components/FloatingAddButton';
import { pickTargetFolder } from '@/utils/folderAutoAssign';

type QuadrantId = 'q1' | 'q2' | 'q3' | 'q4';

interface QuadrantDef {
  id: QuadrantId;
  title: string;
  shortTitle: string;
  priority: Priority;
  accent: string;
  badge: string;
  dot: string;
  romanLabel: string;
}

const QUADRANTS: QuadrantDef[] = [
  { id: 'q1', title: 'Urgent & Important', get shortTitle() { return i18n.t("auto.doNow_3fbbb", "Do Now"); }, priority: 'high', accent: 'matrix-q1 matrix-accent', badge: 'matrix-q1 matrix-badge', dot: 'matrix-q1 matrix-dot', romanLabel: 'I' },
  { id: 'q2', title: 'Not Urgent & Important', get shortTitle() { return i18n.t("auto.schedule_0a8ad", "Schedule"); }, priority: 'medium', accent: 'matrix-q2 matrix-accent', badge: 'matrix-q2 matrix-badge', dot: 'matrix-q2 matrix-dot', romanLabel: 'II' },
  { id: 'q3', title: 'Urgent & Unimportant', get shortTitle() { return i18n.t("auto.delegate_12ab2", "Delegate"); }, priority: 'low', accent: 'matrix-q3 matrix-accent', badge: 'matrix-q3 matrix-badge', dot: 'matrix-q3 matrix-dot', romanLabel: 'III' },
  { id: 'q4', title: 'Not Urgent & Unimportant', get shortTitle() { return i18n.t("auto.eliminate_bc2d6", "Eliminate"); }, priority: 'none', accent: 'matrix-q4 matrix-accent', badge: 'matrix-q4 matrix-badge', dot: 'matrix-q4 matrix-dot', romanLabel: 'IV' },
];

const getQuadrantForTask = (t: TodoItem): QuadrantId => {
  if (t.quadrant) return t.quadrant;
  const p = (t.priority || 'none') as string;
  if (p === 'high') return 'q1';
  if (p === 'medium') return 'q2';
  if (p === 'low') return 'q3';
  return 'q4';
};

const formatDue = (d?: Date) => {
  if (!d) return '';
  const date = new Date(d);
  const today = new Date();
  const tomorrow = new Date(); tomorrow.setDate(today.getDate() + 1);
  const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  const time = date.getHours() || date.getMinutes()
    ? date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : '';
  if (sameDay(date, today)) return time ? `Today, ${time}` : 'Today';
  if (sameDay(date, tomorrow)) return time ? `Tomorrow, ${time}` : 'Tomorrow';
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' }) + (time ? `, ${time}` : '');
};

type FilterId = 'all' | 'high' | 'medium' | 'low' | 'uncategorized';
const FILTERS: { id: FilterId; label: string }[] = [
  { id: 'all', get label() { return i18n.t("auto.all_6a720", "All"); } },
  { id: 'high', get label() { return i18n.t("auto.high_b1a59", "High"); } },
  { id: 'medium', get label() { return i18n.t("auto.medium_d4049", "Medium"); } },
  { id: 'low', get label() { return i18n.t("auto.low_a1249", "Low"); } },
  { id: 'uncategorized', get label() { return i18n.t("auto.uncategorized_4ef7d", "Uncategorized"); } },
];

const matchesFilter = (task: TodoItem, f: FilterId): boolean => {
  if (f === 'all') return true;
  const p = (task.priority || 'none') as string;
  if (f === 'uncategorized') return p === 'none' || !task.priority;
  return p === f;
};

const EisenhowerMatrix = () => {
  useTranslation();
  const navigate = useNavigate();
  const { requireCapacity } = useSubscription();
  const [params, setParams] = useSearchParams();
  const activeQ = params.get('q') as QuadrantId | null;
  const [tasks, setTasks] = useState<TodoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpenFor, setAddOpenFor] = useState<QuadrantId | null>(null);
  const [filter, setFilter] = useState<FilterId>('all');
  const [showCompleted, setShowCompleted] = useState(true);
  const [showDetails, setShowDetails] = useState(false);
  const [folders, setFolders] = useState<Folder[]>([]);
  const quadrantOptions = QUADRANTS.map(q => ({ id: q.id, label: `${q.romanLabel} · ${displayText(q.shortTitle)} — ${displayText(q.title)}` }));
  const chooseQuadrant = (id: string) => {
    const quadrant = QUADRANTS.find(q => q.id === id);
    if (quadrant) setAddOpenFor(quadrant.id);
  };

  const reload = useCallback(async () => {
    try {
      const t = await loadTasksFromDB();
      setTasks(t);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
    // Two-way sync: refresh when tasks are added/updated anywhere else
    const onTasksUpdated = () => reload();
    window.addEventListener('tasksUpdated', onTasksUpdated);
    window.addEventListener('tasksRestored', onTasksUpdated);
    // Cross-tab sync (storage events fire in other tabs)
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key.includes('task') || e.key.includes('todo')) reload();
    };
    window.addEventListener('storage', onStorage);
    // Refresh when tab becomes visible again
    const onVisible = () => { if (document.visibilityState === 'visible') reload(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('tasksUpdated', onTasksUpdated);
      window.removeEventListener('tasksRestored', onTasksUpdated);
      window.removeEventListener('storage', onStorage);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [reload]);

  useEffect(() => {
    getSetting<Folder[] | null>('todoFolders', null).then(f => {
      if (f) setFolders(f.map(x => ({ ...x, createdAt: new Date(x.createdAt) })));
    });
  }, []);

  // Skeleton removed — render empty/loaded UI directly per UX request.

  useEffect(() => {
    if (activeQ) setSetting('eisenhowerLastQuadrant', activeQ);
  }, [activeQ]);

  useEffect(() => {
    getSetting<FilterId>('eisenhowerLastFilter', 'all').then(f => {
      if (FILTERS.find(x => x.id === f)) setFilter(f);
    });
    getSetting<boolean>('eisenhowerShowCompleted', true).then(v => setShowCompleted(v));
    getSetting<boolean>('eisenhowerShowDetails', false).then(v => setShowDetails(v));
  }, []);
  useEffect(() => { setSetting('eisenhowerLastFilter', filter); }, [filter]);
  useEffect(() => { setSetting('eisenhowerShowCompleted', showCompleted); }, [showCompleted]);
  useEffect(() => { setSetting('eisenhowerShowDetails', showDetails); }, [showDetails]);

  // Group tasks (include completed; UI decides display)
  const grouped = useMemo(() => {
    const map: Record<QuadrantId, TodoItem[]> = { q1: [], q2: [], q3: [], q4: [] };
    for (const t of tasks) {
      map[getQuadrantForTask(t)].push(t);
    }
    return map;
  }, [tasks]);

  const toggleComplete = async (task: TodoItem) => {
    triggerHaptic('light').catch(() => {});
    const becomingComplete = !task.completed;
    const updated = tasks.map(t => t.id === task.id
      ? { ...t, completed: becomingComplete, completedAt: becomingComplete ? new Date() : undefined }
      : t);
    setTasks(updated);
    await updateTaskInDB(task.id, { completed: becomingComplete, completedAt: becomingComplete ? new Date() : undefined, modifiedAt: new Date() });
    window.dispatchEvent(new Event('tasksUpdated'));
  };


  const deleteTask = async (task: TodoItem) => {
    if (!confirm(`Delete "${task.text}"?`)) return;
    triggerHaptic('medium').catch(() => {});
    const updated = tasks.filter(t => t.id !== task.id);
    setTasks(updated);
    await deleteTaskFromDB(task.id);
    window.dispatchEvent(new Event('tasksUpdated'));
    toast.success(i18n.t("auto.taskDeleted_d3c52", "Task deleted"), { duration: 1000 });
  };

  const handleCreateFolder = async (name: string, color: string) => {
    const newFolder: Folder = { id: genId(), name, color, isDefault: false, createdAt: new Date() };
    const updated = [...folders, newFolder];
    setFolders(updated);
    await setSetting('todoFolders', updated);
  };

  const handleAddTaskFromSheet = async (
    task: Omit<TodoItem, 'id' | 'completed'>,
    q: QuadrantId,
  ) => {
    // Free plan capacity: 10 tasks per quadrant
    const currentInQuadrant = tasks.filter(t => getQuadrantForTask(t) === q).length;
    if (!requireCapacity('eisenhowerTasksPerQuadrant', currentInQuadrant)) return;
    const quad = QUADRANTS.find(x => x.id === q);
    if (!quad) return;
    const now = new Date();
    const newTask: TodoItem = {
      id: genId(),
      completed: false,
      createdAt: now,
      modifiedAt: now,
      ...task,
      // Keep the user's chosen priority; the quadrant is stored separately.
      priority: task.priority && task.priority !== 'none' ? task.priority : quad.priority,
      quadrant: q,
      folderId: task.groceryCategory ? undefined : task.folderId ?? pickTargetFolder(folders)?.id,
    } as TodoItem;
    const updated = [newTask, ...tasks];
    setTasks(updated);
    await putTaskInDB(newTask);
    // Push the new task explicitly so it reaches the cloud even if the
    // batched saveTasksToDB throttles or coalesces writes.
    window.dispatchEvent(new Event('tasksUpdated'));
    toast.success(i18n.t("auto.taskAdded_6bb7d", "Task added"), { duration: 1000 });
  };

  // ============= Quadrant Detail View =============
  if (activeQ) {
    const quad = QUADRANTS.find(q => q.id === activeQ);
    if (!quad) {
      setParams({});
      return null;
    }
    const allItems = grouped[activeQ];
    const visibleByCompletion = showCompleted ? allItems : allItems.filter(t => !t.completed);
    const items = visibleByCompletion.filter(t => matchesFilter(t, filter));
    return (
      <div className="min-h-screen bg-muted/30 pb-20">
        <header className="sticky top-0 bg-muted/30 backdrop-blur z-20" style={{ paddingTop: 'var(--safe-top, 0px)', paddingLeft: 'var(--safe-left, 0px)', paddingRight: 'var(--safe-right, 0px)' }}>
          <div className="flex items-center justify-between px-3 py-3">
            <div className="flex items-center gap-2 min-w-0">
              <AppLogo size="header" />
              <button
                onClick={() => setParams({})}
                className="p-2 -ml-2 rounded-full hover:bg-muted active:bg-muted/70"
                aria-label={i18n.t("auto.backToMatrixOverview_7a9c2", "Back to matrix overview")}
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <h1 className="text-lg font-bold truncate">{quad.title}</h1>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setShowCompleted(v => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-medium border border-border bg-background active:bg-muted"
                aria-pressed={showCompleted}
                aria-label={showCompleted ? i18n.t("auto.hideCompletedTasks_cb7a0", "Hide completed tasks") : i18n.t("auto.showCompletedTasks_922ab", "Show completed tasks")}
              >
                {showCompleted ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                {showCompleted ? i18n.t("auto.hide_34d8b", "Hide") : i18n.t("auto.show_d97d1", "Show")} completed
              </button>
              <button className="p-2 rounded-full hover:bg-muted" aria-label={i18n.t("auto.moreOptions_86c0a", "More options")}>
                <MoreVertical className="h-5 w-5" />
              </button>
            </div>
          </div>
          <div
            role="tablist"
            aria-label={i18n.t("auto.filterTasks_a19c7", "Filter tasks")}
            className="flex gap-2 px-3 pb-2 overflow-x-auto scrollbar-hide"
          >
            {FILTERS.map(f => {
              const active = filter === f.id;
              return (
                <button
                  key={f.id}
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(f.id)}
                  className={cn(
                    'px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors',
                    active
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-background text-muted-foreground border border-border'
                  )}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </header>

        <main className="px-3 pt-2">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center pt-16 px-6">
              <div className="w-40 h-40 rounded-3xl bg-muted/60 flex items-center justify-center mb-4">
                <LayoutGrid className={cn('h-16 w-16', quad.accent)} />
              </div>
              <p className="text-base font-semibold">
                {allItems.length === 0 ? i18n.t("auto.noTasksHereYet_6fc12", "No tasks here yet") : `No ${filter === 'all' ? '' : filter + ' '}tasks`}
              </p>
              <p className="text-sm text-muted-foreground mt-1 max-w-xs">
                {allItems.length === 0 ? (
                  <>
                    {quad.id === 'q1' && i18n.t("auto.crisesAndDeadlinesThatNeed_8cf84", "Crises and deadlines that need attention right now.")}
                    {quad.id === 'q2' && i18n.t("auto.planningGrowthAndGoalsSchedule_575bb", "Planning, growth and goals — schedule time for these.")}
                    {quad.id === 'q3' && i18n.t("auto.interruptionsToDelegateOrBatch_945f4", "Interruptions to delegate or batch when possible.")}
                    {quad.id === 'q4' && i18n.t("auto.distractionsToMinimizeOrEliminate_67fff", "Distractions to minimize or eliminate.")}
                  </>
                ) : (
                  'Try a different filter or add a new task.'
                )}
              </p>
              <button
                onClick={() => setAddOpenFor(activeQ)}
                className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary text-primary-foreground font-medium text-sm shadow-md active:scale-95 transition-transform"
              >
                <Plus className="h-4 w-4" />
                {i18n.t("auto.addFirstTask_dcea3", "Add first task")}
              </button>
            </div>
          ) : (
            <div className="bg-background rounded-2xl divide-y divide-border/60 shadow-sm">
              <div className="px-4 py-3 flex items-center justify-between">
                <span className="text-base font-bold">{FILTERS.find(f => f.id === filter)?.label}</span>
                <span className="text-sm text-muted-foreground">{items.length}</span>
              </div>
              {items.map(task => (
                <div
                  key={task.id}
                  className="w-full flex items-center gap-2 px-4 py-3 active:bg-muted/40"
                >
                  <button
                    onClick={() => toggleComplete(task)}
                    className="flex flex-1 items-center gap-3 text-left min-w-0"
                  >
                    <span
                      className={cn(
                        'h-5 w-5 rounded-full border-2 flex-shrink-0 flex items-center justify-center transition-all duration-500 ease-out',
                        quad.dot,
                        task.completed && quad.badge
                      )}
                    >
                      {task.completed && <Check className="h-3.5 w-3.5 text-white animate-in zoom-in-50 duration-300" strokeWidth={3} />}
                    </span>
                    <span
                      className={cn(
                        'flex-1 text-sm truncate',
                        task.completed && 'line-through text-muted-foreground'
                      )}
                    >
                      {task.text}
                    </span>
                    {task.dueDate && (
                      <span className={cn(
                        'text-xs font-medium flex-shrink-0',
                        task.completed ? 'text-muted-foreground' : 'text-primary'
                      )}>
                        {formatDue(task.dueDate)}
                      </span>
                    )}
                  </button>
                  <button
                    onClick={() => deleteTask(task)}
                    className="p-2 -mr-2 rounded-full text-muted-foreground hover:text-destructive hover:bg-destructive/10 active:scale-95"
                    aria-label={i18n.t("auto.delete_4b7c0", "Delete {{v0}}", { v0: task.text })}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </main>

        <button
          onClick={() => setAddOpenFor(activeQ)}
          className="fixed bottom-20 right-5 z-30 h-14 w-14 rounded-full bg-primary text-primary-foreground shadow-xl flex items-center justify-center active:scale-95 transition-transform"
          style={{ marginBottom: 'var(--safe-bottom, 0px)' }}
          aria-label={i18n.t("auto.addTask_24700", "Add task")}
        >
          <Plus className="h-7 w-7" />
        </button>

        <TaskInputSheet
          isOpen={addOpenFor !== null}
          quadrantOptions={quadrantOptions}
          selectedQuadrant={addOpenFor ?? undefined}
          onQuadrantChange={chooseQuadrant}
          onClose={() => setAddOpenFor(null)}
          onAddTask={(task) => addOpenFor && handleAddTaskFromSheet(task, addOpenFor)}
          folders={folders}
          selectedFolderId={null}
          onCreateFolder={handleCreateFolder}
        />

        <TodoBottomNavigation />
      </div>
    );
  }

  // ============= Overview (4 quadrants) =============
  return (
    <div className="matrix-page">
      <header className="matrix-header sticky top-0 z-20">
        <SectionHeaderRow title={i18n.t("auto.eisenhowerMatrix_623ec", "Eisenhower Matrix")} />
      </header>
      <main className="matrix-main">
        <div className="matrix-grid">
          {QUADRANTS.map(q => {
            const all = grouped[q.id];
            const items = showCompleted ? all : all.filter(t => !t.completed);
            return (
              <section key={q.id} className={cn('matrix-quadrant', `matrix-${q.id}`)} aria-label={displayText(q.title)}>
                <Button variant="ghost" className="matrix-quadrant-heading" onClick={() => setParams({ q: q.id })} aria-label={i18n.t("auto.open_2c241", "Open {{v0}}", { v0: q.title })}>
                  <span className={cn('matrix-roman', q.badge)}>{q.romanLabel}</span>
                  <span><strong>{displayText(q.shortTitle)}</strong><span className="matrix-subtitle">{displayText(q.title)}</span></span>
                </Button>
                <div className="matrix-task-list" role="region" aria-label={i18n.t("auto.tasks_1a7ed", "{{v0}} tasks", { v0: q.shortTitle })} tabIndex={0}>
                  {!loading && items.length === 0 && <p className="text-sm text-muted-foreground">{i18n.t("auto.noTasksYet_1562a", "No tasks yet")}</p>}
                  {items.map(task => (
                    <div key={task.id} className="matrix-task-row">
                      <Button variant="ghost" className="matrix-check" onClick={() => toggleComplete(task)} aria-pressed={task.completed} aria-label={`${task.completed ? 'Uncomplete' : 'Complete'} ${task.text}`}>
                        {task.completed && <Check strokeWidth={3} />}
                      </Button>
                      <div className="matrix-task-title">
                        <p className={cn(task.completed && 'line-through text-muted-foreground')}>{task.text}</p>
                        {showDetails && task.dueDate && <span className="matrix-task-due">{formatDue(task.dueDate)}</span>}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="matrix-footer">
                  <span className="matrix-count" aria-label={i18n.t("auto.tasks_1a7ed", "{{v0}} tasks", { v0: items.length })}>{items.length}</span>
                  <Button variant="ghost" size="icon" className="matrix-add" onClick={() => setAddOpenFor(q.id)} aria-label={i18n.t("auto.addTaskTo_3738c", "Add task to {{v0}}", { v0: q.shortTitle })}><Plus /></Button>
                </div>
              </section>
            );
          })}
        </div>
      </main>
      <FloatingAddButton aria-label={i18n.t("auto.addTask_24700", "Add task")} aria-expanded={addOpenFor !== null} onClick={() => setAddOpenFor('q1')} />
      <TaskInputSheet
        isOpen={addOpenFor !== null}
        quadrantOptions={quadrantOptions}
        selectedQuadrant={addOpenFor ?? undefined}
        onQuadrantChange={chooseQuadrant}
        onClose={() => setAddOpenFor(null)}
        onAddTask={(task) => addOpenFor && handleAddTaskFromSheet(task, addOpenFor)}
        folders={folders}
        selectedFolderId={null}
        onCreateFolder={handleCreateFolder}
      />
      <TodoBottomNavigation />
    </div>
  );
};

export default EisenhowerMatrix;
