import type { Habit } from '@/types/habit';

/** Display-only extraction: never changes a saved goal or completion behavior. */
export const habitPresentation = (habit: Pick<Habit, 'name' | 'frequency' | 'weeklyCount' | 'intervalDays' | 'goalType' | 'goalAmount' | 'goalUnit'>) => {
  let title = habit.name.trim();
  const amount = title.match(/\b(\d+(?:\.\d+)?)\s*(glasses?|cups?|lit(?:er|re)s?|ml|pages?|books?|minutes?|mins?|hours?|km|kms|kilomet(?:er|re)s?|miles?|steps?|push[ -]?ups?|reps?|times?)\b/i);
  const cadence = title.match(/\b(every day|each day|a day|per day|daily|every week|weekly|\d+\s*(?:days?|times?)\s*(?:a|per)\s*week)\b/i);
  if (amount) title = title.replace(amount[0], '').replace(/\bof\s+(?=\w)/i, '');
  if (cadence) title = title.replace(cadence[0], '');
  title = title.replace(/\s+/g, ' ').replace(/[\s,;.-]+$/, '').trim() || habit.name;
  let goal = '';
  const quantity = amount ? `${amount[1]} ${amount[2].toLowerCase()}`
    : habit.goalType === 'amount' && habit.goalAmount ? `${habit.goalAmount} ${habit.goalUnit || 'times'}` : '';
  const period = cadence && /week/i.test(cadence[0]) ? 'a week' : 'a day';
  if (quantity) goal = `Aim for ${quantity} ${period}`;
  else if (cadence) goal = /week/i.test(cadence[0]) ? cadence[0].replace(/^./, c => c.toUpperCase()) : 'Every day';
  else if (habit.frequency === 'weekly' && habit.weeklyCount) goal = `${habit.weeklyCount} days a week`;
  else if (habit.frequency === 'interval' && habit.intervalDays) goal = `Every ${habit.intervalDays} days`;
  else if (habit.frequency === 'daily') goal = 'Every day';
  return { title, goal };
};