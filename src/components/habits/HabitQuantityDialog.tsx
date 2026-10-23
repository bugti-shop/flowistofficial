import type { Habit } from '@/types/habit';
import { TaskGoalQuantityDialog } from '@/components/task/TaskGoalQuantityDialog';
import { habitQuantityGoal } from '@/utils/habitGoal';

export function HabitQuantityDialog({ habit, date, onClose, onConfirm }: {
  habit: Habit; date: Date; onClose: () => void; onConfirm: (amount: number) => void;
}) {
  const goal = habitQuantityGoal(habit, date);
  if (!goal) return null;
  return <TaskGoalQuantityDialog open goal={goal} onOpenChange={open => { if (!open) onClose(); }} onConfirm={next => onConfirm(next.current)} />;
}