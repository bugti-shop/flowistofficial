import { format } from '@/i18n/dateFormat';
import { displayText, exampleHint } from '@/i18n/displayText';
import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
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

const REPEATS: { value: RepeatType; label: string }[] = [
  { value: 'none', get label() { return i18n.t("auto.none_6eef6", "None"); } }, { value: 'daily', get label() { return i18n.t("auto.daily_72829", "Daily"); } },
  { value: 'weekdays', get label() { return i18n.t("auto.weekdays_4ffc6", "Weekdays"); } }, { value: 'weekly', get label() { return i18n.t("auto.weekly_158f3", "Weekly"); } }, { value: 'custom', get label() { return i18n.t("auto.custom_081ae", "Custom"); } },
];
const DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
export const QUADRANT_OPTIONS = [
  { value: 'q1', get label() { return i18n.t("auto.doFirst_a8f01", "Do First"); } }, { value: 'q2', get label() { return i18n.t("auto.schedule_0a8ad", "Schedule"); } },
  { value: 'q3', get label() { return i18n.t("auto.delegate_12ab2", "Delegate"); } }, { value: 'q4', get label() { return i18n.t("auto.donTDo_72be3", "Don't Do"); } },
] as const;

/** Quadrant a task appears in: explicit choice, otherwise derived from priority. */
export const effectiveQuadrant = (t: TodoItem) =>
  t.quadrant ?? (t.priority === 'high' ? 'q1' : t.priority === 'medium' ? 'q2' : t.priority === 'low' ? 'q3' : 'q4');

const rowCls = 'w-full flex items-center gap-3 px-4 py-3.5 hover:bg-muted/40 transition-colors text-left';
const Label = ({ children }: { children: React.ReactNode }) => <span className="flex-1 text-[13.5px] font-normal leading-none text-foreground">{children}</span>;
const Value = ({ children }: { children: React.ReactNode }) => <span className="text-[12.5px] leading-none text-muted-foreground">{children}</span>;

export const TaskPlanningRows = ({ task, onUpdate }: { task: TodoItem; onUpdate: (t: TodoItem) => void }) => {
  useTranslation();
  const [now, setNow] = useState(Date.now());
  const [postpone, setPostpone] = useState(false);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(timer); }, []);
  const save = (next: TodoItem) => { onUpdate({ ...next, modifiedAt: new Date() }); toast.success(i18n.t("auto.saved_c0ae8", "Saved"), { duration: 900 }); };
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
            <button type="button" className={rowCls}><Repeat className="h-3.5 w-3.5" /><Label>{i18n.t("auto.repeat_659eb", "Repeat")}</Label><Value>{displayText(repeatLabel)}</Value><ChevronRight className="h-3 w-3 text-muted-foreground/70" /></button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44 z-[60]">
            {REPEATS.map((r) => <DropdownMenuItem key={r.value} onClick={() => setRepeat(r.value)}>{r.label}</DropdownMenuItem>)}
          </DropdownMenuContent>
        </DropdownMenu>
        {repeat === 'custom' && (
          <div className="flex justify-between px-4 pb-3" role="group" aria-label={i18n.t("auto.repeatDays_9fcf4", "Repeat days")}>
            {DAYS.map((d, i) => {
              const on = task.repeatDays?.includes(i);
              return <button key={i} type="button" aria-pressed={!!on} onClick={() => toggleDay(i)}
                className={cn('h-8 w-8 rounded-full text-[12px] font-medium border', on ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground')}>{format(new Date(2026, 0, 4 + i), 'EEEEE')}</button>;
            })}
          </div>
        )}
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" className={rowCls}><LayoutGrid className="h-3.5 w-3.5" /><Label>{i18n.t("auto.matrixQuadrant_8d51d", "Matrix Quadrant")}</Label><Value>{QUADRANT_OPTIONS.find((q) => q.value === quad)?.label}</Value><ChevronRight className="h-3 w-3 text-muted-foreground/70" /></button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44 z-[60]">
          {QUADRANT_OPTIONS.map((q) => <DropdownMenuItem key={q.value} onClick={() => save({ ...task, quadrant: q.value })}>{q.label}</DropdownMenuItem>)}
        </DropdownMenuContent>
      </DropdownMenu>
      <label className={cn(rowCls, 'cursor-pointer')}>
        <BellRing className="h-3.5 w-3.5" /><Label>{i18n.t("auto.pinToNotification_96cb7", "Pin to Notification")}</Label>
        <Switch checked={!!task.pinnedNotification} onCheckedChange={async v => {
          if (v && Capacitor.isNativePlatform() && (await LocalNotifications.requestPermissions()).display !== 'granted') { toast.error(i18n.t("auto.allowNotificationsInYourPhone_3b769", "Allow notifications in your phone settings.")); return; }
          save({ ...task, pinnedNotification: v });
          if (v && Capacitor.getPlatform() === 'android') void requestTaskHomeWidget(task.id);
        }} aria-label={i18n.t("auto.pinToNotification_96cb7", "Pin to Notification")} />
      </label>
      {task.pinnedNotification && <Button variant="ghost" className="w-full justify-start" onClick={() => void requestTaskHomeWidget(task.id)}>{i18n.t("auto.pinToHomeScreen_2ad6b", "Pin to Home Screen")}</Button>}
      <label className={cn(rowCls, 'cursor-pointer')}><BellRing className="h-3.5 w-3.5" /><Label>{i18n.t("auto.earlyDeadlineAlert2Hours_e351f", "Early Deadline Alert · 2 hours")}</Label><Switch disabled={!task.deadline} checked={!!task.earlyDeadlineAlert} onCheckedChange={async v => {
        if (v && Capacitor.isNativePlatform() && (await LocalNotifications.requestPermissions()).display !== 'granted') { toast.error(i18n.t("auto.allowNotificationsInYourPhone_3b769", "Allow notifications in your phone settings.")); return; }
        save({ ...task, earlyDeadlineAlert: v });
      }} aria-label={i18n.t("auto.earlyDeadlineAlert_f49f6", "Early Deadline Alert")} /></label>
      <label className={cn(rowCls, 'cursor-pointer')}><BellRing className="h-3.5 w-3.5" /><Label>{i18n.t("auto.toughLove_63ff0", "Tough Love")}</Label><Switch checked={!!task.toughLove} aria-label={i18n.t("auto.toughLove_63ff0", "Tough Love")} onCheckedChange={async v => {
        if (v && Capacitor.isNativePlatform() && (await LocalNotifications.requestPermissions()).display !== 'granted') { toast.error(i18n.t("auto.allowNotificationsInYourPhone_3b769", "Allow notifications in your phone settings.")); return; }
        save({ ...task, toughLove: v });
      }} /></label>
      <label className={cn(rowCls, 'cursor-pointer')}><BellRing className="h-3.5 w-3.5" /><Label>{i18n.t("auto.timePressureBar_afbc5", "Time Pressure Bar")}</Label><Switch aria-label={i18n.t("auto.timePressureBar_afbc5", "Time Pressure Bar")} checked={!!task.pressureBar} disabled={!taskPressureWindow(task, now)} onCheckedChange={v => save({ ...task, pressureBar: v })} /></label>
      {task.pressureBar && <TaskPressureBar task={task} now={now} />}
      {Capacitor.getPlatform() === 'android' && <label className={cn(rowCls, 'cursor-pointer')}><BellRing className="h-3.5 w-3.5" /><Label>{i18n.t("auto.floatingTaskBubble_09213", "Floating Task Bubble")}</Label><Switch aria-label={i18n.t("auto.floatingTaskBubble_09213", "Floating Task Bubble")} checked={!!task.floatingBubble} disabled={task.completed} onCheckedChange={async v => {
        if (v) {
          try {
            if ((await LocalNotifications.requestPermissions()).display !== 'granted') { toast.error(i18n.t("auto.allowNotificationsInYourPhone_3b769", "Allow notifications in your phone settings.")); return; }
            const result = await nativeTaskPins.requestBubblePermission();
            if (!result.granted) { toast.message(i18n.t("auto.allowDisplayOverOtherApps_ee605", "Allow “Display over other apps”, then turn the bubble on again.")); return; }
            await nativeTaskPins.resumeTaskBubbles();
          } catch { toast.error(i18n.t("auto.yourPhoneCouldNotEnable_c0dcd", "Your phone could not enable floating bubbles.")); return; }
        }
        save({ ...task, floatingBubble: v });
      }} /></label>}
      <div className="flex flex-wrap gap-1 px-2 py-2"><Button variant="ghost" onClick={() => setPostpone(true)}>{i18n.t("auto.postpone_60a48", "Postpone")}</Button>{task.toughLove && <Button variant="ghost" onClick={() => window.dispatchEvent(new Event('openMorningDebt'))}>{i18n.t("auto.morningDebt_88a08", "Morning Debt")}</Button>}</div>
      {postpone && <TaskPostponeDialog task={task} onClose={() => setPostpone(false)} onSave={async updates => {
        const saved = await updateTodoItem(task.id, updates);
        if (saved) { const fresh = (await loadTodoItems()).find(t => t.id === task.id); if (fresh) onUpdate(fresh); }
        return saved;
      }} />}
    </div>
  );
};
