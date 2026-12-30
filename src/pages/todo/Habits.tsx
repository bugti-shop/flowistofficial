import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { isSameDay,  } from 'date-fns';
import { format } from '@/i18n/dateFormat';
import { ChevronDown, ChevronUp, Flame } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FloatingAddButton } from '@/components/FloatingAddButton';
import { SectionHeaderRow } from '@/components/SectionHeaderRow';
import { TodoBottomNavigation } from '@/components/TodoBottomNavigation';
import { Habit, HabitDayStatus, HabitSection } from '@/types/habit';
import { loadHabits, saveHabit } from '@/utils/habitStorage';
import { loadHabitSections, DEFAULT_HABIT_SECTION_ID, getHabitSectionTree } from '@/utils/habitSectionsStorage';
import { triggerHaptic } from '@/utils/haptics';
import { cn } from '@/lib/utils';
import { useSubscription } from '@/contexts/SubscriptionContext';
import { toast } from 'sonner';
import { readActiveFocus, cleanupStaleFocusKeys, clearActiveFocus } from '@/utils/focusSession';
import { checkMilestones, milestoneEmoji } from '@/utils/habitMilestones';
import { applyStreakFreezes } from '@/utils/habitFreezes';

import { HabitWeekGrid } from '@/components/habits/HabitWeekGrid';
import { habitWeekDates, toggleHabitWeekDay } from '@/utils/habitWeek';
import { HabitCalendarStrip } from '@/components/habits/HabitCalendarStrip';
import { HabitQuantityDialog } from '@/components/habits/HabitQuantityDialog';
import { habitQuantityGoal, setHabitQuantity } from '@/utils/habitGoal';

const Habits = () => {
  useTranslation();
  const navigate = useNavigate();
  const { requireCapacity } = useSubscription();

  const [habits, setHabits] = useState<Habit[]>([]);
  const [sections, setSections] = useState(() => loadHabitSections());
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [quantityTarget, setQuantityTarget] = useState<{ habit: Habit; date: Date }>();
  const loadGeneration = useRef(0);

  const load = useCallback(async () => {
    const generation = ++loadGeneration.current;
    const loaded = await loadHabits();
    // Reading must never save an older snapshot over a concurrent check-in.
    if (generation === loadGeneration.current) setHabits(loaded.filter(h => !h.isArchived).map(applyStreakFreezes));
  }, []);

  useEffect(() => {
    load();
    const onUpd = () => load();
    const onSec = () => setSections(loadHabitSections());
    window.addEventListener('habitsUpdated', onUpd);
    window.addEventListener('habitSectionsUpdated', onSec);
    return () => {
      window.removeEventListener('habitsUpdated', onUpd);
      window.removeEventListener('habitSectionsUpdated', onSec);
    };
  }, [load]);

  // After refresh, if a focus session is still active, jump back into that
  // habit so the dialog reopens automatically. Also sweep stale entries.
  useEffect(() => {
    cleanupStaleFocusKeys();
    const active = readActiveFocus();
    if (!active?.habitId) return;
    if (active.endAt && active.endAt <= Date.now()) {
      clearActiveFocus();
      return;
    }
    navigate(`/todo/habits/${active.habitId}`, { replace: true });
  }, [navigate]);

  // Handle widget tap deep-link:
  //  /todo/habits?check=<id>           → cycle that habit
  //  /todo/habits?action=done&id=<id>  → mark done (idempotent)
  //  /todo/habits?action=skip&id=<id>  → mark skipped (idempotent)
  useEffect(() => {
    if (habits.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const checkId = params.get('check');
    const action = params.get('action');
    const actionId = params.get('id');
    let consumed = false;

    if (checkId) {
      const target = habits.find((h) => h.id === checkId);
      if (target) {
        cycleStatus(target);
        if (!habitQuantityGoal(target, selectedDate)) toast.success(`${target.emoji || '✨'} ${target.name} — checked in`);
      }
      consumed = true;
    } else if (action && actionId && (action === 'done' || action === 'skip')) {
      const target = habits.find((h) => h.id === actionId);
      if (target) {
        setHabitStatusFromWidget(target, action === 'done' ? 'done' : 'skipped');
      }
      consumed = true;
    }

    if (consumed) {
      params.delete('check');
      params.delete('action');
      params.delete('id');
      const next = window.location.pathname + (params.toString() ? `?${params}` : '');
      window.history.replaceState({}, '', next);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [habits.length]);

  /** Apply a specific status (done|skipped) from a widget action. Idempotent. */
  const setHabitStatusFromWidget = async (habit: Habit, status: HabitDayStatus) => {
    if (status === 'done' && habitQuantityGoal(habit, new Date())) { setQuantityTarget({ habit, date: new Date() }); return; }
    const todayKey = format(new Date(), 'yyyy-MM-dd');
    const rec = habit.completions.find((c) => c.date === todayKey);
    if (rec?.status === status) {
      toast(`${habit.emoji || '✨'} ${habit.name} — already ${status}`);
      return;
    }
    const others = habit.completions.filter((c) => c.date !== todayKey);
    const updated: Habit = {
      ...habit,
      completions: [
        ...others,
        { date: todayKey, completed: status === 'done', status, note: rec?.note },
      ],
      updatedAt: new Date().toISOString(),
    };
    const withMilestones = fireMilestoneToasts(habit, updated);
    const previous = habits;
    setHabits((h) => h.map((x) => (x.id === habit.id ? withMilestones : x)));
    try {
      await saveHabit(withMilestones);
      if (status === 'done') {
        fireChainToast(withMilestones);
        toast.success(`${habit.emoji || '✨'} ${habit.name} — done`);
      } else {
        toast(`${habit.emoji || '✨'} ${habit.name} — skipped`);
      }
    } catch {
      setHabits(previous);
      toast.error(i18n.t("auto.couldNotSaveCheckIn_bbca4", "Could not save check-in. Please try again."));
    }
  };

  const weekDays = useMemo(() => habitWeekDates(selectedDate), [selectedDate]);

  const dateKey = format(selectedDate, 'yyyy-MM-dd');

  const getStatus = (habit: Habit): HabitDayStatus | null => {
    const rec = habit.completions.find((c) => c.date === dateKey);
    if (!rec) return null;
    if (rec.status) return rec.status;
    return rec.completed ? 'done' : null;
  };

  /** Fire a child-habit toast once when the parent is completed today. */
  const fireChainToast = (parent: Habit) => {
    const todayKey = format(new Date(), 'yyyy-MM-dd');
    const children = habits.filter((h) => h.chainAfterHabitId === parent.id);
    for (const child of children) {
      const alreadyDone = child.completions.some(
        (c) => c.date === todayKey && c.completed
      );
      if (alreadyDone) continue;
      toast(`Next up: ${child.emoji || '✨'} ${child.name}`, {
        action: {
          label: i18n.t("auto.open_cf9b7", "Open"),
          onClick: () => navigate(`/todo/habits/${child.id}`),
        },
      });
    }
  };

  /** Fire celebration toast(s) for milestones newly crossed by `updated`. */
  const fireMilestoneToasts = (prev: Habit, updated: Habit): Habit => {
    updated = applyStreakFreezes(updated);
    const { events, unlocked } = checkMilestones(prev, updated);
    if (events.length === 0) return updated;
    for (const e of events) {
      toast(`${milestoneEmoji(e.threshold)} ${e.threshold}-day milestone unlocked!`, {
        description: `${updated.emoji || '✨'} ${updated.name} — ${e.source === 'streak' ? 'streak' : 'total check-ins'}`,
      });
    }
    return { ...updated, unlockedMilestones: unlocked };
  };


  const cycleStatus = async (habit: Habit, delta = 1) => {
    if (habitQuantityGoal(habit, selectedDate)) { setQuantityTarget({ habit, date: selectedDate }); return; }
    triggerHaptic('medium').catch(() => {});
    const isAmount = habit.goalType === 'amount' && (habit.goalAmount ?? 0) > 0;
    const rec = habit.completions.find((c) => c.date === dateKey);

    // Amount habits: tap = +1 toward the goal.
    if (isAmount) {
      const others = habit.completions.filter((c) => c.date !== dateKey);
      const nextAmount = Math.max(0, (rec?.amount ?? 0) + delta);
      const wasCompleted = rec?.completed ?? false;
      const completed = nextAmount >= (habit.goalAmount ?? 1);
      const updated: Habit = {
        ...habit,
        completions: nextAmount <= 0 ? others : [
          ...others,
          {
            date: dateKey,
            amount: nextAmount,
            completed,
            status: completed ? 'done' : undefined,
            note: rec?.note,
          },
        ],
        updatedAt: new Date().toISOString(),
      };
      const withMilestones = fireMilestoneToasts(habit, updated);
      const previous = habits;
      setHabits((h) => h.map((x) => (x.id === habit.id ? withMilestones : x)));
      try {
        await saveHabit(withMilestones);
        if (completed && !wasCompleted) {
          toast.success(`🎉 ${habit.emoji || '✨'} ${habit.name} — goal reached!`, {
            description: `${nextAmount} / ${habit.goalAmount} ${habit.goalUnit || ''}`.trim(),
          });
          fireChainToast(withMilestones);
        }
      } catch {
        setHabits(previous);
        toast.error(i18n.t("auto.couldNotSaveCheckIn_bbca4", "Could not save check-in. Please try again."));
      }
      return;
    }

    // Build / Avoid: cycle null → done → skipped → failed → null.
    const current = getStatus(habit);
    const next: HabitDayStatus | null =
      current === null ? 'done' : current === 'done' ? 'skipped' : current === 'skipped' ? 'failed' : null;

    const others = habit.completions.filter((c) => c.date !== dateKey);
    const updated: Habit = {
      ...habit,
      completions:
        next === null
          ? others
          : [...others, { date: dateKey, completed: next === 'done', status: next, note: rec?.note }],
      updatedAt: new Date().toISOString(),
    };
    const withMilestones = fireMilestoneToasts(habit, updated);
    const previous = habits;
    setHabits((h) => h.map((x) => (x.id === habit.id ? withMilestones : x)));
    try {
      await saveHabit(withMilestones);
      if (next === 'done' && current !== 'done') fireChainToast(withMilestones);
    } catch {
      setHabits(previous);
      toast.error(i18n.t("auto.couldNotSaveCheckIn_bbca4", "Could not save check-in. Please try again."));
    }
  };

  const visibleHabits = habits;

  /**
   * Group habits by section, then arrange into a nested
   * "root section → child sections" structure.
   */
  const { rootSections, childrenByParent, habitsBySection } = useMemo(() => {
    const tree = getHabitSectionTree();
    const map: Record<string, Habit[]> = {};
    sections.forEach((s) => (map[s.id] = []));
    map[DEFAULT_HABIT_SECTION_ID] = map[DEFAULT_HABIT_SECTION_ID] || [];
    visibleHabits.forEach((h) => {
      const sid = h.sectionId && map[h.sectionId] ? h.sectionId : DEFAULT_HABIT_SECTION_ID;
      map[sid].push(h);
    });
    return {
      rootSections: tree.root,
      childrenByParent: tree.childrenByParent,
      habitsBySection: map,
    };
  }, [visibleHabits, sections]);

  const toggleDay = async (habit: Habit, day: Date, confirmedAmount?: number) => {
    setSelectedDate(day);
    if (confirmedAmount === undefined && habitQuantityGoal(habit, day)) { setQuantityTarget({ habit, date: day }); return; }
    const fresh = (await loadHabits()).find(h => h.id === habit.id) ?? habit;
    const updated = confirmedAmount === undefined ? toggleHabitWeekDay(fresh, day) : setHabitQuantity(fresh, day, confirmedAmount);
    if (!updated) return;
    const withMilestones = fireMilestoneToasts(habit, updated);
    setHabits(current => current.map(h => h.id === habit.id ? withMilestones : h));
    try {
      await saveHabit(withMilestones);
      if (isSameDay(day, new Date()) && updated.completions.some(c => c.date === format(day, 'yyyy-MM-dd') && c.completed)) fireChainToast(withMilestones);
    } catch {
      void load();
      toast.error(i18n.t("auto.couldNotSaveCheckIn_bbca4", "Could not save check-in. Please try again."));
    }
  };

  /** Tasks-style instant update: one tap = +1 for that date, ring refreshes immediately. */
  const quickAdd = (habit: Habit, day: Date) => {
    triggerHaptic('light').catch(() => {});
    const latest = habits.find(h => h.id === habit.id) ?? habit;
    const record = latest.completions.find(c => c.date === format(day, 'yyyy-MM-dd'));
    const base = record?.amount ?? (record?.completed ? latest.goalAmount ?? 0 : 0);
    void toggleDay(latest, day, base + 1);
  };

  const renderGrid = (list: Habit[]) => list.length > 0 ? (
    <HabitWeekGrid habits={list} days={weekDays} selectedDate={selectedDate}
      onSelectDate={setSelectedDate} onToggle={toggleDay} onQuickAdd={quickAdd}
      onOpen={(habit, focus) => navigate(`/todo/habits/${habit.id}${focus ? '?focus=1' : ''}`)} />
  ) : null;

  const renderSection = (sec: HabitSection, depth: number) => {
    const ownList = habitsBySection[sec.id] || [];
    const children = childrenByParent[sec.id] || [];
    // Hide a section entirely if it (and its children) have no visible habits.
    const childHabitsCount = children.reduce(
      (n, c) => n + (habitsBySection[c.id]?.length || 0),
      0
    );
    if (ownList.length === 0 && childHabitsCount === 0) return null;
    const isDefaultHeading = ['morning', 'afternoon', 'night', 'others'].includes(sec.id);
    const isCollapsed = !isDefaultHeading && collapsed[sec.id];
    return (
      <div
        key={sec.id}
        className="overflow-hidden"
        style={{ marginLeft: depth * 12 }}
      >
        {!isDefaultHeading && <Button variant="ghost"
          onClick={() => setCollapsed((c) => ({ ...c, [sec.id]: !c[sec.id] }))}
          className="w-full flex items-center justify-between px-4 py-3"
        >
          <span className="text-lg font-semibold text-foreground">{sec.name}</span>
          <div className="flex items-center gap-1 text-muted-foreground">
            <span className="text-sm">{ownList.length + childHabitsCount}</span>
            {isCollapsed ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </div>
        </Button>}
        {!isCollapsed && (
          <div>
            {renderGrid(ownList)}
            {children.map((child) => (
              <div key={child.id} className="border-t border-border/40 pl-3 py-2">
                <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground px-2 pb-1">
                  {child.name}
                </div>
                {renderGrid(habitsBySection[child.id] || [])}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="habits-page min-h-screen pb-32">
      <header className="habits-header">
        <SectionHeaderRow title={i18n.t("auto.habitTracker_dcc9c", "Habit Tracker")} actions={
          <div className="flex items-center gap-2"><div className="habit-streak" aria-label={i18n.t('retention.habitStreakCount', '{{count}} day habit streak', { count: Math.max(0, ...habits.map(h => h.currentStreak)) })}>
            <Flame className="h-6 w-6 text-primary" />
            <div><strong>{Math.max(0, ...habits.map(h => h.currentStreak))}</strong><span>{i18n.t('retention.habitStreak', 'habit streak')}</span></div>
          </div></div>
        } />
      </header>
      {/* Sections (with nested children) */}
      <div className="habits-content space-y-4">
        <HabitCalendarStrip days={weekDays} selectedDate={selectedDate} onSelectDate={setSelectedDate} />
        {rootSections.map((sec) => renderSection(sec, 0))}

        {visibleHabits.length === 0 && (
          <div className="bg-background rounded-2xl p-10 text-center text-muted-foreground">
            {i18n.t("auto.noHabitsYet_b6b15", "No habits yet.")}
          </div>
        )}
      </div>

      <FloatingAddButton
        onClick={() => { if (!requireCapacity('habits', habits.length)) return; navigate('/todo/habits/new'); }}
        aria-label={i18n.t("auto.addHabit_c43db", "Add habit")}
        title={i18n.t("auto.addHabit_c43db", "Add habit")}
      />

      <TodoBottomNavigation />
      {quantityTarget && <HabitQuantityDialog habit={habits.find(h => h.id === quantityTarget.habit.id) ?? quantityTarget.habit} date={quantityTarget.date}
        onClose={() => setQuantityTarget(undefined)} onConfirm={amount => { void toggleDay(quantityTarget.habit, quantityTarget.date, amount); }} />}

    </div>
  );
};

export default Habits;


