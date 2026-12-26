import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import type { Habit } from '@/types/habit';
import { HabitInputSheet } from './HabitInputSheet';
import { HabitQuantityDialog } from './HabitQuantityDialog';
import { loadHabits, saveHabit, deleteHabit } from '@/utils/habitStorage';
import { scheduleHabitReminder } from '@/utils/habitReminders';
import { habitQuantityGoal, setHabitQuantity } from '@/utils/habitGoal';
import { toggleHabitWeekDay } from '@/utils/habitWeek';
import { useSubscription } from '@/contexts/SubscriptionContext';
import { isValid, parseISO } from 'date-fns';
import Habits from '@/pages/todo/Habits';

export function HabitSheetPage({ detail = false }: { detail?: boolean }) {
  useTranslation();
  const { id } = useParams();
  const [params] = useSearchParams();
  const editId = id || params.get('id');
  const location = useLocation();
  const navigate = useNavigate();
  const { requireCapacity } = useSubscription();
  const [habit, setHabit] = useState<Habit>();
  const [ready, setReady] = useState(!editId);
  const [quantity, setQuantity] = useState(params.get('quantity') === '1');
  const [checkDate] = useState(() => {
    const parsedDate = parseISO(params.get('date') || '');
    return isValid(parsedDate) ? parsedDate : new Date();
  });
  const [busy, setBusy] = useState(false);
  const close = () => navigate(-1);
  useEffect(() => {
    if (!editId) return;
    let active = true;
    const read = async () => {
      const found = (await loadHabits()).find(h => h.id === editId);
      if (!active) return;
      if (!found) { navigate('/todo/habits', { replace: true }); return; }
      setHabit(found); setReady(true);
    };
    void read();
    window.addEventListener('habitsUpdated', read);
    return () => { active = false; window.removeEventListener('habitsUpdated', read); };
  }, [editId, navigate]);
  const save = async (value: Habit) => {
    try {
      const all = await loadHabits();
      const previous = all.find(h => h.id === value.id);
      if (!previous && !requireCapacity('habits', all.filter(h => !h.isArchived).length)) return false;
      // Editing settings must not overwrite check-ins made while the sheet was open.
      const next = previous ? { ...value, completions: previous.completions, currentStreak: previous.currentStreak, bestStreak: previous.bestStreak } : value;
      await saveHabit(next);
      void scheduleHabitReminder(next).catch(() => toast.error(i18n.t("auto.couldNotSetReminder_b8568", "Could not set reminder")));
      return true;
    } catch { toast.error(i18n.t("auto.couldNotSaveHabitPlease_63a70", "Could not save habit. Please try again.")); return false; }
  };
  const record = async (amount?: number) => {
    if (!habit || busy) return;
    setBusy(true);
    try {
      const fresh = (await loadHabits()).find(h => h.id === habit.id);
      if (!fresh) return;
      const updated = amount === undefined ? toggleHabitWeekDay(fresh, checkDate) : setHabitQuantity(fresh, checkDate, amount);
      if (!updated) return;
      await saveHabit(updated); setHabit(updated);
    } catch { toast.error(i18n.t("auto.couldNotSaveCheckIn_bbca4", "Could not save check-in. Please try again.")); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!habit || busy) return;
    if (!window.confirm('Delete this habit?')) return;
    setBusy(true);
    try {
      await deleteHabit(habit.id);
      toast.success(`${habit.emoji || '✨'} ${habit.name} — deleted`);
      close();
    } catch { toast.error(i18n.t("auto.couldNotDeleteHabitPlease_cd9c9", "Could not delete habit. Please try again.")); setBusy(false); }
  };
  if (!ready) return null;
  return <>
    {!document.body.classList.contains('quick-add-overlay') && <Habits />}
    <HabitInputSheet key={habit?.id ?? 'new'} habit={habit} detail={detail} prefill={location.state as { name?: string; emoji?: string } | undefined}
      onClose={close} onSave={save} checkDisabled={busy} onDelete={habit ? () => { void remove(); } : undefined}
      onCheck={habit ? () => { if (habitQuantityGoal(habit, new Date())) setQuantity(true); else void record(); } : undefined} />
    {habit && quantity && <HabitQuantityDialog habit={habit} date={checkDate} onClose={() => setQuantity(false)} onConfirm={amount => { void record(amount); }} />}
  </>;
}