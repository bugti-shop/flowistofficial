import type { CSSProperties } from 'react';
import type { TodoItem } from '@/types/note';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { TASK_CIRCLE } from '@/utils/taskItemStyles';
import { normalizeTaskGoal, taskGoalProgress } from '@/utils/taskGoal';

export function TaskGoalRing({ goal, priorityColor, compact = false, onClick }: {
  goal: TodoItem['goal']; priorityColor: string; compact?: boolean; onClick: () => void;
}) {
  const valid = goal && normalizeTaskGoal(goal.current, goal.target);
  if (!valid) return null;
  const label = `${valid.current}/${valid.target}`;
  return (
    <Button variant="ghost" size="icon"
      aria-label={`Goal progress ${label}`} title={`Goal progress ${label}`}
      className={cn('task-goal-ring relative mt-0.5 shrink-0 rounded-full p-0', compact ? TASK_CIRCLE.sizeCompact : TASK_CIRCLE.size)}
      style={{ '--task-priority-color': priorityColor } as CSSProperties}
      onTouchStart={e => e.stopPropagation()} onTouchMove={e => e.stopPropagation()} onTouchEnd={e => e.stopPropagation()}
      onClick={e => { e.stopPropagation(); onClick(); }}>
      <svg viewBox="0 0 24 24" aria-hidden="true" className="task-goal-dial">
        <circle className="task-goal-track" cx="12" cy="12" r="10.75" fill="none" strokeWidth="2.5" />
        <circle className="task-goal-arc" cx="12" cy="12" r="10.75" fill="none" strokeWidth="2.5" pathLength="100"
          strokeDasharray={`${taskGoalProgress(valid) * 100} 100`} transform="rotate(-90 12 12)" />
        <text x="12" y="12" dy=".35em" textAnchor="middle" fontSize="7" fontWeight="500"
          textLength={label.length > 4 ? 16 : undefined} lengthAdjust="spacingAndGlyphs">{label}</text>
      </svg>
    </Button>
  );
}