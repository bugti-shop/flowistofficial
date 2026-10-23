import type { TodoItem } from '@/types/note';

export function normalizeTaskGoal(current: number, target: number): TodoItem['goal'] {
  if (!Number.isFinite(current) || !Number.isFinite(target) || current < 0 || target <= 0) return undefined;
  return { current, target };
}

export function taskGoalProgress(goal: NonNullable<TodoItem['goal']>): number {
  return Math.min(1, Math.max(0, goal.current / goal.target));
}