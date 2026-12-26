import i18n from '@/i18n';
import { useMemo } from 'react';
import { TodoItem } from '@/types/note';
import { DragDropContext, DropResult } from '@hello-pangea/dnd';
import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { applyTaskOrder, updateSectionOrder } from '@/utils/taskOrderStorage';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { TimelineTaskRows } from './TimelineTaskRows';
import {
  getUserTimeZone,
  startOfZonedDay,
  zonedDayKey,
  zonedDayLabel,
} from '@/utils/zonedDates';

interface TimelineViewProps {
  uncompletedItems: TodoItem[];
  completedItems: TodoItem[];
  showCompleted: boolean;
  collapsedViewSections: Set<string>;
  toggleViewSectionCollapse: (id: string) => void;
  renderTaskItem: (item: TodoItem) => React.ReactNode;
  renderSubtasksInline: (item: TodoItem) => React.ReactNode;
  renderCompletedSection: () => React.ReactNode;
  onDragEnd: (taskId: string, destGroup: string, destIndex: number, sourceGroup: string) => void;
  setOrderVersion: React.Dispatch<React.SetStateAction<number>>;
  /** Open TaskInputSheet prefilled with the given day. */
  onAddForDate?: (date: Date) => void;
}

/**
 * "Next 7 Days" style timeline.
 * Row 1 = Today, Row 2 = Tomorrow, Rows 3-7 = the next weekdays by name.
 * Each row shows a task count when non-empty and a + button that opens the
 * Task Input Sheet prefilled with that day's due date.
 */
export const TimelineView = ({
  uncompletedItems,
  collapsedViewSections,
  toggleViewSectionCollapse,
  renderTaskItem,
  renderSubtasksInline,
  renderCompletedSection,
  onDragEnd,
  setOrderVersion,
  onAddForDate,
}: TimelineViewProps) => {
  const { t } = useTranslation();
  const tz = getUserTimeZone();

  const dayGroups = useMemo(() => {
    const now = new Date();
    // Reuse the formatter across the whole list instead of constructing one for every task.
    const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' });
    const dayKey = (date: Date) => {
      const parts = formatter.formatToParts(date);
      const year = parts.find(part => part.type === 'year')?.value ?? '1970';
      const month = parts.find(part => part.type === 'month')?.value ?? '01';
      const day = parts.find(part => part.type === 'day')?.value ?? '01';
      return `${year}-${month}-${day}`;
    };
    const days = Array.from({ length: 7 }, (_, i) => {
      const date = startOfZonedDay(i, now, tz);
      return { id: `timeline-day-${zonedDayKey(date, tz)}`, label: zonedDayLabel(date, i, t as (k: string, f?: string) => string, tz), date, tasks: [] as TodoItem[], color: i === 0 ? 'hsl(var(--primary))' : i === 1 ? '#f59e0b' : '#10b981' };
    });
    const byDay = new Map(days.map(day => [dayKey(day.date), day]));
    for (const item of uncompletedItems) {
      if (!item.dueDate) continue;
      const due = new Date(item.dueDate);
      if (Number.isNaN(due.getTime())) continue;
      const group = byDay.get(dayKey(due));
      if (group) group.tasks.push(item);
    }
    return days;
  }, [uncompletedItems, tz, t]);

  const handleDragEnd = (result: DropResult) => {
    if (!result.destination) return;
    const { source, destination, draggableId } = result;
    if (source.droppableId === destination.droppableId && source.index === destination.index) return;
    onDragEnd(draggableId, destination.droppableId, destination.index, source.droppableId);
    const destGroupTasks = dayGroups.find(g => g.id === destination.droppableId)?.tasks || [];
    const ordered = applyTaskOrder(destGroupTasks, destination.droppableId);
    const ids = ordered.map(t => t.id);
    const idx = ids.indexOf(draggableId);
    if (idx !== -1) ids.splice(idx, 1);
    ids.splice(destination.index, 0, draggableId);
    updateSectionOrder(destination.droppableId, ids);
    setOrderVersion(v => v + 1);
    Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
  };

  return (
    <DragDropContext onDragEnd={handleDragEnd}>
      <div className="divide-y divide-border/40">
        {dayGroups.map((group) => {
          const isCollapsed = collapsedViewSections.has(group.id);
          const orderedTasks = applyTaskOrder(group.tasks, group.id);
          const hasTasks = group.tasks.length > 0;
          return (
             <div key={group.id} className="group">
              <div className="flex items-center gap-2 px-2">
                <button
                  onClick={() => toggleViewSectionCollapse(group.id)}
                  className="flex-1 flex items-center py-4 text-left"
                >
                  <span className="text-lg font-bold tracking-tight">{group.label}</span>
                </button>
                {hasTasks && isCollapsed ? (
                  <button
                    onClick={() => toggleViewSectionCollapse(group.id)}
                    className="h-6 min-w-6 px-1.5 rounded-full border border-primary/60 text-primary text-xs font-normal flex items-center justify-center"
                    aria-label={i18n.t("auto.tasks_1a7ed", "{{v0}} tasks", { v0: group.tasks.length })}
                  >
                    {group.tasks.length}
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
                      onAddForDate?.(group.date);
                    }}
                    className="h-8 w-8 flex items-center justify-center text-muted-foreground hover:text-foreground active:scale-95 transition-transform"
                    aria-label={i18n.t("auto.addTaskOn_4e425", "Add task on {{v0}}", { v0: group.label })}
                  >
                    <Plus className="h-5 w-5" />
                  </button>
                )}
              </div>
               {!isCollapsed && hasTasks && (
                 <TimelineTaskRows id={group.id} color={group.color} tasks={orderedTasks}
                   renderTaskItem={renderTaskItem} renderSubtasksInline={renderSubtasksInline} />
               )}
            </div>
          );
        })}
        {renderCompletedSection()}
      </div>
    </DragDropContext>
  );
};
