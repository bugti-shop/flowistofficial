import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import type { CSSProperties } from 'react';
import { useState } from 'react';
import type { TodoItem } from '@/types/note';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { TASK_CIRCLE } from '@/utils/taskItemStyles';
import { validateTaskGoal, taskGoalProgress } from '@/utils/taskGoal';
import { TaskGoalQuantityDialog } from './TaskGoalQuantityDialog';
import { compactQuantity } from '@/utils/compactQuantity';

export function TaskGoalRing({ goal, priorityColor, compact = false, onClick, onUpdate }: {
  goal: TodoItem['goal']; priorityColor: string; compact?: boolean; onClick: () => void; onUpdate?: (goal: NonNullable<TodoItem['goal']>) => void;
}) {
  useTranslation();
  const [open, setOpen] = useState(false);
  const valid = validateTaskGoal(goal);
  if (!valid) return null;
  const label = `${valid.current}/${valid.target}`;
  const display = `${compactQuantity(valid.current)}/${compactQuantity(valid.target)}`;
  return (
    <><Button variant="ghost" size="icon"
      aria-label={i18n.t("auto.goalProgress_32127", "Goal progress {{v0}}", { v0: label })} title={i18n.t("auto.goalProgress_32127", "Goal progress {{v0}}", { v0: label })}
      className={cn('task-goal-ring relative mt-0.5 shrink-0 rounded-full p-0', compact ? TASK_CIRCLE.sizeCompact : TASK_CIRCLE.size)}
      style={{ '--task-priority-color': priorityColor } as CSSProperties}
      onTouchStart={e => e.stopPropagation()} onTouchMove={e => e.stopPropagation()} onTouchEnd={e => e.stopPropagation()}
      onClick={e => { e.stopPropagation();
        if (!onUpdate) { onClick(); return; }
        setOpen(true);
      }}>
      {/* Maximum dial size that fits the current task card height (52px):
          centered on the ring button, ~6px clear of the card edges so the
          card itself never grows. Compact rows use a proportionally smaller dial. */}
      <svg viewBox="0 0 24 24" aria-hidden="true" className="task-goal-dial" style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: compact ? 30 : 42, height: compact ? 30 : 42, maxWidth: 'none' }}>
        {/* Text/stroke use viewBox units: multiply the desired on-screen px by 24/dialSize. */}
        <circle className="task-goal-track" cx="12" cy="12" r="10.75" fill="none" strokeWidth={compact ? 2 : 1.7} />
        <circle className="task-goal-arc" cx="12" cy="12" r="10.75" fill="none" strokeWidth={compact ? 2 : 1.7} pathLength="100"
          strokeDasharray={`${taskGoalProgress(valid) * 100} 100`} transform="rotate(-90 12 12)" />
        <text x="12" y="12" dy=".35em" textAnchor="middle" fontSize={compact ? 7.2 : 6.9} fontWeight="600"
          textLength={display.length > 4 ? (compact ? 16 : 15.5) : undefined} lengthAdjust="spacingAndGlyphs">{display}</text>
      </svg>
    </Button>
    <TaskGoalQuantityDialog open={open} onOpenChange={setOpen} goal={valid} onConfirm={next => onUpdate?.(next)} /></>
  );
}