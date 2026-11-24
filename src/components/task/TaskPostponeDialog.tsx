import { useState } from 'react';
import { format, addDays } from 'date-fns';
import type { TodoItem } from '@/types/note';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';

export const TaskPostponeDialog = ({ task, onClose, onSave }: { task: TodoItem; onClose: () => void; onSave: (updates: Partial<TodoItem>) => Promise<boolean> }) => {
  const [date, setDate] = useState(format(addDays(new Date(), 1), "yyyy-MM-dd'T'HH:mm"));
  const [reason, setReason] = useState('Too much today');
  const [busy, setBusy] = useState(false);
  return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}><DialogContent className="max-w-md z-[120]">
    <DialogTitle>{task.toughLove ? 'Give up on this time slot?' : 'Postpone task'}</DialogTitle>
    <DialogDescription className="break-words">{task.text}</DialogDescription>
    <label className="space-y-2 text-sm">New time<Input aria-label="New task time" type="datetime-local" value={date} onChange={e => setDate(e.target.value)} /></label>
    <label className="space-y-2 text-sm">Reason<select className="w-full rounded-md border border-input bg-background p-2 text-foreground" aria-label="Postponement reason" value={reason} onChange={e => setReason(e.target.value)}>{['Too much today', 'Unexpected emergency', 'Need a smaller step', 'Chose something else'].map(r => <option key={r}>{r}</option>)}</select></label>
    <div className="flex flex-wrap gap-2"><Button variant="secondary" disabled={busy} onClick={onClose}>Keep original plan</Button><Button disabled={busy || !date} onClick={async () => {
      const next = new Date(date);
      if (!Number.isFinite(next.getTime()) || next.getTime() <= Date.now()) { toast.error('Choose a future time.'); return; }
      setBusy(true);
      try {
        const saved = await onSave({ ...(task.deadline ? { deadline: next } : { dueDate: next }), postponementReason: reason });
        if (saved) onClose(); else toast.error('Could not postpone task.');
      } catch { toast.error('Could not postpone task.'); } finally { setBusy(false); }
    }}>{task.toughLove ? 'I Give Up · Reschedule' : 'Reschedule'}</Button></div>
  </DialogContent></Dialog>;
};