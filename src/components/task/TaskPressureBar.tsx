import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import type { TodoItem } from '@/types/note';
import { taskPressureWindow, pressureState } from '@/utils/taskPressure';
import { cn } from '@/lib/utils';

export const TaskPressureBar = ({ task, now }: { task: TodoItem; now: number }) => {
  useTranslation();
  const window = taskPressureWindow(task, now);
  if (!window) return null;
  const state = pressureState(window, now);
  return <div className="space-y-2 px-4 py-3">
    <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground"><span>{state.label}</span><span>{i18n.t("auto.left_7f7c4", "{{v0}}% left", { v0: state.remaining })}</span></div>
    <progress aria-label={i18n.t("auto.timeRemaining_a6184", "Time remaining")} max={100} value={state.remaining} className={cn('task-pressure-bar w-full h-2', `task-pressure-${state.tone}`)} />
  </div>;
};