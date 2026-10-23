import type { CSSProperties } from 'react';
import { useState } from 'react';
import type { TodoItem } from '@/types/note';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { TASK_CIRCLE } from '@/utils/taskItemStyles';
import { validateTaskGoal, taskGoalProgress, recordTaskGoal } from '@/utils/taskGoal';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

export function TaskGoalRing({ goal, priorityColor, compact = false, onClick, onUpdate }: {
  goal: TodoItem['goal']; priorityColor: string; compact?: boolean; onClick: () => void; onUpdate?: (goal: NonNullable<TodoItem['goal']>) => void;
}) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('1');
  const valid = validateTaskGoal(goal);
  if (!valid) return null;
  const label = `${valid.current}/${valid.target}`;
  return (
    <><Button variant="ghost" size="icon"
      aria-label={`Goal progress ${label}`} title={`Goal progress ${label}`}
      className={cn('task-goal-ring relative mt-0.5 shrink-0 rounded-full p-0', compact ? TASK_CIRCLE.sizeCompact : TASK_CIRCLE.size)}
      style={{ '--task-priority-color': priorityColor } as CSSProperties}
      onTouchStart={e => e.stopPropagation()} onTouchMove={e => e.stopPropagation()} onTouchEnd={e => e.stopPropagation()}
      onClick={e => { e.stopPropagation();
        if (!valid.checking || !onUpdate) { onClick(); return; }
        if (valid.checking === 'manual') { setOpen(true); return; }
        const next = recordTaskGoal(valid); if (next) onUpdate(next);
      }}>
      <svg viewBox="0 0 24 24" aria-hidden="true" className="task-goal-dial">
        <circle className="task-goal-track" cx="12" cy="12" r="10.75" fill="none" strokeWidth="2.5" />
        <circle className="task-goal-arc" cx="12" cy="12" r="10.75" fill="none" strokeWidth="2.5" pathLength="100"
          strokeDasharray={`${taskGoalProgress(valid) * 100} 100`} transform="rotate(-90 12 12)" />
        <text x="12" y="12" dy=".35em" textAnchor="middle" fontSize="7" fontWeight="500"
          textLength={label.length > 4 ? 16 : undefined} lengthAdjust="spacingAndGlyphs">{label}</text>
      </svg>
    </Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="task-composer-flat max-w-[calc(100%-32px)] sm:max-w-sm z-[100]" onClick={e => e.stopPropagation()}>
      <DialogTitle>Record {valid.unit ?? 'Count'}</DialogTitle>
      <Input aria-label="Progress amount" type="number" min="0" step="any" value={amount} onChange={e => setAmount(e.target.value)} />
      <Button disabled={!amount.trim() || !Number.isFinite(Number(amount)) || Number(amount) <= 0} onClick={() => { const next = recordTaskGoal(valid, Number(amount)); if (next) { onUpdate?.(next); setOpen(false); } }}>Record</Button>
    </DialogContent></Dialog></>
  );
}