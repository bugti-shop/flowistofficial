import i18n from '@/i18n';
import { isAfter, startOfDay, parseISO } from 'date-fns';
import { format } from '@/i18n/dateFormat';
import { Check, Minus, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { Habit } from '@/types/habit';
import { habitFocusMinutes } from '@/utils/habitRoutine';
import { isHabitPausedOn } from '@/utils/habitPause';
import { TASK_CIRCLE, TASK_CHECK_ICON } from '@/utils/taskItemStyles';
import { habitPresentation } from '@/utils/habitPresentation';
import { HabitMissionIcon } from '@/components/HabitMissionIcon';
import { HabitGoalRing } from './HabitGoalRing';
import { habitQuantityGoal } from '@/utils/habitGoal';
import { compactQuantity } from '@/utils/compactQuantity';

interface Props {
  habits: Habit[];
  days: Date[];
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
  onToggle: (habit: Habit, date: Date) => void;
  onOpen: (habit: Habit, focus?: boolean) => void;
  /** Single tap on the goal dial adds one unit instantly (long-press opens the quantity dialog). */
  onQuickAdd?: (habit: Habit, date: Date) => void;
}

export const HabitWeekGrid = ({ habits, days, selectedDate, onToggle, onOpen, onQuickAdd }: Props) => (
  <div className="habit-week-grid" role="table" aria-label={i18n.t("auto.weeklyHabitChecklist_278fa", "Weekly habit checklist")}>
    {habits.map(habit => {
      const focus = habitFocusMinutes(habit);
      const { title, goal } = habitPresentation(habit);
      return (
        <div className={cn('habit-week-row', habitQuantityGoal(habit, selectedDate) && 'habit-week-row--goal')} role="row" key={habit.id}>
          <HabitGoalRing habit={habit} date={selectedDate}
            onClick={() => onQuickAdd ? onQuickAdd(habit, selectedDate) : onToggle(habit, selectedDate)}
            onLongPress={() => onToggle(habit, selectedDate)} />
          <div className={cn('habit-week-title relative', focus && 'pr-7')} role="rowheader">
            <Button variant="ghost" onClick={() => onOpen(habit)} className="habit-title-button">
              <span className="habit-card-name">{title}</span>
              {goal && <span className="habit-card-goal">{goal}</span>}
            </Button>
            {focus && <Button variant="ghost" size="icon" className="absolute right-0 top-0 h-6 w-6 text-muted-foreground" aria-label={i18n.t("auto.startFocusFor_9154d", "Start focus for {{v0}}", { v0: habit.name })} onClick={() => onOpen(habit, true)}><Play className="h-3 w-3" /></Button>}
          </div>
          <Button variant="ghost" onClick={() => onOpen(habit)} aria-label={i18n.t("auto.open_2c241", "Open {{v0}}", { v0: habit.name })} className="habit-emoji-tile">
            {habit.emoji?.startsWith('icon:') ? <HabitMissionIcon className="h-7 w-7" /> : <span aria-hidden="true">{habit.emoji || '✨'}</span>}
          </Button>
          <div className="habit-week-days" role="presentation">
          {days.map(day => {
            const key = format(day, 'yyyy-MM-dd');
            const record = habit.completions.find(c => c.date === key);
            const done = record?.completed || record?.status === 'done';
            const skipped = record?.status === 'skipped' || habit.freezeState?.frozenDates.includes(key);
            const future = isAfter(startOfDay(day), startOfDay(new Date()));
            // Past days stay tickable so users can back-fill missed check-ins,
            // even before the habit's start date. Only future and paused days lock.
            const disabled = future || isHabitPausedOn(habit, day);
            const partial = !done && (record?.amount ?? 0) > 0;
            const label = `${habit.name}, ${format(day, 'EEEE, MMMM d')}: ${done ? 'Done' : partial ? `${record?.amount}/${habit.goalAmount}` : skipped ? 'Skipped' : 'Not done'}`;
            return (
              <div key={key} role="cell" className="habit-day-cell">
                <Button variant="ghost" disabled={disabled} aria-label={label} aria-pressed={!!done}
                  title={label} onClick={() => onToggle(habit, day)} className="habit-day-button">
                  <span className={cn(TASK_CIRCLE.base, 'habit-week-ring-size', 'task-ring habit-day-ring', done && 'habit-day-done')}>
                    {done ? <Check className="h-3 w-3" strokeWidth={TASK_CHECK_ICON.strokeWidth} />
                      : skipped ? <Minus className="h-3 w-3" />
                      : partial ? <span className="text-[9px] font-semibold">{compactQuantity(record?.amount ?? 0)}</span> : null}
                  </span>
                  <span className="habit-day-label">{format(day, 'EEE')}</span>
                </Button>
              </div>
            );
          })}
          </div>
        </div>
      );
    })}
  </div>
);
