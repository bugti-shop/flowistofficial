import { useState } from 'react';
import { format } from 'date-fns';
import { CalendarDays, ChevronRight } from 'lucide-react';
import type { TodoItem } from '@/types/note';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { getTaskCreationDate, parseCustomTaskCreation } from '@/utils/taskCreationDate';

export const TaskCreationDateEditor = ({ task, onUpdate }: { task: TodoItem; onUpdate: (task: TodoItem) => void }) => {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const date = getTaskCreationDate(task);
  const picked = parseCustomTaskCreation(value);
  return <>
    <Button variant="ghost" onPointerDown={event => event.stopPropagation()} onClick={event => {
      event.stopPropagation();
      setValue(date ? format(date, "yyyy-MM-dd'T'HH:mm") : '');
      setOpen(true);
    }} className="w-full h-auto justify-start gap-3 rounded-none px-4 py-3.5 text-left whitespace-normal hover:bg-muted/40">
      <CalendarDays className="h-3.5 w-3.5 shrink-0" />
      <span className="flex-1 min-w-0 text-[13.5px] font-normal leading-snug">Custom Task Creation</span>
      <span className="text-[12.5px] font-normal text-muted-foreground shrink-0">{date ? format(date, 'MMM d, yyyy') : 'None'}</span>
      <ChevronRight className="h-3 w-3 shrink-0 text-muted-foreground" />
    </Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="z-[90] w-[calc(100%-2rem)] max-w-sm" aria-describedby={undefined} onPointerDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()}>
        <DialogHeader><DialogTitle>Custom Task Creation</DialogTitle></DialogHeader>
        <label htmlFor="task-creation-date" className="text-sm text-muted-foreground">Creation date and time</label>
        <Input id="task-creation-date" type="datetime-local" value={value} onChange={event => setValue(event.target.value)} className="min-w-0 w-full" />
        <DialogFooter className="gap-2">
          {task.customCreatedAt && <Button variant="outline" onClick={() => { onUpdate({ ...task, customCreatedAt: undefined }); setOpen(false); }}>Reset</Button>}
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button disabled={!picked} onClick={() => { if (!picked) return; onUpdate({ ...task, customCreatedAt: picked }); setOpen(false); }}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
};