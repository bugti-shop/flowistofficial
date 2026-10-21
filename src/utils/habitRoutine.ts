import { addDays, format } from 'date-fns';
import type { Habit, HabitTimeOfDay } from '@/types/habit';

export type RoutineFilter = 'all' | Exclude<HabitTimeOfDay, 'anytime'>;

/** Morning 5–12, Afternoon 12–17, Evening 17–5. */
export const routineForHour = (hour: number): RoutineFilter =>
  hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 17 ? 'afternoon' : 'evening';

/** Anytime / unset habits appear in every routine bucket. */
export const habitInRoutine = (habit: Habit, filter: RoutineFilter): boolean =>
  filter === 'all' || !habit.timeOfDay || habit.timeOfDay === 'anytime' || habit.timeOfDay === filter;

export const isCounterHabit = (h: Habit): boolean =>
  h.goalType === 'amount' && (h.goalAmount ?? 0) > 0;

/** Focus duration in minutes: explicit field, a minutes counter goal, or "30 min" in the name. */
export const habitFocusMinutes = (h: Habit): number | null => {
  if (h.focusMinutes && h.focusMinutes > 0) return h.focusMinutes;
  if (isCounterHabit(h) && /^(min|mins|minute|minutes)$/i.test((h.goalUnit || '').trim())) {
    return h.goalAmount!;
  }
  const m = h.name.match(/(\d{1,3})\s*(?:min|mins|minute|minutes)\b/i);
  if (m) {
    const n = Number(m[1]);
    if (n > 0 && n <= 240) return n;
  }
  return null;
};

export type HeatDot = {
  date: string;
  state: 'done' | 'partial' | 'skipped' | 'missed';
  /** 0.25 | 0.5 | 0.75 | 1 for done/partial dots. */
  level: number;
  amount?: number;
};

const quantize = (ratio: number) => (ratio >= 1 ? 1 : ratio >= 0.75 ? 0.75 : ratio >= 0.5 ? 0.5 : 0.25);

/** Last `days` days, oldest first, today at the end. */
export const habitHeatmap = (h: Habit, today: Date = new Date(), days = 14): HeatDot[] => {
  const byDate = new Map(h.completions.map((c) => [c.date, c]));
  const frozen = new Set(h.freezeState?.frozenDates ?? []);
  const counter = isCounterHabit(h);
  return Array.from({ length: days }, (_, i) => {
    const date = format(addDays(today, i - (days - 1)), 'yyyy-MM-dd');
    const rec = byDate.get(date);
    if (rec?.completed || rec?.status === 'done') {
      return { date, state: 'done', level: 1, amount: rec.amount };
    }
    if (rec?.status === 'skipped' || frozen.has(date)) return { date, state: 'skipped', level: 0 };
    if (counter && (rec?.amount ?? 0) > 0) {
      return { date, state: 'partial', level: quantize(rec!.amount! / h.goalAmount!), amount: rec!.amount };
    }
    return { date, state: 'missed', level: 0 };
  });
};
