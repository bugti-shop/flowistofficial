import { useState } from 'react';
import type { TodoItem } from '@/types/note';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Target } from 'lucide-react';
import { TASK_GOAL_UNITS, validateTaskGoal } from '@/utils/taskGoal';

export function TaskGoalForm({ open, onOpenChange, goal, onSave }: {
  open: boolean; onOpenChange: (open: boolean) => void; goal: TodoItem['goal']; onSave: (goal: TodoItem['goal']) => void;
}) {
  const [target, setTarget] = useState(String(goal?.target ?? 1));
  const [unit, setUnit] = useState(goal?.unit && !TASK_GOAL_UNITS.includes(goal.unit) ? 'Custom Unit' : goal?.unit ?? 'Count');
  const [custom, setCustom] = useState(goal?.unit ?? '');
  const [daily, setDaily] = useState(goal?.period === 'daily');
  const [checking, setChecking] = useState<'auto' | 'manual' | 'complete'>(goal?.checking ?? 'auto');
  const [increment, setIncrement] = useState(String(goal?.increment ?? 1));
  const valid = target.trim() ? validateTaskGoal({ ...goal, current: goal?.current ?? 0, target: Number(target), unit: unit === 'Custom Unit' ? custom : unit,
    period: daily ? 'daily' : undefined, checking, increment: Number(increment) }) : undefined;
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="task-composer-flat max-w-[calc(100%-32px)] sm:max-w-sm z-[100]">
      <DialogTitle className="flex items-center gap-2"><Target className="h-5 w-5 text-primary" />Goal</DialogTitle>
      <DialogDescription>Reach a certain amount</DialogDescription>
      <div className="grid grid-cols-[80px_minmax(0,1fr)] items-center gap-2">
        <Select value={daily ? 'daily' : 'total'} onValueChange={v => setDaily(v === 'daily')}>
          <SelectTrigger aria-label="Goal period"><SelectValue /></SelectTrigger>
          <SelectContent className="z-[110]"><SelectItem value="total">Total</SelectItem><SelectItem value="daily">Daily</SelectItem></SelectContent>
        </Select>
        <Input aria-label="Goal amount" type="number" min="0" step="any" inputMode="decimal" value={target} onChange={e => setTarget(e.target.value)} />
        <Select value={unit} onValueChange={setUnit}>
          <SelectTrigger aria-label="Goal unit" className="col-span-2"><SelectValue /></SelectTrigger>
          <SelectContent className="z-[110]">{[...TASK_GOAL_UNITS, 'Custom Unit'].map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {unit === 'Custom Unit' && <div className="space-y-2"><Label htmlFor="goal-custom-unit">Custom unit</Label><Input id="goal-custom-unit" maxLength={40} value={custom} onChange={e => setCustom(e.target.value)} /></div>}
      <div className="grid grid-cols-2 items-center gap-3">
        <Label htmlFor="goal-checking">When checking</Label>
        <Select value={checking} onValueChange={v => { if (v === 'auto' || v === 'manual' || v === 'complete') setChecking(v); }}>
          <SelectTrigger id="goal-checking" aria-label="When checking"><SelectValue /></SelectTrigger>
          <SelectContent className="z-[110]"><SelectItem value="auto">Auto</SelectItem><SelectItem value="manual">Manual</SelectItem><SelectItem value="complete">Complete</SelectItem></SelectContent>
        </Select>
        <Label htmlFor="goal-record">Record ({unit === 'Custom Unit' ? custom : unit})</Label>
        <Input id="goal-record" aria-label="Record amount" type="number" min="0" step="any" value={increment} onChange={e => setIncrement(e.target.value)} disabled={checking !== 'auto'} />
      </div>
      {!valid && <p role="alert" className="text-sm text-destructive">Enter a positive amount and a unit.</p>}
      <div className="flex justify-between gap-3">
        <Button variant="ghost" onClick={() => { onSave(undefined); onOpenChange(false); }}>Remove goal</Button>
        <Button disabled={!valid} onClick={() => { if (!valid) return; onSave(valid); onOpenChange(false); }}>Save goal</Button>
      </div>
    </DialogContent>
  </Dialog>;
}