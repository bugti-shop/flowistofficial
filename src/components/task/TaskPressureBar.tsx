import type { TodoItem } from '@/types/note';
import { taskPressureWindow, pressureState } from '@/utils/taskPressure';
import { cn } from '@/lib/utils';

export const TaskPressureBar = ({ task, now }: { task: TodoItem; now: number }) => {
  const window = taskPressureWindow(task, now);
  if (!window) return null;
  const state = pressureState(window, now);
  return <div className="space-y-2 px-4 py-3">
    <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground"><span>{state.label}</span><span>{state.remaining}% left</span></div>
    <progress aria-label="Time remaining" max={100} value={state.remaining} className={cn('task-pressure-bar w-full h-2', `task-pressure-${state.tone}`)} />
  </div>;
};