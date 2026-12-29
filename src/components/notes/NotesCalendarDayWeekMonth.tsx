import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import { TaskGoalRing } from '@/components/task/TaskGoalRing';
import { TaskGoalQuantityDialog } from '@/components/task/TaskGoalQuantityDialog';
import { validateTaskGoal } from '@/utils/taskGoal';
import { useMemo, useState, type CSSProperties, type MouseEvent } from 'react';
import { startOfWeek, addDays, addWeeks, subWeeks, isSameDay, isSameMonth, startOfMonth, endOfMonth, endOfWeek, addMonths, subMonths,  } from 'date-fns';
import { format } from '@/i18n/dateFormat';
import { displayKey, displayText } from '@/i18n/displayText';
import { Check, ChevronDown, ChevronRight, SlidersHorizontal } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Note, TodoItem } from '@/types/note';
import { NoteCard } from '@/components/NoteCard';
import { NotesMasonryGrid } from '@/components/notes/NotesMasonryGrid';
import { TASK_CHECK_ICON, TASK_CIRCLE, TASK_FLAT_STYLE } from '@/utils/taskItemStyles';
import { Button } from '@/components/ui/button';
import { SectionHeaderRow } from '@/components/SectionHeaderRow';
import { calendarTaskList } from '@/utils/calendarTaskList';

interface Props {
  selectedDate: Date;
  onDateSelect: (d: Date) => void;
  notes?: Note[];
  onEditNote?: (n: Note) => void;
  onDeleteNote?: (id: string) => void;
  // Accepted for compatibility; ignored by this layout
  highlightedDates?: Date[];
  onBackgroundSettingsClick?: () => void;
  onAddClick?: () => void;
  onMonthClick?: () => void;
  onAddNote?: () => void;
  itemLabel?: string; // e.g. "Notes" or "Tasks"

  // Task rendering (optional). When provided, tasks display below the calendar
  // instead of notes, using a checklist row with a priority-colored ring.
  tasks?: TodoItem[];
  onTaskUpdate?: (task: TodoItem, updates: Partial<TodoItem>, parent?: TodoItem) => void;
  onTaskToggle?: (task: TodoItem) => void;
  onTaskClick?: (task: TodoItem) => void;
  onSubtaskToggle?: (parent: TodoItem, subtask: TodoItem) => void;
  onSubtaskClick?: (parent: TodoItem, subtask: TodoItem) => void;
  getPriorityColor?: (priorityId: string) => string;
}


type Mode = 'day' | 'week' | 'month';

const WEEK_LABELS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
// 1 January 2024 is a Monday; only the displayed weekday names follow the app language.
const weekLabels = () => WEEK_LABELS.map((_label, index) => format(addDays(new Date(2024, 0, 1), index), 'EEE').toUpperCase());
const dateKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

const DEFAULT_PRIORITY_COLORS: Record<string, string> = {
  high: '#ef4444',
  medium: '#f59e0b',
  low: '#db252d',
  none: '#d1d5db',
};

export const NotesCalendarDayWeekMonth = ({
  selectedDate,
  onDateSelect,
  notes = [],

  onEditNote,
  onDeleteNote,
  itemLabel = 'Notes',
  tasks,
  onTaskToggle,
  onTaskUpdate,
  onTaskClick,
  onSubtaskToggle,
  onSubtaskClick,
  getPriorityColor,
}: Props) => {
  useTranslation();
  const [quantityTask, setQuantityTask] = useState<{ task: TodoItem; parent?: TodoItem } | null>(null);
  const [mode, setMode] = useState<Mode>('day');
  const [expandedTaskIds, setExpandedTaskIds] = useState<Set<string>>(new Set());

  const isTaskMode = Array.isArray(tasks);

  const noteDateSet = useMemo(() => {
    const s = new Set<string>();
    if (isTaskMode) {
      for (const t of tasks || []) {
        if (t.dueDate) s.add(dateKey(new Date(t.dueDate)));
      }
    } else {
      for (const n of notes) if (!n.isDeleted && !n.isArchived) s.add(dateKey(new Date(n.createdAt)));
    }
    return s;
  }, [notes, tasks, isTaskMode]);

  // Anchor: start of week containing selectedDate (Monday-start)
  const weekStart = useMemo(
    () => startOfWeek(selectedDate, { weekStartsOn: 1 }),
    [selectedDate],
  );

  // For 'day' & 'week' we show 2 weeks strip (matches reference).
  const twoWeekDays = useMemo(() => {
    const days: Date[] = [];
    for (let i = 0; i < 14; i++) days.push(addDays(weekStart, i));
    return days;
  }, [weekStart]);

  // Full month grid for 'month'
  const monthDays = useMemo(() => {
    const monthStart = startOfMonth(selectedDate);
    const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const gridEnd = endOfWeek(endOfMonth(selectedDate), { weekStartsOn: 1 });
    const days: Date[] = [];
    let d = gridStart;
    while (d <= gridEnd) {
      days.push(d);
      d = addDays(d, 1);
    }
    return days.slice(0, 42);
  }, [selectedDate]);

  const selectedNotes = useMemo(
    () => notes.filter((n) => !n.isDeleted && !n.isArchived && isSameDay(new Date(n.createdAt), selectedDate)),
    [notes, selectedDate],
  );

  const selectedTasks = useMemo(
    () => calendarTaskList(tasks || [], selectedDate, 'all'),
    [tasks, selectedDate],
  );

  const sortedSelectedTasks = useMemo(() => {
    return selectedTasks;
  }, [selectedTasks]);

  const formatTaskTime = (task: TodoItem): string => {
    if (!task.reminderTime) return '';
    const d = new Date(task.reminderTime);
    if (isNaN(d.getTime())) return '';
    const h = d.getHours();
    const m = d.getMinutes();
    const period = h >= 12 ? 'PM' : 'AM';
    const hour12 = ((h + 11) % 12) + 1;
    return m === 0 ? `${hour12} ${period}` : `${hour12}:${String(m).padStart(2, '0')} ${period}`;
  };

  const ringColorFor = (task: TodoItem): string => {
    const id = (task.priority as string) || 'none';
    if (getPriorityColor) {
      const c = getPriorityColor(id);
      if (c) return c;
    }
    return DEFAULT_PRIORITY_COLORS[id] || DEFAULT_PRIORITY_COLORS.none;
  };

  const toggleExpanded = (taskId: string) => {
    setExpandedTaskIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  };

  const renderTodayStyleTask = (task: TodoItem, parent?: TodoItem) => {
    const hasSubtasks = !parent && !!task.subtasks?.length;
    const isExpanded = expandedTaskIds.has(task.id);
    const completedSubtasks = task.subtasks?.filter((st) => st.completed).length || 0;
    const totalSubtasks = task.subtasks?.length || 0;
    const priorityColor = ringColorFor(task);

    const handleToggle = (e: MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      if (!task.completed && validateTaskGoal(task.goal) && onTaskUpdate) { setQuantityTask({ task, parent }); return; }
      if (parent) onSubtaskToggle?.(parent, task);
      else onTaskToggle?.(task);
    };

    const handleOpen = () => {
      if (parent) onSubtaskClick?.(parent, task);
      else onTaskClick?.(task);
    };

    return (
      <div key={task.id} className={TASK_FLAT_STYLE.row}>
        <div className={TASK_FLAT_STYLE.clip}>
          <div className={cn(TASK_FLAT_STYLE.card, TASK_FLAT_STYLE.padding)}>
            <Button
              variant="ghost"
              size="icon"
              type="button"
              aria-label={task.completed ? i18n.t("auto.markIncomplete_3ae75", "Mark incomplete") : i18n.t("auto.markComplete_0c018", "Mark complete")}
              aria-pressed={task.completed}
              onClick={handleToggle}
              className={cn(
                TASK_CIRCLE.base,
                TASK_FLAT_STYLE.ringOffset,
                TASK_CIRCLE.size,
                'p-0 hover:bg-transparent',
                task.completed && TASK_CIRCLE.completed,
              )}
              style={{ '--task-priority-color': priorityColor, borderColor: task.completed ? undefined : priorityColor } as CSSProperties}
            >
              {task.completed && (
                <Check
                  className={cn(TASK_CHECK_ICON.base, TASK_CHECK_ICON.size)}
                  style={{ color: TASK_CHECK_ICON.completedColor }}
                  strokeWidth={TASK_CHECK_ICON.strokeWidth}
                />
              )}
            </Button>

            <div className="flex-1 min-w-0" onClick={handleOpen}>
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={cn(
                    'task-title min-w-0 truncate transition-all duration-300',
                    task.completed && 'text-muted-foreground line-through',
                  )}
                >
                  {task.text}
                </span>
              </div>
              {hasSubtasks && !isExpanded && (
                <p className="text-muted-foreground text-xs mt-1">
                  {completedSubtasks}/{totalSubtasks} subtasks
                </p>
              )}
            </div>

            <TaskGoalRing goal={task.goal} priorityColor={priorityColor} onClick={handleOpen} onUpdate={onTaskUpdate ? goal => onTaskUpdate(task, { goal }, parent) : undefined} />

            {hasSubtasks && (
              <Button
                variant="ghost"
                size="icon"
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleExpanded(task.id);
                }}
                className="h-auto w-auto rounded hover:bg-muted transition-colors flex-shrink-0 p-1 mt-0.5"
                aria-label={isExpanded ? i18n.t("auto.collapseSubtasks_83f3a", "Collapse subtasks") : i18n.t("auto.expandSubtasks_07173", "Expand subtasks")}
              >
                {isExpanded ? (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                )}
              </Button>
            )}
          </div>
        </div>

        {hasSubtasks && isExpanded && (
          <div className="ml-3 sm:ml-4 md:ml-5 pl-3 sm:pl-4 border-l-2 border-border/50">
            {task.subtasks?.map((subtask) => renderTodayStyleTask(subtask, task))}
          </div>
        )}
      </div>
    );
  };

  const quantityDialog = quantityTask?.task.goal ? <TaskGoalQuantityDialog open onOpenChange={open => { if (!open) setQuantityTask(null); }} goal={quantityTask.task.goal} onConfirm={goal => { onTaskUpdate?.(quantityTask.task, { goal, completed: goal.current >= goal.target, completedAt: goal.current >= goal.target ? new Date() : undefined }, quantityTask.parent); setQuantityTask(null); }} /> : null;

  const goPrev = () => {
    if (mode === 'month') onDateSelect(subMonths(selectedDate, 1));
    else onDateSelect(subWeeks(selectedDate, mode === 'day' ? 1 : 2));
  };
  const goNext = () => {
    if (mode === 'month') onDateSelect(addMonths(selectedDate, 1));
    else onDateSelect(addWeeks(selectedDate, mode === 'day' ? 1 : 2));
  };

  const renderDayCell = (d: Date, opts: { compact?: boolean; inMonth?: boolean } = {}) => {
    const selected = isSameDay(d, selectedDate);
    const dow = d.getDay(); // 0=Sun, 6=Sat
    const isSat = dow === 6;
    const isSun = dow === 0;
    const has = noteDateSet.has(dateKey(d));
    const dim = opts.inMonth === false;

    return (
      <button
        key={d.toISOString()}
        onClick={() => onDateSelect(d)}
        className={cn(
          'relative flex flex-col items-center justify-center gap-[2px] rounded-[14px] py-2 min-w-0 transition-colors',
          selected && 'bg-primary text-primary-foreground shadow-lg',
        )}
      >
        <span
          className={cn(
            'text-[17px] font-bold tabular-nums leading-none',
            selected
              ? 'text-primary-foreground'
              : dim
                ? 'text-muted-foreground/35'
                : has
                  ? 'text-primary'
                  : 'text-foreground',
          )}
        >
          {format(d, 'd')}
        </span>
        {!opts.compact && (
          <span
            className={cn(
              'text-[9.5px] font-semibold tracking-[0.05em] leading-none',
              selected ? 'text-primary-foreground/90' : 'text-muted-foreground/70',
            )}
          >
            {format(d, 'MMM').toUpperCase()}
          </span>
        )}
        <span
          className={cn(
            'mt-1 h-[3px] w-[3px] rounded-full',
            has
              ? selected
                ? 'bg-primary-foreground/85'
                : 'bg-primary'
              : 'bg-transparent',
          )}
        />
      </button>
    );
  };


  return (
    <div className={cn('w-full min-h-full', isTaskMode ? 'bg-tasks-bg' : 'bg-notes-bg')}>
      <header>
        <SectionHeaderRow className="calendar-section-header" title={<Button variant="ghost" onClick={() => onDateSelect(new Date())} aria-label={i18n.t("auto.jumpToToday_61c45", "Jump to today")}>{format(selectedDate, 'MMMM yyyy')}</Button>} actions={
        <div className="inline-flex items-center rounded-full bg-muted/60 p-0.5 text-[11px] sm:text-[13px] font-medium">
          {(['day', 'week', 'month'] as Mode[]).map((m) => (
            <Button variant="ghost"
              key={m}
              onClick={() => setMode(m)}
              className={cn(
                'h-7 px-1.5 sm:px-3 rounded-full transition-colors capitalize text-inherit',
                mode === m
                  ? 'bg-card text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.08)]'
                  : 'text-muted-foreground',
              )}
            >
              {displayText(m === 'day' ? 'Day' : m === 'week' ? 'Week' : 'Month')}
            </Button>
          ))}
        </div>} />
      </header>

      {/* Body */}
      {mode === 'month' ? (
        <div className="px-3 pb-3">
          <div className="grid grid-cols-7 mb-1">
            {weekLabels().map((l) => (
              <div key={l} className="text-center text-[10px] font-semibold tracking-wider text-muted-foreground/70 pb-1">
                {l}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {monthDays.map((d) =>
              renderDayCell(d, { compact: true, inMonth: isSameMonth(d, selectedDate) }),
            )}
          </div>
        </div>
      ) : (
        <div className="px-3">
          {/* Weekday labels */}
          <div className="grid grid-cols-7 mb-1">
            {weekLabels().map((l) => (
              <div
                key={l}
                className="text-center text-[10.5px] font-semibold tracking-wider pb-1 text-muted-foreground/70"
              >
                {l}
              </div>
            ))}
          </div>


          {/* Row 1 */}
          <div className="grid grid-cols-7 gap-1">
            {twoWeekDays.slice(0, 7).map((d) => renderDayCell(d))}
          </div>

          {mode === 'week' && (
            <>
              <div className="h-px bg-border/60 my-2 mx-1" />
              {/* Row 2 */}
              <div className="grid grid-cols-7 gap-1">
                {twoWeekDays.slice(7, 14).map((d) => renderDayCell(d))}
              </div>
            </>
          )}

          <div className="h-px bg-border/60 mt-3" />
        </div>
      )}

      {!isTaskMode && (
        <div className="px-4 pt-4 pb-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h3 className="text-[16px] font-bold text-foreground">
              {i18n.t(displayKey('{{items}} on {{date}}'), { items: displayText(itemLabel), date: format(selectedDate, 'MMM d') })}
            </h3>
            {selectedNotes.length > 0 && (
              <span className="inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 rounded-full bg-muted text-[11px] font-semibold text-foreground/70 tabular-nums">
                {selectedNotes.length}
              </span>
            )}
          </div>
          <button
            aria-label={i18n.t("auto.filter_d7dec", "Filter")}
            className="h-9 w-9 flex items-center justify-center rounded-full border border-border/60 active:bg-muted transition-colors"
          >
            <SlidersHorizontal className="h-[15px] w-[15px] text-foreground/70" />
          </button>
        </div>
      )}

      {/* List body */}
      <div className={cn('pb-24', isTaskMode ? 'w-full max-w-6xl xl:max-w-7xl 2xl:max-w-[1400px] mx-auto px-2' : 'px-4')}>
        {isTaskMode ? (
          sortedSelectedTasks.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              {i18n.t("auto.noTasksForThisDate_51652", "No tasks for this date yet.")}
            </div>
          ) : (
            <div className={TASK_FLAT_STYLE.list}>{sortedSelectedTasks.map((task, index) => (
              <div key={task.id} data-row-first={index === 0 || undefined} data-row-last={index === sortedSelectedTasks.length - 1 || undefined}>
                {renderTodayStyleTask(task)}
              </div>
            ))}</div>

          )
        ) : selectedNotes.length === 0 ? (
          <div className="py-12 text-center text-sm text-muted-foreground">{i18n.t("auto.noForThisDateYet_cc5b8", "No {{v0}} for this date yet.", { v0: i18n.language.startsWith('de') ? displayText(itemLabel) : displayText(itemLabel).toLowerCase() })}</div>
        ) : (
          <NotesMasonryGrid
            notes={selectedNotes}
            renderCard={(note) => (
              <NoteCard note={note} layout="masonry" onEdit={(n) => onEditNote?.(n)} onDelete={(id) => onDeleteNote?.(id)} />
            )}
          />
        )}
      </div>
      {quantityDialog}
    </div>
  );
};

export default NotesCalendarDayWeekMonth;
