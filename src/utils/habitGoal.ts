import { format } from 'date-fns';
import type { Habit } from '@/types/habit';
import type { TodoItem } from '@/types/note';
import { validateTaskGoal } from './taskGoal';

export function habitQuantityGoal(habit: Habit, date: Date): TodoItem['goal'] {
  if (habit.goalType !== 'amount') return undefined;
  const record = habit.completions.find(c => c.date === format(date, 'yyyy-MM-dd'));
  return validateTaskGoal({ current: record?.amount ?? (record?.completed ? habit.goalAmount : 0), target: habit.goalAmount,
    unit: habit.goalUnit || 'Count', ...habit.goalSettings });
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