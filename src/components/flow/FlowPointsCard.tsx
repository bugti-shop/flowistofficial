import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { Anchor, Check, Crown, Droplet, Droplets, Flame, Moon, Mountain, Plus, Settings2, Waves, Zap, type LucideIcon } from 'lucide-react';
import { format } from '@/i18n/dateFormat';
import { cn } from '@/lib/utils';
import { useFlowPoints } from '@/hooks/useFlowPoints';
import type { FlowLevelKey } from '@/lib/flowPoints';
import { FlowPointsSettingsSheet } from './FlowPointsSettingsSheet';
import { FLOW_REWARDS } from '@/lib/flowRewards';
import { ACCENT_THEMES } from '@/utils/accentThemes';
import { displayText } from '@/i18n/displayText';
import { AccentThemeDialog } from '@/components/settings/AccentThemeDialog';

export const FLOW_LEVEL_ICONS: Record<FlowLevelKey, LucideIcon> = {
  drop: Droplet, stream: Droplets, river: Waves, rapids: Zap,
  waterfall: Mountain, tide: Moon, ocean: Anchor, legend: Crown,
};

const keyDate = (key: string) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); };
const card = 'bg-card rounded-2xl border px-4 py-5 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)]';

/** The whole Flow Points view: level and points, the seven-day trend, and the daily and weekly goals. */
export const FlowPointsCard = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [themesOpen, setThemesOpen] = useState(false);
  const { settings, summary, firsts, rewardPeak, ready, update } = useFlowPoints();
  const tab = params.get('goal') === 'weekly' ? 'weekly' : 'daily';
  const setTab = (next: 'daily' | 'weekly') => setParams(previous => {
    const copy = new URLSearchParams(previous);
    if (next === 'daily') copy.delete('goal'); else copy.set('goal', next);
    return copy;
  }, { replace: true });

  const levelName = (key: FlowLevelKey) => t(`flow.levels.${key}`, key);
  const LevelIcon = FLOW_LEVEL_ICONS[summary.level.key];
  const settingsSheet = <FlowPointsSettingsSheet open={settingsOpen} onOpenChange={setSettingsOpen} settings={settings} firsts={firsts} onChange={update} />;

  if (!settings.enabled) {
    return (
      <section className={cn(card, 'text-center')} data-testid="flow-card-off">
        <h2 className="text-[17px] font-semibold text-foreground">{t('flow.offTitle', 'Flow Points are off')}</h2>
        <button type="button" onClick={() => { void update({ enabled: true }); }} className="mt-4 inline-flex h-11 items-center rounded-full bg-primary px-6 text-[15px] font-semibold text-primary-foreground active:scale-[0.97] transition-transform">
          {t('flow.turnOn', 'Turn on')}
        </button>
      </section>
    );
  }

  const isDaily = tab === 'daily';
  const goal = isDaily ? summary.daily.goal : summary.weekly.goal;
  const done = isDaily ? summary.daily.done : summary.weekly.done;
  const met = isDaily ? summary.daily.met : summary.weekly.met;
  const paused = settings.vacation || (isDaily && summary.daily.off);
  const bars = isDaily
    ? summary.days.map(day => ({ key: day.date, label: format(keyDate(day.date), 'EEEEE'), value: day.done, target: day.goal }))
    : summary.weeks.map(week => ({ key: week.start, label: format(keyDate(week.start), 'MMM d'), value: week.done, target: summary.weekly.goal }));
  const tallest = Math.max(1, goal, ...bars.map(bar => bar.value));
  const trend = summary.trend.map(point => ({ ...point, label: format(keyDate(point.date), 'EEE') }));
  const change = summary.daily.todayPoints;

  return (
    <>
      <section className={card} data-testid="flow-card" aria-busy={!ready}>
        <div className="flex items-center gap-3">
          <div className="grid h-12 w-12 flex-shrink-0 place-items-center rounded-full bg-primary/10"><LevelIcon className="h-6 w-6 text-primary" strokeWidth={2.2} /></div>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">{t('flow.title', 'Flow Points')}</p>
            <h2 className="truncate text-[19px] font-bold leading-tight text-foreground" data-testid="flow-level">{levelName(summary.level.key)}</h2>
          </div>
          <button type="button" onClick={() => setSettingsOpen(true)} aria-label={t('flow.settings', 'Flow Points settings')} className="grid h-11 w-11 flex-shrink-0 place-items-center rounded-full text-muted-foreground active:bg-muted">
            <Settings2 className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 flex items-baseline gap-2">
          <span className="text-[44px] font-extrabold leading-none tracking-tight tabular-nums text-foreground" data-testid="flow-points">{summary.points.toLocaleString()}</span>
          <span className="text-[15px] font-medium text-muted-foreground">{t('flow.points', 'points')}</span>
          {change !== 0 && <span className={cn('ml-auto rounded-full px-2.5 py-1 text-[13px] font-semibold tabular-nums', change > 0 ? 'bg-success/15 text-success' : 'bg-destructive/10 text-destructive')} data-testid="flow-today-change">
            {t('flow.todayChange', '{{points}} today', { points: `${change > 0 ? '+' : ''}${change}` })}
          </span>}
        </div>

        <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(summary.level.progress * 100)} aria-label={t('flow.title', 'Flow Points')}>
          <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${Math.max(2, summary.level.progress * 100)}%` }} />
        </div>
        <p className="mt-2 text-[13px] text-muted-foreground" data-testid="flow-next">
          {summary.level.nextKey
            ? t('flow.toNext', '{{points}} points to {{level}}', { points: summary.level.toNext.toLocaleString(), level: levelName(summary.level.nextKey) })
            : t('flow.topLevel', 'You reached the highest level')}
        </p>

        <div className="mt-4 border-t pt-4" data-testid="flow-rewards">
          <h3 className="text-sm font-semibold">{t('flow.rewardsTitle', 'Your level rewards')}</h3>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{t('flow.rewardsHint', 'One theme color at every level, free forever. Earned colors stay yours even if points drop. Other Pro features stay paid.')}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {FLOW_REWARDS.map(reward => {
              const earned = ready && rewardPeak >= reward.min;
              const theme = ACCENT_THEMES.find(([id]) => id === reward.accent)!;
              return <div key={reward.key} className="flex items-center gap-2 rounded-xl bg-muted/50 p-2" data-testid={`flow-reward-${reward.key}`}>
                <span className={`accent-swatch accent-swatch-${reward.accent} h-6 w-6 shrink-0 rounded-full`} />
                <div className="min-w-0 flex-1 text-[11px] leading-4">
                  <p className="font-semibold">{levelName(reward.key)}</p>
                  <p className="text-muted-foreground">{displayText(theme[1])}</p>
                  <p className={earned ? 'text-primary' : 'text-muted-foreground'}>{earned ? t('flow.rewardEarned', 'Earned forever') : t('flow.rewardAt', '{{points}} points', { points: reward.min.toLocaleString() })}</p>
                </div>
                {earned && <Check className="h-3.5 w-3.5 shrink-0 text-primary" />}
              </div>;
            })}
          </div>
          <button type="button" onClick={() => setThemesOpen(true)} className="mt-3 min-h-11 text-sm font-semibold text-primary">{t('flow.chooseReward', 'Choose your theme')}</button>
        </div>

        {summary.points === 0 && (
          <div className="mt-4 rounded-xl bg-muted/50 px-4 py-4">
            <p className="text-[14px] leading-snug text-foreground">{t('flow.startLine', 'Tasks, habits, notes and focus time all earn Flow Points.')}</p>
            <button type="button" onClick={() => navigate('/todo/today?add=1')} className="mt-3 inline-flex h-11 items-center gap-1.5 rounded-full bg-primary px-5 text-[15px] font-semibold text-primary-foreground active:scale-[0.97] transition-transform">
              <Plus className="h-[18px] w-[18px]" strokeWidth={2.6} />{t('retention.addTask', 'Add a task')}
            </button>
          </div>
        )}
      </section>

      {summary.points > 0 && (
        <section className={card} data-testid="flow-trend">
          <h3 className="text-[15px] font-semibold text-foreground">{t('flow.trendTitle', 'Last 7 days')}</h3>
          <div className="mt-3 h-32 w-full">
            <ResponsiveContainer width="100%" height="100%" debounce={50}>
              <AreaChart data={trend} margin={{ top: 8, right: 18, left: 18, bottom: 0 }}>
                <defs><linearGradient id="flowTrendFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.3} /><stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} /></linearGradient></defs>
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} tickLine={false} axisLine={false} tickMargin={6} interval={0} />
                <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 12, fontSize: 13, color: 'hsl(var(--foreground))' }} formatter={(value: number) => [value, t('flow.points', 'points')]} />
                <Area type="monotone" dataKey="points" stroke="hsl(var(--primary))" strokeWidth={2.5} fill="url(#flowTrendFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      <section className={card} data-testid="flow-goals">
        <div className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1" role="tablist">
          {(['daily', 'weekly'] as const).map(key => (
            <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
              className={cn('h-9 rounded-full text-[14px] font-semibold transition-colors', tab === key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground')}>
              {key === 'daily' ? t('flow.daily', 'Daily') : t('flow.weekly', 'Weekly')}
            </button>
          ))}
        </div>

        <div className="mt-5 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[13px] text-muted-foreground">{isDaily ? t('flow.goalToday', "Today's goal") : t('flow.goalWeek', "This week's goal")}</p>
            <p className="mt-1 text-[26px] font-bold leading-none tabular-nums text-foreground" data-testid="flow-goal-count">
              {goal > 0 ? t('flow.tasksOfGoal', '{{done}}/{{goal}} tasks', { done, goal }) : t('flow.goalsOff', 'Goal is off')}
            </p>
          </div>
          {paused
            ? <span className="rounded-full bg-muted px-3 py-1.5 text-[13px] font-medium text-muted-foreground">{settings.vacation ? t('flow.vacationOn', 'Vacation mode is on') : t('flow.dayOff', 'Day off')}</span>
            : met && <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-3 py-1.5 text-[13px] font-semibold text-success"><Check className="h-4 w-4" strokeWidth={3} />{t('flow.goalMet', 'Goal reached')}</span>}
        </div>
        {goal > 0 && <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted"><div className={cn('h-full rounded-full transition-[width] duration-500', met ? 'bg-success' : 'bg-primary')} style={{ width: `${Math.min(100, (done / goal) * 100)}%` }} /></div>}

        <div className="mt-5 flex h-24 items-end gap-2" aria-hidden="true">
          {bars.map(bar => (
            <div key={bar.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
              <span className="text-[11px] font-medium tabular-nums text-muted-foreground">{bar.value || ''}</span>
              <div className={cn('w-full max-w-[28px] rounded-md', bar.target > 0 && bar.value >= bar.target ? 'bg-success' : bar.value > 0 ? 'bg-primary' : 'bg-muted')} style={{ height: `${Math.max(6, (bar.value / tallest) * 100)}%`, maxHeight: '56px' }} />
              <span className="truncate text-[11px] text-muted-foreground">{bar.label}</span>
            </div>
          ))}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-muted/50 px-3 py-3">
            <p className="flex items-center gap-1 text-[12px] text-muted-foreground"><Flame className="h-3.5 w-3.5 text-streak" />{isDaily ? t('flow.dailyStreak', 'Daily streak') : t('flow.weeklyStreak', 'Weekly streak')}</p>
            <p className="mt-1.5 text-xl font-bold leading-none tabular-nums text-foreground" data-testid="flow-streak">{isDaily ? summary.daily.streak : summary.weekly.streak}</p>
          </div>
          <div className="rounded-xl bg-muted/50 px-3 py-3">
            <p className="text-[12px] text-muted-foreground">{t('flow.longest', 'Longest')}</p>
            <p className="mt-1.5 text-xl font-bold leading-none tabular-nums text-foreground">{isDaily ? summary.daily.longest : summary.weekly.longest}</p>
          </div>
        </div>
      </section>
      {settingsSheet}
      <AccentThemeDialog open={themesOpen} onOpenChange={setThemesOpen} />
    </>
  );
};
