import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { EyeOff, MoreHorizontal, Play, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { loadTodoItems, updateTodoItem } from '@/utils/todoItemsStorage';
import { loadHabits } from '@/utils/habitStorage';
import { getSetting, setSetting } from '@/utils/settingsStorage';
import { openSectionBlur, remainingBlurIds, type BlurSection, type BlurSession } from '@/utils/sectionBlur';
import type { TodoItem } from '@/types/note';
import type { Habit } from '@/types/habit';
import { FocusMode } from './FocusMode';
import { TaskGoalQuantityDialog } from './task/TaskGoalQuantityDialog';
import { validateTaskGoal } from '@/utils/taskGoal';
import { toast } from 'sonner';

export const HabitBlurMenu = () => <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="Habit options"><MoreHorizontal /></Button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem className="font-bold" onSelect={() => openSectionBlur('habits')}><EyeOff className="mr-2 h-4 w-4" />BLUR APP</DropdownMenuItem></DropdownMenuContent></DropdownMenu>;

export const SectionBlur = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [tasks, setTasks] = useState<TodoItem[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [sessions, setSessions] = useState<Record<BlurSection, BlurSession | null>>({ tasks: null, habits: null });
  const [picker, setPicker] = useState<BlurSection | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [focus, setFocus] = useState<TodoItem | null>(null);
  const [quantity, setQuantity] = useState<TodoItem | null>(null);
  useEffect(() => {
    let alive = true, generation = 0;
    const load = async () => {
      const current = ++generation;
      const [t, h, a, b] = await Promise.all([loadTodoItems(), loadHabits(), getSetting<BlurSession | null>('blur:tasks', null), getSetting<BlurSession | null>('blur:habits', null)]);
      if (alive && current === generation) {
        setTasks(t); setHabits(h);
        setSessions({ tasks: a, habits: b });
      }
    };
    const open = (event: Event) => { const section = (event as CustomEvent<BlurSection>).detail; if (section !== 'tasks' && section !== 'habits') return; setPicker(section); setSelected([]); void load(); };
    void load();
    const events = ['tasksUpdated', 'habitsUpdated', 'settingsUpdated', 'sectionBlurChanged'];
    events.forEach(e => window.addEventListener(e, load)); window.addEventListener('openSectionBlur', open);
    return () => { alive = false; events.forEach(e => window.removeEventListener(e, load)); window.removeEventListener('openSectionBlur', open); };
  }, []);
  const section: BlurSection | null = pathname.startsWith('/todo/habits') ? 'habits' : pathname.startsWith('/todo/') && !pathname.startsWith('/todo/settings') ? 'tasks' : null;
  const remaining = section ? remainingBlurIds(sessions[section], section, tasks, habits) : [];
  const selectedHabitDetail = section === 'habits' && remaining.some(id => pathname === `/todo/habits/${id}`);
  const locked = !!section && remaining.length > 0 && !selectedHabitDetail;
  useEffect(() => {
    const content = document.getElementById('section-route-content');
    if (!content) return;
    content.classList.toggle('section-content-blurred', locked);
    content.inert = locked;
    return () => { content.classList.remove('section-content-blurred'); content.inert = false; };
  }, [locked, pathname]);
  const save = async (target: BlurSection, value: BlurSession | null) => {
    await setSetting(`blur:${target}`, value); setSessions(s => ({ ...s, [target]: value })); window.dispatchEvent(new Event('sectionBlurChanged'));
  };
  const complete = async (task: TodoItem) => {
    if (validateTaskGoal(task.goal)) { setQuantity(task); return; }
    if (!await updateTodoItem(task.id, { completed: true })) toast.error('Could not complete task.');
  };
  const options = picker === 'tasks' ? tasks.filter(t => !t.completed).map(t => ({ id: t.id, title: t.text })) : habits.filter(h => !h.isArchived).map(h => ({ id: h.id, title: h.name }));
  return <>
    <Dialog open={!!picker} onOpenChange={open => { if (!open) setPicker(null); }}><DialogContent className="max-w-md z-[110]"><DialogTitle>BLUR APP · {picker === 'tasks' ? 'Tasks' : 'Habits'}</DialogTitle><div className="max-h-[50dvh] overflow-y-auto space-y-2">{options.map(o => <label key={o.id} className="flex items-center gap-3 py-3"><Checkbox checked={selected.includes(o.id)} onCheckedChange={on => setSelected(s => on ? [...s, o.id] : s.filter(id => id !== o.id))} /><span className="break-words min-w-0">{o.title}</span></label>)}{!options.length && <p className="text-muted-foreground">No available items.</p>}</div><Button disabled={!selected.length} onClick={async () => { if (!picker) return; await save(picker, { ids: selected, date: format(new Date(), 'yyyy-MM-dd') }); setPicker(null); }}>Start Blur</Button></DialogContent></Dialog>
    {locked && <div className="section-blur-overlay"><div className="w-full max-w-md space-y-4"><h2 className="text-xl font-bold">BLUR APP · {section === 'tasks' ? 'Tasks' : 'Habits'}</h2><div className="divide-y divide-border max-h-[55dvh] overflow-y-auto">{remaining.map(id => {
      const task = tasks.find(t => t.id === id); const habit = habits.find(h => h.id === id);
      return <div key={id} className="flex items-center gap-3 py-4">{section === 'tasks' && task ? <><Button size="icon" variant="outline" aria-label={`Complete ${task.text}`} onClick={() => void complete(task)}><Check className="h-4 w-4" /></Button><span className="flex-1 min-w-0 break-words">{task.text}</span><Button size="icon" variant="ghost" aria-label={`Focus ${task.text}`} onClick={() => setFocus(task)}><Play className="h-4 w-4" /></Button></> : habit && <Button variant="outline" className="w-full h-auto whitespace-normal py-3" onClick={() => navigate(`/todo/habits/${habit.id}`)}>{habit.emoji} {habit.name}</Button>}</div>;
    })}</div><div className="flex gap-2 flex-wrap"><Button variant="secondary" onClick={() => { if (section) openSectionBlur(section); }}>Change selection</Button><Button variant="ghost" onClick={() => { if (section) void save(section, null); }}>End Blur</Button><Button variant="ghost" onClick={() => navigate('/notesdashboard')}>Notes</Button><Button variant="ghost" onClick={() => navigate(section === 'tasks' ? '/todo/habits' : '/todo/today')}>{section === 'tasks' ? 'Habits' : 'Tasks'}</Button></div></div></div>}
    {focus && <FocusMode open taskId={focus.id} taskTitle={focus.text} autoStart taskCompleted={tasks.find(t => t.id === focus.id)?.completed} onClose={() => setFocus(null)} onComplete={() => void complete(tasks.find(t => t.id === focus.id) ?? focus)} />}
    {quantity?.goal && <TaskGoalQuantityDialog goal={quantity.goal} open onOpenChange={open => { if (!open) setQuantity(null); }} onConfirm={goal => { void updateTodoItem(quantity.id, { goal, completed: goal.current >= goal.target }); setQuantity(null); }} />}
  </>;
};