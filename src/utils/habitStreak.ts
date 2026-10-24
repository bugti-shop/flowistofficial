import { differenceInCalendarDays, format, isValid, parseISO, startOfDay, startOfWeek, subDays } from 'date-fns';
import type { Habit } from '@/types/habit';
import { isHabitPausedOn } from '@/utils/habitPause';
import { calendarHabitDate } from '@/utils/habitCalendarRepeat';

/** Historical cadence is anchored, never shifted by the latest completion or cached streak. */
export function habitStreak(habit: Habit, now = new Date()): { current: number; best: number } {
  const today = startOfDay(now);
  const records = habit.completions.filter(c => c.completed || c.status === 'done' ||
    (habit.goalType === 'amount' && (habit.goalAmount ?? 0) > 0 && (c.amount ?? 0) >= (habit.goalAmount ?? Infinity)));
  const completed = new Set(records.filter(c => c.date <= format(today, 'yyyy-MM-dd')).map(c => c.date));
  const parsed = parseISO(habit.startDate || habit.createdAt);
  const earliest = records.map(c => c.date).sort()[0];
  const anchor = isValid(parsed) ? startOfDay(parsed) : earliest ? parseISO(earliest) : today;
  const lower = earliest && parseISO(earliest) < anchor ? parseISO(earliest) : anchor;
  const frozen = new Set(habit.freezeState?.frozenDates ?? []);
  let current = 0;
  if (habit.frequency === 'weekly' && habit.weeklyCount) {
    let end = today;
    let first = true;
    while (end >= lower) {
      const start = startOfWeek(end, { weekStartsOn: 1 });
      const count = [...completed].filter(key => key >= format(start, 'yyyy-MM-dd') && key <= format(end, 'yyyy-MM-dd')).length;
      if (count >= habit.weeklyCount || first) current += count;
      else if (!first) break;
      end = subDays(start, 1); first = false;
    }
  } else {
    for (let day = today; day >= lower; day = subDays(day, 1)) {
      const key = format(day, 'yyyy-MM-dd');
      if (isHabitPausedOn(habit, day)) continue;
      const due = habit.frequency === 'daily' ||
        (habit.frequency === 'weekly' && (!habit.weeklyDays?.length || habit.weeklyDays.includes(day.getDay()))) ||
        ((habit.frequency === 'monthly' || habit.frequency === 'yearly') && format(calendarHabitDate(habit, day), 'yyyy-MM-dd') === key) ||
        (habit.frequency === 'interval' && differenceInCalendarDays(day, anchor) % Math.max(1, habit.intervalDays ?? 1) === 0);
      if (!due && !completed.has(key)) continue;
      if (completed.has(key)) current++;
      else if (key === format(today, 'yyyy-MM-dd') || frozen.has(key)) continue;
      else break;
    }
  }
  return { current, best: Math.max(current, habit.bestStreak || 0) };
}