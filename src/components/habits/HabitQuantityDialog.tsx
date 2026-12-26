import type { Habit } from '@/types/habit';
import { TaskGoalQuantityDialog } from '@/components/task/TaskGoalQuantityDialog';
import { habitQuantityGoal } from '@/utils/habitGoal';
import { format } from '@/i18n/dateFormat';

export function HabitQuantityDialog({ habit, date, onClose, onConfirm }: {
  habit: Habit; date: Date; onClose: () => void; onConfirm: (amount: number) => void;
}) {
  const goal = habitQuantityGoal(habit, date);
  if (!goal) return null;
  // The dialog adds to this date, not the entire week's/month's aggregate.
  const record = habit.completions.find(c => c.date === format(date, 'yyyy-MM-dd'));
  const current = record?.amount ?? (record?.completed ? goal.target : 0);
  return <TaskGoalQuantityDialog open goal={{ ...goal, current }} onOpenChange={open => { if (!open) onClose(); }} onConfirm={next => onConfirm(next.current)} />;
}