import { useState } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { suggestMicroSteps } from '@/utils/taskExecution';

export function TaskBreakdownDialog({ title, onClose, onSave }: { title: string; onClose: () => void; onSave: (steps: string[]) => boolean }) {
  const [steps, setSteps] = useState(() => suggestMicroSteps(title));
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent className="z-[110] max-w-[calc(100%-32px)] sm:max-w-md">
      <DialogTitle>Break Down</DialogTitle>
      <p className="text-sm text-muted-foreground break-words">{title}</p>
      <form className="space-y-3" onSubmit={event => { event.preventDefault(); if (onSave(steps)) onClose(); }}>
        {steps.map((step, index) => <Input key={index} aria-label={`Step ${index + 1}`} value={step} maxLength={300} onChange={event => setSteps(previous => previous.map((value, i) => i === index ? event.target.value : value))} />)}
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button disabled={!steps.some(step => step.trim())}>Add steps</Button></div>
      </form>
    </DialogContent>
  </Dialog>;
}