import i18n from '@/i18n';
import { lazy, Suspense, useState, useEffect, startTransition } from 'react';
import { useSubscription } from '@/contexts/SubscriptionContext';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { format } from '@/i18n/dateFormat';
import { formatFocusTotal, isStreakStarted, nextCertificateGoal, nextStreakDay, summarizeMonth, type MonthSummary } from '@/lib/retention';
import { loadPomodoroSessions } from '@/utils/pomodoroStorage';
import { TodoLayout } from './TodoLayout';
import { useStreak } from '@/hooks/useStreak';
import { cn } from '@/lib/utils';
import { Flame, Check, Snowflake, Trophy, Zap, TrendingUp, Calendar, Gift, Clock, Award, CheckSquare, FileText, Sprout, Plus } from 'lucide-react';
import { loadTodoItems } from '@/utils/todoItemsStorage';
import { tasksCache } from '@/utils/taskStorage';

import { startOfWeek, endOfWeek } from 'date-fns';

import { checkDailyReward, loadDailyRewardData } from '@/utils/dailyRewardStorage';
import { SafeComponent } from '@/components/ErrorBoundary';

import { GamificationCertificates, hasNewCertificates, CERTIFICATE_GOALS } from '@/components/GamificationCertificates';
import { StreakDetailSheet } from '@/components/StreakDetailSheet';
import { StreakSocietyBadge } from '@/components/StreakSocietyBadge';
import { useFirstVisitTour } from '@/features/tours/useFeatureTour';

const ProgressDetails = lazy(() => import('@/components/todo/ProgressDetails'));

const summarizeProgressTasks = (tasks: NonNullable<typeof tasksCache>) => {
  const weekStart = startOfWeek(new Date(), { weekStartsOn: 0 }).getTime();
  const weekEnd = endOfWeek(new Date(), { weekStartsOn: 0 }).getTime();
  let completed = 0;
  let weekCompleted = 0;
  for (const task of tasks) {
    if (!task.completed) continue;
    completed += 1;
    if (!task.completedAt) continue;
    const timestamp = task.completedAt instanceof Date ? task.completedAt.getTime() : new Date(task.completedAt).getTime();
    if (timestamp >= weekStart && timestamp <= weekEnd) weekCompleted += 1;
  }
  return { completed, weekCompleted };
};

const Progress = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { openPaywall } = useSubscription();
  const { data, isLoading, completedToday, atRisk, status, weekData, gracePeriodRemaining, isPro } = useStreak();
  useFirstVisitTour('/todo/progress');
  useEffect(() => {
    // Mark Progress tab visit for the onboarding checklist auto-check.
    import('@/utils/settingsStorage').then(({ setSetting }) => {
      setSetting('onboarding-visited-progress', true, { skipCloudSync: true }).catch(() => {});
      window.dispatchEvent(new Event('flowistOnboardingSignalChange'));
    });
  }, []);

  const [weekStats, setWeekStats] = useState({ completed: 0, total: 0 });
  const [lifetimeCompleted, setLifetimeCompleted] = useState(0);
  const [allTasks, setAllTasks] = useState<any[]>(tasksCache || []);
  const [notesCount, setNotesCount] = useState(0);
  const [habitsThisWeek, setHabitsThisWeek] = useState(0);
  const [month, setMonth] = useState<MonthSummary>({ tasks: 0, habits: 0, focusSec: 0 });
  const [focusTotalSec, setFocusTotalSec] = useState(0);
  const [showCertificates, setShowCertificates] = useState(false);
  const [showStreakDetail, setShowStreakDetail] = useState(false);
  const [rewardDay, setRewardDay] = useState(1);
  const [rewardClaimed, setRewardClaimed] = useState(false);
  const [hasNewCerts, setHasNewCerts] = useState(false);
  const [completedCycles, setCompletedCycles] = useState(0);
  const [isPersonalBest, setIsPersonalBest] = useState(false);
  // Paint the light top cards first; mount chart/certificate/journey after the tab switch has painted.
  const [heavyReady, setHeavyReady] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      startTransition(() => setHeavyReady(true));
    }, 350);
    return () => window.clearTimeout(timer);
  }, []);


  useEffect(() => {
    let alive = true;
    const loadTaskStats = async () => {
      let monthTasks: any[] = [];
      let monthHabits: any[] = [];
      try {
        const tasks = await loadTodoItems();
        monthTasks = tasks;
        if (!alive) return;
        const summary = summarizeProgressTasks(tasks);
        startTransition(() => {
          setWeekStats({ completed: summary.weekCompleted, total: summary.completed });
          setAllTasks(tasks);
          setLifetimeCompleted(summary.completed);
        });
      } catch (error) {
        console.error('Failed to load progress tasks:', error);
      }
      // Notes count — real notes, never task numbers (cross-pollution fix).
      try {
        const { loadNotesMetadataFromDB } = await import('@/utils/noteStorage');
        const notes = await loadNotesMetadataFromDB();
        if (!alive) return;
        setNotesCount(notes.filter((n: any) => !n.isDeleted).length);
      } catch {}
      // Habits completed this week — counted from each habit's completion log.
      try {
        const { loadHabits } = await import('@/utils/habitStorage');
        const habits = await loadHabits();
        if (!alive) return;
        monthHabits = habits;
        const wStart = startOfWeek(new Date(), { weekStartsOn: 0 }).getTime();
        const wEnd = endOfWeek(new Date(), { weekStartsOn: 0 }).getTime();
        let count = 0;
        for (const h of habits) {
          for (const c of (h.completions ?? [])) {
            if (!c.completed || !c.date) continue;
            const t = new Date(c.date).getTime();
            if (Number.isFinite(t) && t >= wStart && t <= wEnd) count += 1;
          }
        }
        setHabitsThisWeek(count);
      } catch {}
      if (!alive) return;
      // Real focus time and this month's totals, from what was actually finished.
      const sessions = loadPomodoroSessions();
      setFocusTotalSec(sessions.reduce((sum, session) => sum + (session.type === 'focus' ? session.durationSec || 0 : 0), 0));
      setMonth(summarizeMonth(monthTasks, monthHabits, sessions, new Date()));
    };
    const loadSecondaryStats = async () => {
      try {
        const newCerts = await hasNewCertificates(data?.longestStreak || 0);
        const rewardResult = await checkDailyReward();
        const rewardData = await loadDailyRewardData();
        const { getSetting } = await import('@/utils/settingsStorage');
        const lastSharedBest = await getSetting<number>('flowist_last_shared_best_streak', 0);
        if (!alive) return;
        const currentStreak = data?.currentStreak || 0;
        const longestStreak = data?.longestStreak || 0;
        const isPB = currentStreak > 0 && currentStreak >= longestStreak && currentStreak > lastSharedBest;

        startTransition(() => {
          setRewardDay(rewardResult.currentDay);
          setRewardClaimed(!rewardResult.canClaim);
          setCompletedCycles(rewardData.completedCycles || 0);
          setHasNewCerts(newCerts);
          setIsPersonalBest(isPB);
        });
      } catch (error) {
        console.error('Failed to load secondary progress stats:', error);
      }
    };
    void loadTaskStats();
    const secondaryTimer = window.setTimeout(() => { void loadSecondaryStats(); }, 500);

    const handler = () => { void loadTaskStats(); };
    const visibilityHandler = () => {
      if (document.visibilityState === 'visible') void loadTaskStats();
    };
    window.addEventListener('tasksUpdated', handler);
    window.addEventListener('tasksRestored', handler);
    window.addEventListener('dailyRewardClaimed', handler);
    window.addEventListener('notesUpdated', handler);
    window.addEventListener('habitsUpdated', handler);
    document.addEventListener('visibilitychange', visibilityHandler);
    return () => {
      alive = false;
      window.clearTimeout(secondaryTimer);
      window.removeEventListener('tasksUpdated', handler);
      window.removeEventListener('tasksRestored', handler);
      window.removeEventListener('dailyRewardClaimed', handler);
      window.removeEventListener('notesUpdated', handler);
      window.removeEventListener('habitsUpdated', handler);
      document.removeEventListener('visibilitychange', visibilityHandler);
    };
  }, []);

  const getMessage = () => {
    if (completedToday) {
      if (data?.currentStreak === 1) {
        return t('streak.firstDayComplete', "Great start! Let's keep going tomorrow.");
      }
      return t('streak.continueMessage', "I knew you'd come back! Let's do this again tomorrow.");
    }
    if (status === 'grace_period') {
      return t('streak.gracePeriodMessage', `You have ${gracePeriodRemaining} hours to save your streak!`);
    }
    if (status === 'lost' || status === 'new') {
      return t('streak.newStreakMessage', 'New streaks start today. Complete one task to begin!');
    }
    if (atRisk) {
      return t('streak.atRiskMessage', 'Complete one task today to keep your streak going!');
    }
    return t('streak.keepGoingMessage', 'You\'re on a roll! Keep it up.');
  };

  const milestones = [
    { value: 3, icon: Zap, label: i18n.t("auto.3Days_09ad9", "3 days"), color: 'text-warning' },
    { value: 7, icon: Trophy, label: i18n.t("auto.1Week_fdb8d", "1 week"), color: 'text-info' },
    { value: 14, icon: TrendingUp, label: i18n.t("auto.2Weeks_8c866", "2 weeks"), color: 'text-success' },
    { value: 30, icon: Flame, label: i18n.t("auto.1Month_42fa5", "1 month"), color: 'text-streak' },
  ];

  const streak = data?.currentStreak || 0;
  const certificateGoal = nextCertificateGoal(CERTIFICATE_GOALS, lifetimeCompleted, data?.longestStreak || 0);
  const TASKS_FOR_FREEZE = 5;
  const dailyTaskCount = data?.dailyTaskCount || 0;
  const freezeProgress = Math.min(dailyTaskCount, TASKS_FOR_FREEZE);
  const freezeProgressPercent = (freezeProgress / TASKS_FOR_FREEZE) * 100;

  return (

    <TodoLayout title={t('nav.progress', 'Progress')}>
      <div className="container mx-auto px-1.5 sm:px-3 py-6 sm:py-8 space-y-5 sm:space-y-7 max-w-4xl">
        
        {/* Streak Hero Card */}
        <SafeComponent fallback={null}>
          {!isStreakStarted(streak) ? (
            <div
              data-testid="streak-start-card"
              className="relative w-full rounded-xl px-6 sm:px-8 py-7 sm:py-9 text-left overflow-hidden"
              style={{ background: 'linear-gradient(135deg, hsl(var(--primary)) 0%, hsl(var(--primary-dark)) 100%)' }}
            >
              <div className="relative z-10 max-w-[15.5rem]">
                <p className="text-[12px] font-semibold uppercase tracking-wider text-white/80">{t('retention.activityStreak', 'Activity streak')}</p>
                <h2 className="mt-2 text-[28px] sm:text-4xl font-extrabold leading-[1.1] tracking-tight text-white">{t('retention.startDayOne', 'Start Day 1 today')}</h2>
                <p className="mt-2 text-[15px] leading-snug text-white/90">{t('retention.lightUpDay', 'Finish one small task today and light up {{day}}.', { day: format(new Date(), 'EEEE') })}</p>
                <button
                  type="button"
                  onClick={() => navigate('/todo/today?add=1')}
                  className="mt-5 inline-flex h-11 items-center gap-1.5 rounded-full bg-white px-5 text-[15px] font-semibold text-primary active:scale-[0.97] transition-transform"
                >
                  <Plus className="h-[18px] w-[18px]" strokeWidth={2.6} />{t('retention.addTask', 'Add a task')}
                </button>
              </div>
            {/* Decorative flame illustration on the right */}
            <div className="pointer-events-none absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 opacity-90">
              <svg width="120" height="140" viewBox="0 0 120 140" fill="none" xmlns="http://www.w3.org/2000/svg" className="sm:w-[150px] sm:h-[170px]">
                <defs>
                  <radialGradient id="flameGlow" cx="50%" cy="55%" r="55%">
                    <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.55" />
                    <stop offset="60%" stopColor="#FFFFFF" stopOpacity="0.12" />
                    <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                  </radialGradient>
                </defs>
                <circle cx="60" cy="72" r="58" fill="url(#flameGlow)" />
                <path
                  d="M60 14c8 14 22 24 22 42 0 20-14 34-22 34S38 76 38 56c0-12 8-20 14-30 2-4 6-8 8-12z"
                  fill="#FFFFFF"
                  fillOpacity="0.28"
                />
                <path
                  d="M60 40c4 8 12 14 12 24 0 12-8 20-12 20s-12-8-12-20c0-7 4-11 8-16 2-2 3-5 4-8z"
                  fill="#FFFFFF"
                  fillOpacity="0.55"
                />
              </svg>
            </div>
            </div>
          ) : (
          <button
            onClick={() => setShowStreakDetail(true)}
            className="relative w-full rounded-xl px-6 sm:px-8 py-7 sm:py-9 text-left overflow-hidden active:scale-[0.99] transition-transform min-h-[180px] sm:min-h-[220px]"
            style={{ background: 'linear-gradient(135deg, hsl(var(--primary)) 0%, hsl(var(--primary-dark)) 100%)' }}
          >
            <div className="relative z-10 max-w-[15.5rem]">
              <p className="text-[12px] font-semibold uppercase tracking-wider text-white/80">{t('retention.activityStreak', 'Activity streak')}</p>
              <p className="mt-1 text-7xl sm:text-8xl font-extrabold text-white leading-none tracking-tight">{streak}</p>
              <div className="flex items-center gap-2 mt-3">
                <span className="text-xl sm:text-2xl font-semibold text-white">{t('streak.dayStreak', 'Day Streak')}</span>
                <Flame className="h-6 w-6 sm:h-7 sm:w-7 text-orange-300 fill-orange-400" />
              </div>
              <p className="mt-2 text-[14px] leading-snug text-white/90">
                {completedToday
                  ? t('retention.comeBack', 'Come back tomorrow for Day {{day}}', { day: nextStreakDay(streak) })
                  : t('retention.saveDay', 'Do one small thing today to save Day {{day}}', { day: nextStreakDay(streak) })}
              </p>
            </div>
            {/* Decorative flame illustration on the right */}
            <div className="pointer-events-none absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 opacity-90">
              <svg width="120" height="140" viewBox="0 0 120 140" fill="none" xmlns="http://www.w3.org/2000/svg" className="sm:w-[150px] sm:h-[170px]">
                <defs>
                  <radialGradient id="flameGlow" cx="50%" cy="55%" r="55%">
                    <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.55" />
                    <stop offset="60%" stopColor="#FFFFFF" stopOpacity="0.12" />
                    <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                  </radialGradient>
                </defs>
                <circle cx="60" cy="72" r="58" fill="url(#flameGlow)" />
                <path
                  d="M60 14c8 14 22 24 22 42 0 20-14 34-22 34S38 76 38 56c0-12 8-20 14-30 2-4 6-8 8-12z"
                  fill="#FFFFFF"
                  fillOpacity="0.28"
                />
                <path
                  d="M60 40c4 8 12 14 12 24 0 12-8 20-12 20s-12-8-12-20c0-7 4-11 8-16 2-2 3-5 4-8z"
                  fill="#FFFFFF"
                  fillOpacity="0.55"
                />
              </svg>
            </div>
          </button>
          )}
          <p className="mt-2 px-1 text-center text-[12px] text-muted-foreground">{t('retention.activityStreakHint', 'Tasks, notes, habits and focus all count')}</p>
        </SafeComponent>

        {/* Week Strip Card */}
        <SafeComponent fallback={null}>
          <div className="bg-card rounded-2xl px-3 sm:px-5 py-6 sm:py-7 border shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)]">
            <div className="flex justify-between items-start gap-2.5 sm:gap-3">
              {weekData.map((day) => {


                const dayDate = new Date(day.date);
                const dateNum = dayDate.getDate();
                return (
                  <div key={day.date} className="flex flex-col items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
                    <span className={cn(
                      "text-[12px] sm:text-[13px] font-medium",
                      day.isToday ? "text-primary" : "text-muted-foreground"
                    )}>
                      {day.day}
                    </span>
                    <div
                      className={cn(
                        "w-9 h-9 sm:w-12 sm:h-12 rounded-full flex items-center justify-center border-2 transition-all",
                        day.completed
                          ? "bg-primary border-primary text-primary-foreground"
                          : day.isToday
                            ? "border-primary bg-primary/10"
                            : "border-muted bg-muted/40"
                      )}
                    >
                      {day.completed && <Check className="h-4 w-4 sm:h-5 sm:w-5" strokeWidth={3} />}
                    </div>
                    <span className={cn(
                      "text-[13px] sm:text-sm font-medium",
                      day.isToday ? "text-primary font-semibold" : "text-muted-foreground"
                    )}>
                      {dateNum}
                    </span>
                  </div>
                );
              })}
            </div>

            {status === 'grace_period' && gracePeriodRemaining > 0 && (
              <div className="flex items-center gap-2 mt-4 pt-4 border-t">
                <Clock className="h-4 w-4 text-warning flex-shrink-0" />
                <span className="text-xs text-warning font-medium">
                  {t('streak.gracePeriodActive', '{{hours}}h grace period remaining - complete a task to save your streak!', { hours: gracePeriodRemaining })}
                </span>
              </div>
            )}
          </div>
        </SafeComponent>

        {/* Stats Grid 2x2 — icon top-left, label above small number */}
        <SafeComponent fallback={null}>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
            <div className="bg-card rounded-xl px-3 py-3 sm:px-3.5 sm:py-2.5 border shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)]">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <CheckSquare className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-primary" />
                </div>
                <p className="text-[11px] sm:text-xs text-muted-foreground truncate">{t('streak.tasksDone', 'Tasks Done')}</p>
              </div>
              <p className="text-lg sm:text-xl font-bold leading-tight mt-2.5 sm:mt-1.5">{lifetimeCompleted}</p>
            </div>

            <div className="bg-card rounded-xl px-3 py-3 sm:px-3.5 sm:py-2.5 border shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)]">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-success/15 flex items-center justify-center flex-shrink-0">
                  <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-success" />
                </div>
                <p className="text-[11px] sm:text-xs text-muted-foreground truncate">{t('streak.focusTime', 'Focus Time')}</p>
              </div>
              <p className="text-lg sm:text-xl font-bold leading-tight mt-2.5 sm:mt-1.5">{formatFocusTotal(focusTotalSec)}</p>
            </div>

            <div className="bg-card rounded-xl px-3 py-3 sm:px-3.5 sm:py-2.5 border shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)]">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-purple-500/10 flex items-center justify-center flex-shrink-0">
                  <FileText className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-purple-500" />
                </div>
                <p className="text-[11px] sm:text-xs text-muted-foreground truncate">{t('streak.notes', 'Notes')}</p>
              </div>
              <p className="text-lg sm:text-xl font-bold leading-tight mt-2.5 sm:mt-1.5">{notesCount}</p>
            </div>

            <div className="bg-card rounded-xl px-3 py-3 sm:px-3.5 sm:py-2.5 border shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)]">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
                  <Sprout className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-amber-600" />
                </div>
                <p className="text-[11px] sm:text-xs text-muted-foreground truncate">{t('streak.habits', 'Habits')}</p>
              </div>
              <p className="text-lg sm:text-xl font-bold leading-tight mt-2.5 sm:mt-1.5">{habitsThisWeek}</p>
            </div>



          </div>
        </SafeComponent>


        {/* This month — what was actually finished */}
        <SafeComponent fallback={null}>
          <div className="bg-card rounded-2xl border px-4 py-4 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)]" data-testid="month-summary">
            <h3 className="text-[15px] font-semibold text-foreground">{t('retention.thisMonth', 'This month')} · {format(new Date(), 'MMMM')}</h3>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              {[
                { value: String(month.tasks), label: t('retention.monthTasks', 'tasks done') },
                { value: String(month.habits), label: t('retention.monthHabits', 'habit check-ins') },
                { value: formatFocusTotal(month.focusSec), label: t('retention.monthFocus', 'focus time') },
              ].map(item => (
                <div key={item.label} className="rounded-xl bg-muted/50 px-1.5 py-3">
                  <p className="text-xl font-bold leading-none tabular-nums text-foreground">{item.value}</p>
                  <p className="mt-1.5 text-[11px] leading-tight text-muted-foreground">{item.label}</p>
                </div>
              ))}
            </div>
          </div>
        </SafeComponent>

        {heavyReady && <Suspense fallback={null}>
          <ProgressDetails
            tasks={allTasks}
            currentStreak={data?.currentStreak || 0}
            longestStreak={data?.longestStreak || 0}
            lifetimeCompleted={lifetimeCompleted}
          />
        </Suspense>}
        {/* Certificates Button — moved below Virtual Journey */}
        <div>
          <button
            onClick={() => setShowCertificates(true)}
            className="relative w-full rounded-2xl px-5 py-5 flex flex-col items-center justify-center gap-2 active:scale-[0.99] transition-transform"
            style={{ background: '#FEF3C7', border: '1px solid #FDE68A' }}
          >
            {hasNewCerts && (
              <span className="absolute top-2.5 right-2.5 w-2.5 h-2.5 rounded-full bg-destructive animate-pulse shadow-sm" />
            )}
            <Award className="h-6 w-6" style={{ color: '#D97706' }} strokeWidth={2.25} />
            <span className="text-sm font-semibold" style={{ color: '#D97706' }}>{i18n.t("auto.certificates_b3e4e", "Certificates")}</span>
            {certificateGoal && <span className="text-[12px] leading-snug text-center" style={{ color: '#92400E' }} data-testid="certificate-goal">{certificateGoal.tasks > 0
              ? t('retention.nextCertificate', 'Next certificate: {{tasks}} tasks and a {{days}}-day streak', { tasks: certificateGoal.tasks, days: certificateGoal.days })
              : t('retention.nextStreakCertificate', 'Next certificate: a {{days}}-day activity streak', { days: certificateGoal.days })}</span>}
          </button>
        </div>

        {/* Streak card controls (Name + Share/PDF/Copy) — portaled from StreakConsistencyCertificate */}
        <div id="streak-controls-slot" />


        {/* At Risk Warning */}
        {atRisk && !completedToday && (
          <div className="bg-streak/10 border border-streak/30 rounded-xl p-4 flex items-center gap-3">
            <Flame className="h-5 w-5 text-streak flex-shrink-0" />
            <p className="text-sm text-streak">
              {t('streak.atRiskWarning', 'Complete one task today to keep your streak going!')}
            </p>
          </div>
        )}
      </div>

      {/* Certificates Modal */}
      {showCertificates && <SafeComponent fallback={null}>
        <GamificationCertificates
          isOpen={showCertificates}
          onClose={() => { setShowCertificates(false); setHasNewCerts(false); }}
          streakData={data}
        />
      </SafeComponent>}

      {/* Streak Detail Sheet */}
      {showStreakDetail && <SafeComponent fallback={null}>
        <StreakDetailSheet
          isOpen={showStreakDetail}
          onClose={() => setShowStreakDetail(false)}
          currentStreak={data?.currentStreak || 0}
          longestStreak={data?.longestStreak || 0}
          streakFreezes={data?.streakFreezes || 0}
          totalCompletions={data?.totalCompletions || 0}
          weekData={weekData || []}
          completedToday={completedToday}
          isPro={isPro}
          onUpgrade={() => { setShowStreakDetail(false); openPaywall(); }}
        />
      </SafeComponent>}
    </TodoLayout>
  );
};

export default Progress;
