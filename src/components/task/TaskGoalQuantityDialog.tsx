import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import type { TodoItem } from '@/types/note';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { recordTaskGoalQuantity } from '@/utils/taskGoal';

export function TaskGoalQuantityDialog({ open, onOpenChange, goal, onConfirm }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goal: NonNullable<TodoItem['goal']>;
  onConfirm: (goal: NonNullable<TodoItem['goal']>) => void;
}) {
  useTranslation();
  const [amount, setAmount] = useState('');
  const next = amount.trim() ? recordTaskGoalQuantity(goal, Number(amount)) : undefined;
  return <Dialog open={open} onOpenChange={value => { setAmount(''); onOpenChange(value); }}>
    <DialogContent className="task-composer-flat max-w-[calc(100%-32px)] sm:max-w-sm z-[100]" onClick={e => e.stopPropagation()}>
      <DialogTitle>{i18n.t("auto.howMuchDidYouComplete_f94a3", "How much did you complete?")}</DialogTitle>
      <DialogDescription>{goal.current}/{goal.target} {goal.unit ?? i18n.t("auto.count_66e12", "Count")}</DialogDescription>
      <form className="space-y-3" onSubmit={e => {
        e.preventDefault(); e.stopPropagation();
        if (!next) return;
        onConfirm(next); setAmount(''); onOpenChange(false);
      }}>
        <Input autoFocus aria-label={i18n.t("auto.completedQuantity_c03b7", "Completed quantity")} placeholder={goal.unit ?? i18n.t("auto.count_66e12", "Count")} type="number" min="0" step="any" value={amount} onChange={e => setAmount(e.target.value)} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => { setAmount(''); onOpenChange(false); }}>{i18n.t("auto.cancel_77dfd", "Cancel")}</Button>
          <Button type="submit" disabled={!next}>{i18n.t("auto.record_1c541", "Record")}</Button>
        </div>
      </form>
    </DialogContent>
  </Dialog>;
}