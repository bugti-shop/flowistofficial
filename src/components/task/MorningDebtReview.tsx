import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { format } from '@/i18n/dateFormat';
import { Check, Play, CalendarClock } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { loadTodoItems, updateTodoItem } from '@/utils/todoItemsStorage';
import { getSetting, setSetting } from '@/utils/settingsStorage';
import { morningDebtTasks } from '@/utils/taskPressure';
import type { TodoItem } from '@/types/note';
import { FocusMode } from '@/components/FocusMode';
import { TaskGoalQuantityDialog } from './TaskGoalQuantityDialog';
import { TaskPostponeDialog } from './TaskPostponeDialog';
import { validateTaskGoal } from '@/utils/taskGoal';
import { toast } from 'sonner';

export const MorningDebtReview = () => {
  useTranslation();
  const { pathname } = useLocation();
  const [tasks, setTasks] = useState<TodoItem[]>([]);
  const [open, setOpen] = useState(false);
  const [focus, setFocus] = useState<TodoItem | null>(null);
  const [quantity, setQuantity] = useState<TodoItem | null>(null);
  const [postpone, setPostpone] = useState<TodoItem | null>(null);
  useEffect(() => {
    let alive = true, generation = 0;
    const load = async () => {
      const current = ++generation;
      const [items, seen] = await Promise.all([loadTodoItems(), getSetting<string>('toughLove:reviewDay', '')]);
      if (!alive || current !== generation) return;
      setTasks(items);
      const hour = new Date().getHours();
      if (pathname === '/todo/today' && hour >= 6 && hour < 12 && seen !== format(new Date(), 'yyyy-MM-dd') && morningDebtTasks(items).length) setOpen(true);
    };
    const manual = () => { setOpen(true); void load(); };
    const events = ['tasksUpdated', 'tasksRestored', 'settingsUpdated'];
    void load(); events.forEach(e => window.addEventListener(e, load)); window.addEventListener('openMorningDebt', manual);
    return () => { alive = false; events.forEach(e => window.removeEventListener(e, load)); window.removeEventListener('openMorningDebt', manual); };
  }, [pathname]);
  const close = () => { setOpen(false); void setSetting('toughLove:reviewDay', format(new Date(), 'yyyy-MM-dd')); };
  const remaining = morningDebtTasks(tasks);
  const complete = async (task: TodoItem) => {
    if (validateTaskGoal(task.goal)) { setQuantity(task); return; }
    if (!await updateTodoItem(task.id, { completed: true })) toast.error(i18n.t("auto.couldNotCompleteTask_d1435", "Could not complete task."));
  };
  return <>
    <Dialog open={open} onOpenChange={v => { if (!v) close(); }}><DialogContent className="max-w-md z-[115]"><DialogTitle>{i18n.t("auto.morningDebtUnfinished_d0e62", "Morning Debt · {{v0}} unfinished", { v0: remaining.length })}</DialogTitle>
      <div className="max-h-[55dvh] overflow-y-auto divide-y divide-border">{remaining.map(task => <div key={task.id} className="py-4 space-y-3"><p className="break-words text-sm font-medium">{task.text}</p><div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => { close(); setFocus(task); }}><Play className="mr-1 h-3.5 w-3.5" />{i18n.t("auto.startFocus_ad2ee", "Start Focus")}</Button>
        <Button size="sm" variant="outline" onClick={() => void complete(task)}><Check className="mr-1 h-3.5 w-3.5" />{i18n.t("auto.complete_1f5a1", "Complete")}</Button>
        <Button size="sm" variant="ghost" onClick={() => setPostpone(task)}><CalendarClock className="mr-1 h-3.5 w-3.5" />{i18n.t("auto.postpone_60a48", "Postpone")}</Button>
      </div></div>)}{!remaining.length && <p className="py-4 text-sm text-muted-foreground">{i18n.t("auto.noUnfinishedToughLoveTasks_dd14a", "No unfinished Tough Love tasks from previous days.")}</p>}</div><Button variant="secondary" onClick={close}>{i18n.t("auto.doneForNow_fa931", "Done for now")}</Button>
    </DialogContent></Dialog>
    {postpone && <TaskPostponeDialog task={postpone} onClose={() => setPostpone(null)} onSave={updates => updateTodoItem(postpone.id, updates)} />}
    {focus && <FocusMode open autoStart taskId={focus.id} taskTitle={focus.text} taskCompleted={tasks.find(t => t.id === focus.id)?.completed} onClose={() => setFocus(null)} onComplete={() => void complete(tasks.find(t => t.id === focus.id) ?? focus)} />}
    {quantity?.goal && <TaskGoalQuantityDialog open goal={quantity.goal} onOpenChange={v => { if (!v) setQuantity(null); }} onConfirm={goal => { void updateTodoItem(quantity.id, { goal, completed: goal.current >= goal.target }); setQuantity(null); }} />}
  </>;
};