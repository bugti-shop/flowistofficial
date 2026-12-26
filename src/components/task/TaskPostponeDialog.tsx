import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { addDays } from 'date-fns';
import { format } from '@/i18n/dateFormat';
import type { TodoItem } from '@/types/note';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';

export const TaskPostponeDialog = ({ task, onClose, onSave }: { task: TodoItem; onClose: () => void; onSave: (updates: Partial<TodoItem>) => Promise<boolean> }) => {
  useTranslation();
  const [date, setDate] = useState(format(addDays(new Date(), 1), "yyyy-MM-dd'T'HH:mm"));
  const [reason, setReason] = useState('Too much today');
  const [busy, setBusy] = useState(false);
  return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}><DialogContent className="max-w-md z-[120]">
    <DialogTitle>{task.toughLove ? i18n.t("auto.giveUpOnThisTime_26cda", "Give up on this time slot?") : i18n.t("auto.postponeTask_dfdd7", "Postpone task")}</DialogTitle>
    <DialogDescription className="break-words">{task.text}</DialogDescription>
    <label className="space-y-2 text-sm">{i18n.t("auto.newTime_a8efd", "New time")}<Input aria-label={i18n.t("auto.newTaskTime_55133", "New task time")} type="datetime-local" value={date} onChange={e => setDate(e.target.value)} /></label>
    <label className="space-y-2 text-sm">{i18n.t("auto.reason_f219c", "Reason")}<select className="w-full rounded-md border border-input bg-background p-2 text-foreground" aria-label={i18n.t("auto.postponementReason_f0775", "Postponement reason")} value={reason} onChange={e => setReason(e.target.value)}>{['Too much today', 'Unexpected emergency', 'Need a smaller step', 'Chose something else'].map(r => <option key={r}>{r}</option>)}</select></label>
    <div className="flex flex-wrap gap-2"><Button variant="secondary" disabled={busy} onClick={onClose}>{i18n.t("auto.keepOriginalPlan_383b1", "Keep original plan")}</Button><Button disabled={busy || !date} onClick={async () => {
      const next = new Date(date);
      if (!Number.isFinite(next.getTime()) || next.getTime() <= Date.now()) { toast.error(i18n.t("auto.chooseAFutureTime_00bf5", "Choose a future time.")); return; }
      setBusy(true);
      try {
        const saved = await onSave({ ...(task.deadline ? { deadline: next } : { dueDate: next }), postponementReason: reason });
        if (saved) onClose(); else toast.error(i18n.t("auto.couldNotPostponeTask_e8551", "Could not postpone task."));
      } catch { toast.error(i18n.t("auto.couldNotPostponeTask_e8551", "Could not postpone task.")); } finally { setBusy(false); }
    }}>{task.toughLove ? i18n.t("auto.iGiveUpReschedule_94d6b", "I Give Up · Reschedule") : i18n.t("auto.reschedule_34b2d", "Reschedule")}</Button></div>
  </DialogContent></Dialog>;
};