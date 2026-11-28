import { Repeat, LayoutGrid, BellRing, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import type { TodoItem, RepeatType } from '@/types/note';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { requestTaskHomeWidget } from '@/utils/accountabilityNative';
import { Button } from '@/components/ui/button';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { useEffect, useState } from 'react';
import { nativeTaskPins } from '@/utils/accountabilityNative';
import { TaskPressureBar } from './TaskPressureBar';
import { TaskPostponeDialog } from './TaskPostponeDialog';
import { loadTodoItems, updateTodoItem } from '@/utils/todoItemsStorage';
import { taskPressureWindow } from '@/utils/taskPressure';
import { useSubscription } from '@/contexts/SubscriptionContext';

const REPEATS: { value: RepeatType; label: string }[] = [
  { value: 'none', label: 'None' }, { value: 'daily', label: 'Daily' },
  { value: 'weekdays', label: 'Weekdays' }, { value: 'weekly', label: 'Weekly' }, { value: 'custom', label: 'Custom' },
];
const DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
export const QUADRANT_OPTIONS = [
  { value: 'q1', label: 'Do First' }, { value: 'q2', label: 'Schedule' },
  { value: 'q3', label: 'Delegate' }, { value: 'q4', label: "Don't Do" },
] as const;

/** Quadrant a task appears in: explicit choice, otherwise derived from priority. */
export const effectiveQuadrant = (t: TodoItem) =>
  t.quadrant ?? (t.priority === 'high' ? 'q1' : t.priority === 'medium' ? 'q2' : t.priority === 'low' ? 'q3' : 'q4');

const rowCls = 'w-full flex items-center gap-3 px-4 py-3.5 hover:bg-muted/40 transition-colors text-left';
const Label = ({ children }: { children: React.ReactNode }) => <span className="flex-1 text-[13.5px] font-normal leading-none text-foreground">{children}</span>;
const Value = ({ children }: { children: React.ReactNode }) => <span className="text-[12.5px] leading-none text-muted-foreground">{children}</span>;

export const TaskPlanningRows = ({ task, onUpdate }: { task: TodoItem; onUpdate: (t: TodoItem) => void }) => {
  const [now, setNow] = useState(Date.now());
  const [postpone, setPostpone] = useState(false);
  const [pressureDeadline, setPressureDeadline] = useState('');
  const { requireFeature, requireProFeature } = useSubscription();
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(timer); }, []);
  const save = (next: TodoItem) => { onUpdate({ ...next, modifiedAt: new Date() }); toast.success('Saved', { duration: 900 }); };
  const repeat = task.repeatType && task.repeatType !== 'none' ? task.repeatType : 'none';
  const repeatLabel = REPEATS.find((r) => r.value === repeat)?.label ?? 'Custom';
  const setRepeat = (value: RepeatType) => {
    const weekday = new Date(task.dueDate ?? Date.now()).getDay();
    save({
      ...task, repeatType: value, advancedRepeat: undefined,
      repeatDays: value === 'weekly' ? [weekday] : value === 'weekdays' ? [1, 2, 3, 4, 5]
        : value === 'custom' ? (task.repeatDays?.length ? task.repeatDays : [weekday]) : undefined,
      dueDate: value !== 'none' && !task.dueDate ? new Date() : task.dueDate,
    });
  };
  const toggleDay = (d: number) => {
    const cur = task.repeatDays ?? [];
    const next = cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d].sort();
    if (!next.length) return;
    save({ ...task, repeatType: 'custom', repeatDays: next });
  };
  const quad = effectiveQuadrant(task);
  return (
    <div className="rounded-2xl bg-card border border-border/60 divide-y divide-border/60 overflow-hidden shadow-sm">
      <div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className={rowCls}><Repeat className="h-3.5 w-3.5" /><Label>Repeat</Label><Value>{repeatLabel}</Value><ChevronRight className="h-3 w-3 text-muted-foreground/70" /></button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44 z-[60]">
            {REPEATS.map((r) => <DropdownMenuItem key={r.value} onClick={() => setRepeat(r.value)}>{r.label}</DropdownMenuItem>)}
          </DropdownMenuContent>
        </DropdownMenu>
        {repeat === 'custom' && (
          <div className="flex justify-between px-4 pb-3" role="group" aria-label="Repeat days">
            {DAYS.map((d, i) => {
              const on = task.repeatDays?.includes(i);
              return <button key={i} type="button" aria-pressed={!!on} onClick={() => toggleDay(i)}
                className={cn('h-8 w-8 rounded-full text-[12px] font-medium border', on ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground')}>{d}</button>;
            })}
          </div>
        )}
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" className={rowCls}><LayoutGrid className="h-3.5 w-3.5" /><Label>Matrix Quadrant</Label><Value>{QUADRANT_OPTIONS.find((q) => q.value === quad)?.label}</Value><ChevronRight className="h-3 w-3 text-muted-foreground/70" /></button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44 z-[60]">
          {QUADRANT_OPTIONS.map((q) => <DropdownMenuItem key={q.value} onClick={() => save({ ...task, quadrant: q.value })}>{q.label}</DropdownMenuItem>)}
        </DropdownMenuContent>
      </DropdownMenu>
      <label className={cn(rowCls, 'cursor-pointer')}>
        <BellRing className="h-3.5 w-3.5" /><Label>Pin to Notification</Label>
        <Switch checked={!!task.pinnedNotification} onCheckedChange={async v => {
          if (v && !requireFeature('pin_feature')) return;
          if (v && Capacitor.isNativePlatform() && (await LocalNotifications.requestPermissions()).display !== 'granted') { toast.error('Allow notifications in your phone settings.'); return; }
          save({ ...task, pinnedNotification: v });
          if (v && Capacitor.getPlatform() === 'android') void requestTaskHomeWidget(task.id);
        }} aria-label="Pin to Notification" />
      </label>
      {task.pinnedNotification && <Button variant="ghost" className="w-full justify-start" onClick={() => void requestTaskHomeWidget(task.id)}>Pin to Home Screen</Button>}
      <label className={cn(rowCls, 'cursor-pointer')}><BellRing className="h-3.5 w-3.5" /><Label>Early Deadline Alert · 2 hours</Label><Switch checked={!!task.earlyDeadlineAlert} onCheckedChange={async v => {
        if (v && !requireFeature('deadline_escalation')) return;
        if (v && !task.deadline) { toast.message('Set a deadline first.'); return; }
        if (v && Capacitor.isNativePlatform() && (await LocalNotifications.requestPermissions()).display !== 'granted') { toast.error('Allow notifications in your phone settings.'); return; }
        save({ ...task, earlyDeadlineAlert: v });
      }} aria-label="Early Deadline Alert" /></label>
      <label className={cn(rowCls, 'cursor-pointer')}><BellRing className="h-3.5 w-3.5" /><Label>Tough Love</Label><Switch checked={!!task.toughLove} aria-label="Tough Love" onCheckedChange={async v => {
        if (v && !requireFeature('deadline_escalation')) return;
        if (v && Capacitor.isNativePlatform() && (await LocalNotifications.requestPermissions()).display !== 'granted') { toast.error('Allow notifications in your phone settings.'); return; }
        save({ ...task, toughLove: v });
      }} /></label>
      <label className={cn(rowCls, 'cursor-pointer')}><BellRing className="h-3.5 w-3.5" /><Label>Time Pressure Bar</Label><Switch aria-label="Time Pressure Bar" checked={!!task.pressureBar} onCheckedChange={v => {
        if (v && !requireFeature('deadline_escalation')) return;
        save({ ...task, pressureBar: v });
      }} /></label>
      {task.pressureBar && !taskPressureWindow(task, now) && !task.completed && <div className="space-y-3 px-4 py-3">
        <label className="block text-sm text-muted-foreground" htmlFor="pressure-deadline">Deadline</label>
        <input id="pressure-deadline" aria-label="Pressure deadline" type="datetime-local" value={pressureDeadline} onChange={e => setPressureDeadline(e.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground" />
        <Button variant="outline" disabled={!pressureDeadline} onClick={() => {
          if (!requireFeature('deadline')) return;
          const deadline = new Date(pressureDeadline);
          if (!Number.isFinite(deadline.getTime())) return;
          save({ ...task, deadline });
        }}>Set deadline</Button>
      </div>}
      {task.pressureBar && <TaskPressureBar task={task} now={now} />}
      {Capacitor.getPlatform() === 'android' && <label className={cn(rowCls, 'cursor-pointer')}><BellRing className="h-3.5 w-3.5" /><Label>Floating Task Bubble</Label><Switch aria-label="Floating Task Bubble" checked={!!task.floatingBubble} disabled={task.completed} onCheckedChange={async v => {
        if (v && !requireProFeature('floating_task_bubble')) return;
        if (v) {
          try {
            if ((await LocalNotifications.requestPermissions()).display !== 'granted') { toast.error('Allow notifications in your phone settings.'); return; }
            const result = await nativeTaskPins.requestBubblePermission();
            if (!result.granted) { toast.message('Allow “Display over other apps”, then turn the bubble on again.'); return; }
            await nativeTaskPins.resumeTaskBubbles();
          } catch { toast.error('Your phone could not enable floating bubbles.'); return; }
        }
        save({ ...task, floatingBubble: v });
      }} /></label>}
      <div className="flex flex-wrap gap-1 px-2 py-2"><Button variant="ghost" onClick={() => setPostpone(true)}>Postpone</Button>{task.toughLove && <Button variant="ghost" onClick={() => window.dispatchEvent(new Event('openMorningDebt'))}>Morning Debt</Button>}</div>
      {postpone && <TaskPostponeDialog task={task} onClose={() => setPostpone(false)} onSave={async updates => {
        const saved = await updateTodoItem(task.id, updates);
        if (saved) { const fresh = (await loadTodoItems()).find(t => t.id === task.id); if (fresh) onUpdate(fresh); }
        return saved;
      }} />}
    </div>
  );
};
