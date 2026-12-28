import { displayText, exampleHint } from '@/i18n/displayText';
import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import { useEffect, useMemo, useRef, useState } from 'react';
import { parseISO } from 'date-fns';
import { format } from '@/i18n/dateFormat';
import { ArrowUp, Bell, CalendarIcon, Check, ChevronRight, Plus, Repeat, Smile, Target, X } from 'lucide-react';
import type { Habit, HabitFrequencyType, HabitReminder } from '@/types/habit';
import type { TodoItem } from '@/types/note';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Calendar } from '@/components/ui/calendar';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { TaskGoalForm } from '@/components/task/TaskGoalForm';
import { parseHabitInput } from '@/utils/habitInputRules';
import { HABIT_EXAMPLES, nextHabitExample } from '@/utils/habitExamples';
import { SHORT_GOAL_EXAMPLES } from '@/utils/shortGoalExamples';
import { detectHabitEmoji, habitQuantityGoal } from '@/utils/habitGoal';
import { useKeyboardHeight } from '@/hooks/useKeyboardHeight';
import { useHardwareBackButton } from '@/hooks/useHardwareBackButton';
import { genId } from '@/utils/genId';
import { DEFAULT_HABIT_COLOR } from '@/utils/habitColors';
import { DEFAULT_HABIT_SECTION_ID } from '@/utils/habitSectionsStorage';
import { cn } from '@/lib/utils';

const EMOJIS = [...new Set(['💧', '🧘', '🚶', '🏃', '📚', '🌙', '💪', '🚴', '🏊', '🍎', '📘', '✍️', '🙏', '🧹', '📞', '🌱', '🎯', '😊', '🦷', '💼', '🎨', '🎵', '🍌', '⭐', ...HABIT_EXAMPLES.map(example => example.emoji), ...SHORT_GOAL_EXAMPLES.map(example => example.emoji)])];
type Field = 'emoji' | 'date' | 'repeat' | 'reminder' | 'goal';
const FIELDS = [{ id: 'emoji', get label() { return i18n.t("auto.emojis_ac171", "Emojis"); }, icon: Smile }, { id: 'date', get label() { return i18n.t("auto.date_eb9a4", "Date"); }, icon: CalendarIcon },
  { id: 'repeat', get label() { return i18n.t("auto.repeat_659eb", "Repeat"); }, icon: Repeat }, { id: 'reminder', get label() { return i18n.t("auto.reminder_b87a1", "Reminder"); }, icon: Bell }, { id: 'goal', get label() { return i18n.t("auto.goal_9fe00", "Goal"); }, icon: Target }] as const;

export function HabitInputSheet({ habit, detail = false, prefill, onClose, onSave, onCheck, checkDisabled, onDelete }: {
  habit?: Habit; detail?: boolean; prefill?: { name?: string; emoji?: string }; onClose: () => void;
  onSave: (habit: Habit) => Promise<boolean>; onCheck?: () => void; checkDisabled?: boolean;
  onDelete?: () => void;
}) {
  useTranslation();
  const [name, setName] = useState(habit?.name ?? prefill?.name ?? '');
  const [chosenEmoji, setChosenEmoji] = useState(habit?.emoji || prefill?.emoji);
  const [date, setDate] = useState(habit?.startDate ?? format(new Date(), 'yyyy-MM-dd'));
  const [frequency, setFrequency] = useState<HabitFrequencyType>(habit?.frequency ?? 'daily');
  const [repeatPicked, setRepeatPicked] = useState(!!habit);
  const [weeklyDays, setWeeklyDays] = useState(habit?.weeklyDays ?? [new Date().getDay()]);
  const [weeklyCount, setWeeklyCount] = useState(habit?.weeklyCount);
  const [intervalDays, setIntervalDays] = useState(habit?.intervalDays ?? 2);
  const [reminders, setReminders] = useState<HabitReminder[]>(habit?.reminders ?? (habit?.reminder?.enabled ? [habit.reminder] : []));
  const [goal, setGoal] = useState<TodoItem['goal']>(habit ? habitQuantityGoal(habit, new Date()) : undefined);
  const [goalPicked, setGoalPicked] = useState(!!habit);
  const [menu, setMenu] = useState(false);
  const [field, setField] = useState<Field>();
  const [saving, setSaving] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const stableId = useRef(habit?.id ?? genId());
  const keyboard = useKeyboardHeight();
  const isAndroidNative = document.body.classList.contains('android-app');
  const [hint] = useState(() => nextHabitExample(Math.min(240, window.innerWidth - 104)));
  const parsed = useMemo(() => parseHabitInput(name), [name]);
  const liveGoal = goalPicked ? goal : parsed.goal;
  const emoji = detectHabitEmoji(name, chosenEmoji);
  const liveRepeat = repeatPicked ? frequency : parsed.frequency;
  const liveWeeklyCount = repeatPicked ? weeklyCount : parsed.weeklyCount ?? weeklyCount;
  const liveWeeklyDays = repeatPicked ? weeklyDays : parsed.weeklyDays ?? weeklyDays;
  // This sheet already owns a route; a synthetic sheet history entry would
  // erase React Router's index and can navigate away during StrictMode cleanup.
  useHardwareBackButton({ priority: 'navigation', onBack: () => { if (field) setField(undefined); else if (menu) setMenu(false); else onClose(); } });
  useEffect(() => { if (!detail) input.current?.focus(); }, [detail]);
  useEffect(() => { if (input.current) { input.current.style.height = 'auto'; input.current.style.height = `${Math.min(84, input.current.scrollHeight)}px`; } }, [name]);

  const save = async () => {
    if (saving || !name.trim()) return;
    if (liveRepeat === 'weekly' && !liveWeeklyCount && !liveWeeklyDays.length) return;
    setSaving(true);
    const now = new Date().toISOString();
    const title = name.replace(/\b(daily|every day|per day|weekly|every week|monthly|every month|yearly|every year|annually)\b/gi, '').replace(/\s+/g, ' ').trim();
    const value: Habit = { ...habit, id: stableId.current, name: title || name.trim(), emoji, color: habit?.color || DEFAULT_HABIT_COLOR,
      kind: habit?.kind ?? (parsed.avoid ? 'avoid' : 'build'),
      frequency: liveRepeat, weeklyCount: liveRepeat === 'weekly' ? liveWeeklyCount : undefined,
      weeklyDays: liveRepeat === 'weekly' && !liveWeeklyCount ? liveWeeklyDays : undefined,
      intervalDays: liveRepeat === 'interval' ? (repeatPicked ? intervalDays : parsed.intervalDays ?? intervalDays) : undefined, startDate: date,
      goalType: liveGoal ? 'amount' : 'all', goalAmount: liveGoal?.target, goalUnit: liveGoal?.unit,
      goalSettings: liveGoal ? { period: liveGoal.period, checking: liveGoal.checking, increment: liveGoal.increment } : undefined,
      reminders, reminder: undefined, sectionId: habit?.sectionId ?? DEFAULT_HABIT_SECTION_ID,
      completions: habit?.completions ?? [], currentStreak: habit?.currentStreak ?? 0, bestStreak: habit?.bestStreak ?? 0,
      isArchived: habit?.isArchived ?? false, createdAt: habit?.createdAt ?? now, updatedAt: now };
    try { if (await onSave(value)) onClose(); } finally { setSaving(false); }
  };
  const values: Record<Field, string> = { emoji, date: format(parseISO(date), 'MMM d, yyyy'),
    repeat: displayText(liveRepeat.charAt(0).toUpperCase() + liveRepeat.slice(1)), reminder: reminders.filter(r => r.enabled).map(r => r.time).join(', ') || displayText('Off'),
    goal: liveGoal ? `${liveGoal.target} ${displayText(liveGoal.unit || 'Count')}` : displayText('Off') };
  const openField = (id: Field) => { setMenu(false); setField(id); };

  return <>
    <div className="fixed inset-0 z-[60] task-sheet-backdrop" onClick={onClose} />
    <section role="dialog" aria-label={detail ? i18n.t("auto.habitDetails_0dcbc", "Habit details") : i18n.t("auto.addHabit_c43db", "Add habit")} className={cn('habit-input-sheet task-composer', menu && 'task-composer--more-open')}
      style={{ bottom: keyboard && !isAndroidNative ? `${keyboard + 10}px` : undefined }}>
      {detail ? <>
        <div className="flex justify-between items-center px-4 pt-3">
          <Button variant="ghost" size="icon" aria-label={i18n.t("auto.closeHabitDetails_2e79f", "Close habit details")} onClick={onClose}><X /></Button>
          {onCheck && <Button variant="ghost" size="icon" aria-label={i18n.t("auto.checkInHabit_def60", "Check in habit")} disabled={checkDisabled} onClick={onCheck} className="text-primary"><Check /></Button>}
        </div>
        <div className="px-5 pb-4">
          <span className="block text-center text-4xl mb-3" aria-hidden="true">{emoji}</span>
          <Textarea aria-label={i18n.t("auto.habitTitle_f9978", "Habit title")} value={name} onChange={e => setName(e.target.value)} className="resize-none border-0 bg-transparent text-center font-semibold text-xl min-h-0 p-0 shadow-none" rows={2} />
          <div className="mt-4 divide-y divide-border">
            {FIELDS.map(({ id, label, icon: Icon }) => <Button key={id} variant="ghost" className="w-full justify-start gap-3 h-11 px-0" onClick={() => openField(id)}>
              <Icon className="h-4 w-4 shrink-0" /><span>{label}</span><span className="ml-auto text-muted-foreground truncate max-w-[48%]">{values[id]}</span><ChevronRight className="h-4 w-4 shrink-0" />
            </Button>)}
          </div>
          <Button className="w-full mt-4" disabled={saving || !name.trim()} onClick={save}>{i18n.t("auto.save_efc00", "Save")}</Button>
          {onDelete && <Button variant="ghost" className="w-full mt-2 text-destructive" disabled={saving} onClick={onDelete}>{i18n.t("auto.deleteHabit_ddd10", "Delete habit")}</Button>}
        </div>
      </> : <div className="task-composer-body">
        <div className="flex items-start task-composer-title gap-2">
          <span className="text-xl" aria-hidden="true">{emoji}</span>
          <textarea ref={input} rows={1} aria-label={i18n.t("auto.habitTitle_f9978", "Habit title")} placeholder={exampleHint(hint.text)} value={name} onChange={e => setName(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void save(); } }} className="task-composer-input flex-1 min-w-0 resize-none border-0 bg-transparent p-0 text-[16.5px] leading-6 outline-none" />
        </div>
        <div className="task-composer-detected" aria-live="polite">
          <span>{values.repeat}</span>{liveGoal && <span>{values.goal}</span>}{reminders.length > 0 && <span>🔔 {values.reminder}</span>}
        </div>
        <div className="task-composer-footer">
          <Button variant="outline" size="icon" className="task-composer-plus" aria-label={i18n.t("auto.moreHabitOptions_a512c", "More habit options")} aria-expanded={menu} onClick={() => setMenu(v => !v)}><Plus /></Button>
          <Button variant="ghost" className="task-composer-send" aria-label={i18n.t("auto.sendHabit_fb773", "Send habit")} disabled={saving || !name.trim()} onMouseDown={e => e.preventDefault()} onClick={save}><ArrowUp /></Button>
        </div>
        <div className="task-composer-more" hidden={!menu}>{FIELDS.map(({ id, label, icon: Icon }) => <Button key={id} variant="ghost" onClick={() => openField(id)}><Icon />{label}</Button>)}</div>
      </div>}
    </section>
    {field === 'goal' && <TaskGoalForm open onOpenChange={open => { if (!open) setField(undefined); }} goal={liveGoal} onSave={value => { setGoal(value); setGoalPicked(true); }} />}
    <Dialog open={!!field && field !== 'goal'} onOpenChange={open => { if (!open) setField(undefined); }}>
      <DialogContent className="task-composer-flat z-[100] max-w-[calc(100%-32px)] sm:max-w-sm max-h-[80vh] overflow-y-auto">
        <DialogTitle>{FIELDS.find(f => f.id === field)?.label}</DialogTitle>
        {field === 'emoji' && <><div className="grid grid-cols-6 gap-2">{EMOJIS.map(e => <Button key={e} variant={e === emoji ? 'secondary' : 'ghost'} size="icon" aria-label={i18n.t("auto.choose_ba53e", "Choose {{v0}}", { v0: e })} className="text-2xl" onClick={() => { setChosenEmoji(e); setField(undefined); }}>{e}</Button>)}</div><Input aria-label={i18n.t("auto.customEmoji_ce75a", "Custom emoji")} value={chosenEmoji || ''} placeholder={i18n.t("auto.emoji_5090a", "Emoji")} onChange={e => setChosenEmoji(e.target.value || undefined)} maxLength={16} /><Button variant="ghost" onClick={() => setChosenEmoji(undefined)}>{i18n.t("auto.automatic_ac904", "Automatic")}</Button></>}
        {field === 'date' && <Calendar mode="single" selected={parseISO(date)} onSelect={d => { if (d) setDate(format(d, 'yyyy-MM-dd')); }} initialFocus className="p-0 pointer-events-auto" />}
        {field === 'repeat' && <div className="space-y-3"><div className="grid grid-cols-2 gap-2">{(['daily', 'weekly', 'monthly', 'yearly'] as const).map(f => <Button key={f} variant={liveRepeat === f ? 'default' : 'outline'} aria-pressed={liveRepeat === f} onClick={() => { setFrequency(f); setRepeatPicked(true); }}>{displayText(f.charAt(0).toUpperCase() + f.slice(1))}</Button>)}</div>
          {liveRepeat === 'weekly' && <><div className="flex gap-2"><Button variant={weeklyCount ? 'secondary' : 'ghost'} onClick={() => setWeeklyCount(1)}>{i18n.t("auto.daysPerWeek_08951", "Days per week")}</Button><Button variant={!weeklyCount ? 'secondary' : 'ghost'} onClick={() => setWeeklyCount(undefined)}>{i18n.t("auto.specificDays_e97d6", "Specific days")}</Button></div><div className="grid grid-cols-7 gap-1">{weeklyCount ? [1,2,3,4,5,6,7].map(n => <Button key={n} variant={n === weeklyCount ? 'default' : 'outline'} className="p-0" onClick={() => setWeeklyCount(n)}>{n}</Button>) : ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((d, i) => <Button key={d} variant={weeklyDays.includes(i) ? 'default' : 'outline'} className="p-0 text-[10px]" onClick={() => setWeeklyDays(prev => prev.includes(i) ? prev.filter(v => v !== i) : [...prev, i])}>{format(new Date(2026, 0, 4 + i), 'EEE')}</Button>)}</div></>}
          {liveRepeat === 'interval' && <Input aria-label={i18n.t("auto.intervalDays_3ea97", "Interval days")} type="number" min={2} value={intervalDays} onChange={e => setIntervalDays(Math.max(2, Number(e.target.value) || 2))} />}
        </div>}
        {field === 'reminder' && <div className="space-y-3">{reminders.map((r,i) => <div key={i} className="flex items-center gap-2"><Bell className="h-4 w-4" /><Input aria-label={i18n.t("auto.reminderTime_30259", "Reminder time {{v0}}", { v0: i + 1 })} type="time" value={r.time} onChange={e => setReminders(prev => prev.map((v,n) => n === i ? { ...v, time: e.target.value } : v))} /><Button variant="ghost" size="icon" aria-label={i18n.t("auto.removeReminder_5ecfc", "Remove reminder {{v0}}", { v0: i + 1 })} onClick={() => setReminders(prev => prev.filter((_,n) => n !== i))}><X /></Button></div>)}<Button variant="outline" disabled={reminders.length >= 5} onClick={() => setReminders(prev => [...prev, { enabled: true, time: '08:00' }])}><Plus className="h-4 w-4" />{i18n.t("auto.addReminder_201c7", "Add reminder")}</Button></div>}
        <Button disabled={field === 'repeat' && liveRepeat === 'weekly' && !weeklyCount && !weeklyDays.length} onClick={() => setField(undefined)}>{i18n.t("auto.done_e9b45", "Done")}</Button>
      </DialogContent>
    </Dialog>
  </>;
}