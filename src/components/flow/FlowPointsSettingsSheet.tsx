import { useTranslation } from 'react-i18next';
import { Check, Minus, Plus } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import { format } from '@/i18n/dateFormat';
import { cn } from '@/lib/utils';
import { FLOW_FIRSTS, FLOW_RULES, type FlowFirsts, type FlowSettings } from '@/lib/flowPoints';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: FlowSettings;
  firsts: FlowFirsts;
  onChange: (patch: Partial<FlowSettings>) => void;
}

const Stepper = ({ label, value, onChange, decrease, increase }: { label: string; value: number; onChange: (value: number) => void; decrease: string; increase: string }) => (
  <div className="flex items-center justify-between gap-3 py-3">
    <span className="text-[15px] text-foreground">{label}</span>
    <div className="flex items-center gap-1">
      <button type="button" aria-label={`${decrease}: ${label}`} disabled={value <= 0} onClick={() => onChange(Math.max(0, value - 1))} className="grid h-11 w-11 place-items-center rounded-full bg-muted text-foreground disabled:opacity-40 active:scale-95"><Minus className="h-4 w-4" /></button>
      <span className="w-10 text-center text-[17px] font-bold tabular-nums text-foreground">{value}</span>
      <button type="button" aria-label={`${increase}: ${label}`} disabled={value >= 999} onClick={() => onChange(value + 1)} className="grid h-11 w-11 place-items-center rounded-full bg-muted text-foreground disabled:opacity-40 active:scale-95"><Plus className="h-4 w-4" /></button>
    </div>
  </div>
);

const Toggle = ({ id, label, hint, checked, onChange }: { id: string; label: string; hint?: string; checked: boolean; onChange: (checked: boolean) => void }) => (
  <div className="flex items-center justify-between gap-4 py-3">
    <label htmlFor={id} className="min-w-0">
      <span className="block text-[15px] text-foreground">{label}</span>
      {hint && <span className="mt-0.5 block text-[12px] leading-snug text-muted-foreground">{hint}</span>}
    </label>
    <Switch id={id} checked={checked} onCheckedChange={onChange} />
  </div>
);

const FIRST_LABELS: Record<typeof FLOW_FIRSTS[number], string> = {
  task: 'Add a task', finish: 'Finish a task', dueDate: 'Set a due date', reminder: 'Set a reminder', repeat: 'Make a task repeat',
  tag: 'Add a tag', priority: 'Set a priority', subtask: 'Add a subtask', taskGoal: 'Give a task a number goal',
  note: 'Write a note', sketch: 'Draw a sketch', habit: 'Create a habit', habitDone: 'Check in a habit', focus: 'Finish a focus session',
};

export const FlowPointsSettingsSheet = ({ open, onOpenChange, settings, firsts, onChange }: Props) => {
  const { t } = useTranslation();
  // 2023-01-01 was a Sunday, so index 0..6 gives localized Sunday..Saturday.
  const weekdays = Array.from({ length: 7 }, (_, day) => ({ day, label: format(new Date(2023, 0, 1 + day), 'EEE') }));
  const toggleDay = (day: number) => onChange({ daysOff: settings.daysOff.includes(day) ? settings.daysOff.filter(item => item !== day) : [...settings.daysOff, day] });
  const tried = FLOW_FIRSTS.filter(key => firsts[key]).length;
  const decrease = t('flow.decrease', 'Decrease');
  const increase = t('flow.increase', 'Increase');
  const rules: Array<[string, string]> = [
    [t('flow.howAdd', 'Add a task'), `+${FLOW_RULES.addTask}`],
    [t('flow.howFeature', 'Use a reminder, repeat or tag'), `+${FLOW_RULES.feature}`],
    [t('flow.howOnTime', 'Finish a task on time'), `+${FLOW_RULES.completeOnTime}`],
    [t('flow.howLate', 'Finish a task late'), `+${FLOW_RULES.completeLate}`],
    [t('flow.howDaily', 'Reach your daily goal'), `+${FLOW_RULES.dailyGoal}`],
    [t('flow.howStreak', 'Keep your daily streak going'), `+1…${FLOW_RULES.streakBonusCap}`],
    [t('flow.howWeekly', 'Reach your weekly goal'), `+${FLOW_RULES.weeklyGoal}`],
    [t('flow.howHabit', 'Check in a habit'), `+${FLOW_RULES.habitDone}`],
    [t('flow.howNote', 'Write a note'), `+${FLOW_RULES.noteAdded}`],
    [t('flow.howFocus', 'Finish a focus session'), `+${FLOW_RULES.focusSession}`],
    [t('flow.howOverdue', 'A task 5 or more days overdue, each day'), `−${FLOW_RULES.overduePerTask}`],
  ];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[88vh] overflow-y-auto rounded-t-3xl px-5 pb-[calc(var(--safe-bottom,0px)+20px)]">
        <SheetHeader><SheetTitle className="text-left">{t('flow.settings', 'Flow Points settings')}</SheetTitle></SheetHeader>
        <div className="mt-2 divide-y divide-border">
          <Toggle id="flow-enabled" label={t('flow.useFlow', 'Use Flow Points')} checked={settings.enabled} onChange={enabled => onChange({ enabled })} />
          <div>
            <Stepper label={t('flow.dailyGoal', 'Daily task goal')} value={settings.dailyGoal} onChange={dailyGoal => onChange({ dailyGoal })} decrease={decrease} increase={increase} />
            <Stepper label={t('flow.weeklyGoal', 'Weekly task goal')} value={settings.weeklyGoal} onChange={weeklyGoal => onChange({ weeklyGoal })} decrease={decrease} increase={increase} />
            <p className="pb-3 text-[12px] text-muted-foreground">{t('flow.goalHint', 'Set a goal to 0 to turn it off')}</p>
          </div>
          <div className="py-3">
            <p className="text-[15px] text-foreground">{t('flow.daysOff', 'Days off')}</p>
            <p className="mt-0.5 text-[12px] text-muted-foreground">{t('flow.daysOffHint', 'Days off never break your streak')}</p>
            <div className="mt-3 grid grid-cols-7 gap-1.5">
              {weekdays.map(({ day, label }) => (
                <button key={day} type="button" aria-pressed={settings.daysOff.includes(day)} onClick={() => toggleDay(day)}
                  className={cn('h-11 rounded-xl text-[12px] font-semibold transition-colors', settings.daysOff.includes(day) ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <Toggle id="flow-vacation" label={t('flow.vacation', 'Vacation mode')} hint={t('flow.vacationHint', 'Pauses your goals and keeps your streaks safe')} checked={settings.vacation} onChange={vacation => onChange({ vacation })} />
          <Toggle id="flow-celebrations" label={t('flow.celebrations', 'Goal celebrations')} checked={settings.celebrations} onChange={celebrations => onChange({ celebrations })} />
          <div className="py-4">
            <p className="text-[15px] font-semibold text-foreground">{t('flow.howTitle', 'How to earn points')}</p>
            <ul className="mt-2 space-y-2">
              {rules.map(([label, value]) => (
                <li key={label} className="flex items-center justify-between gap-3 text-[14px]">
                  <span className="text-muted-foreground">{label}</span>
                  <span className={cn('font-semibold tabular-nums', value.startsWith('−') ? 'text-destructive' : 'text-foreground')}>{value}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="py-4" data-testid="flow-firsts">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-[15px] font-semibold text-foreground">{t('flow.firstsTitle', 'Try everything once')}</p>
              <span className="text-[13px] font-semibold tabular-nums text-muted-foreground" data-testid="flow-firsts-count">{tried}/{FLOW_FIRSTS.length}</span>
            </div>
            <p className="mt-0.5 text-[12px] leading-snug text-muted-foreground">{t('flow.firstsHint', '+{{points}} points the first time you use each one', { points: FLOW_RULES.firstUse })}</p>
            <ul className="mt-3 space-y-2">
              {FLOW_FIRSTS.map(key => (
                <li key={key} className="flex items-center gap-2.5 text-[14px]" data-done={!!firsts[key]}>
                  <span className={cn('grid h-5 w-5 flex-shrink-0 place-items-center rounded-full border', firsts[key] ? 'border-success bg-success text-success-foreground' : 'border-border')}>
                    {firsts[key] && <Check className="h-3 w-3" strokeWidth={3.5} />}
                  </span>
                  <span className={firsts[key] ? 'text-muted-foreground line-through' : 'text-foreground'}>{t(`flow.firsts.${key}`, FIRST_LABELS[key])}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
};
