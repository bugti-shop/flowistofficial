import { format, startOfWeek, startOfMonth, startOfYear, subDays } from 'date-fns';
import type { Habit } from '@/types/habit';
import type { TodoItem } from '@/types/note';
import { validateTaskGoal } from './taskGoal';
import { findHabitExample } from './habitExamples';

const recordedAmount = (habit: Habit, dateKey: string): number => {
  const record = habit.completions.find(c => c.date === dateKey);
  return record?.amount ?? (record?.completed ? habit.goalAmount ?? 0 : 0);
};

/** Ring progress follows the goal period first, then the habit's repeat frequency. */
const periodStart = (habit: Habit, date: Date): Date | undefined => {
  const period = habit.goalSettings?.period;
  if (period === 'daily') return date;
  if (period === 'total') return undefined; // all-time cumulative
  switch (habit.frequency) {
    case 'weekly': return startOfWeek(date, { weekStartsOn: 1 });
    case 'monthly': return startOfMonth(date);
    case 'yearly': return startOfYear(date);
    case 'interval': return subDays(date, Math.max(1, habit.intervalDays ?? 2) - 1);
    default: return date; // legacy daily habits stay per-day
  }
};

export function habitQuantityGoal(habit: Habit, date: Date): TodoItem['goal'] {
  if (habit.goalType !== 'amount') return undefined;
  const dateKey = format(date, 'yyyy-MM-dd');
  const start = periodStart(habit, date);
  const current = start
    ? habit.completions.reduce((sum, c) => (c.date >= format(start, 'yyyy-MM-dd') && c.date <= dateKey ? sum + recordedAmount(habit, c.date) : sum), 0)
    : habit.completions.reduce((sum, c) => sum + recordedAmount(habit, c.date), 0);
  return validateTaskGoal({ current, target: habit.goalAmount, unit: habit.goalUnit || 'Count', ...habit.goalSettings });
}

/** Confirmed absolute quantity replaces only this date, never another day's progress. */
export function setHabitQuantity(habit: Habit, date: Date, amount: number): Habit | undefined {
  if (!Number.isFinite(amount) || amount < 0 || !habitQuantityGoal(habit, date)) return undefined;
  const key = format(date, 'yyyy-MM-dd');
  const previous = habit.completions.find(c => c.date === key);
  const completed = amount >= (habit.goalAmount ?? 1);
  return { ...habit, completions: [...habit.completions.filter(c => c.date !== key),
    { date: key, amount, completed, status: completed ? 'done' : undefined, note: previous?.note }], updatedAt: new Date().toISOString() };
}

export function detectHabitEmoji(title: string, chosen?: string): string {
  if (chosen) return chosen;
  const explicit = title.match(/\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier}|\u200D\p{Extended_Pictographic})*/u)?.[0];
  if (explicit) return explicit;
  const example = findHabitExample(title);
  if (example) return example.emoji;
  const rules: [RegExp, string][] = [
    [/\b(water|drink|hydrate|pani|paani)\b/i, '💧'], [/\b(meditat\w*|yoga|mindful\w*)\b/i, '🧘'],
    [/\b(walk\w*|steps?|chalna)\b/i, '🚶'], [/\b(run\w*|jog\w*)\b/i, '🏃'],
    [/\b(read\w*|books?|pages?|parhna)\b/i, '📚'], [/\b(sleep\w*|bed|sona)\b/i, '🌙'],
    [/\b(workout|gym|exercise|push.?ups?|reps?)\b/i, '💪'], [/\b(cycl\w*|bike)\b/i, '🚴'],
    [/\b(swim\w*)\b/i, '🏊'], [/\b(fruit\w*|apple|eat|healthy)\b/i, '🍎'],
    [/\b(study|learn\w*|school)\b/i, '📘'], [/\b(write|journal\w*)\b/i, '✍️'],
    [/\b(pray\w*|namaz)\b/i, '🙏'], [/\b(clean\w*|tidy)\b/i, '🧹'], [/\b(call|phone)\b/i, '📞'],
  ];
  return rules.find(([pattern]) => pattern.test(title))?.[1] ?? '🌱';
}