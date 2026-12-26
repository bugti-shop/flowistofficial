import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import type { TodoItem } from '@/types/note';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Target, ChevronRight } from 'lucide-react';
import { validateTaskGoal } from '@/utils/taskGoal';

export function TaskGoalEditor({ task, onUpdate }: { task: TodoItem; onUpdate: (task: TodoItem) => void }) {
  useTranslation();
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('0');
  const [target, setTarget] = useState('');
  const valid = target.trim() !== '' && current.trim() !== '' ? validateTaskGoal({ ...task.goal, current: Number(current), target: Number(target) }) : undefined;
  return <>
    <Button variant="ghost" className="w-full h-auto justify-start rounded-none gap-3 px-4 py-3.5 font-normal" onClick={() => {
      setCurrent(String(task.goal?.current ?? 0)); setTarget(task.goal ? String(task.goal.target) : ''); setOpen(true);
    }}>
      <Target className="h-3.5 w-3.5" />
      <span className="flex-1 text-left text-[13.5px]">{i18n.t("auto.goal_9fe00", "Goal")}</span>
      <span className="text-[12.5px] text-muted-foreground">{task.goal ? `${task.goal.current}/${task.goal.target} ${task.goal.unit ?? ''}` : i18n.t("auto.noGoal_80766", "No goal")}</span>
      <ChevronRight className="h-3 w-3 text-muted-foreground" />
    </Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-[calc(100%-32px)] sm:max-w-sm z-[100]">
        <DialogTitle>{i18n.t("auto.taskGoal_59116", "Task goal")}</DialogTitle>
        <DialogDescription className="truncate">{task.text}</DialogDescription>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2"><Label htmlFor="task-goal-current">{i18n.t("auto.completedAmount_53d85", "Completed amount")}</Label><Input id="task-goal-current" type="number" inputMode="decimal" min="0" step="any" value={current} onChange={e => setCurrent(e.target.value)} /></div>
          <div className="space-y-2"><Label htmlFor="task-goal-target">{i18n.t("auto.targetAmount_047d6", "Target amount")}</Label><Input id="task-goal-target" type="number" inputMode="decimal" min="0" step="any" value={target} onChange={e => setTarget(e.target.value)} /></div>
        </div>
        <div className="flex justify-between gap-3">
          <Button variant="ghost" disabled={!task.goal} onClick={() => { onUpdate({ ...task, goal: undefined }); setOpen(false); }}>{i18n.t("auto.removeGoal_7e278", "Remove goal")}</Button>
          <Button disabled={!valid} onClick={() => { if (!valid) return; onUpdate({ ...task, goal: valid }); setOpen(false); }}>{i18n.t("auto.saveGoal_10dc2", "Save goal")}</Button>
        </div>
      </DialogContent>
    </Dialog>
  </>;
}