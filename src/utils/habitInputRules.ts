import { findHabitExample } from './habitExamples';
import { parseTaskGoal, validateTaskGoal } from './taskGoal';
import type { HabitFrequencyType } from '@/types/habit';

export function parseHabitInput(text: string) {
  const example = findHabitExample(text);
  const interval = text.match(/\bevery\s+(two|\d+)\s+weeks?\b/i);
  const frequency: HabitFrequencyType = example?.frequency ?? (interval ? 'interval'
    : /\b(yearly|every year|annually)\b/i.test(text) ? 'yearly'
    : /\b(monthly|(?:every|per|each|a) month)\b/i.test(text) ? 'monthly'
    : /\b(weekly|(?:every|per|each|a) week|every (?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday))\b/i.test(text) ? 'weekly' : 'daily');
  const weeklyCount = example?.weeklyCount ?? (Number(text.match(/\b([1-7])\s+days?\s+(?:a|per)\s+week\b/i)?.[1]) || undefined);
  const weekday = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].findIndex(day => new RegExp(`\\bevery ${day}\\b`, 'i').test(text));
  const avoid = example?.avoid ?? /\b(limit|under|at most|no more than|0\s+(?:dollars|dirty|sugary|unread))\b/i.test(text);
  const raw = example && !avoid ? validateTaskGoal({ current: 0, target: example.target, unit: example.unit, checking: 'auto', increment: 1 }) : parseTaskGoal(text)?.goal;
  return { frequency, weeklyCount, weeklyDays: weekday < 0 ? undefined : [weekday],
    intervalDays: example?.intervalDays ?? (interval ? (interval[1].toLowerCase() === 'two' ? 2 : Number(interval[1])) * 7 : undefined),
    avoid, goal: avoid ? undefined : raw ? { ...raw, period: frequency === 'daily' ? 'daily' as const : undefined } : undefined };
}