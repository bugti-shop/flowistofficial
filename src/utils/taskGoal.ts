import type { TodoItem } from '@/types/note';
import { z } from 'zod';

export const taskGoalSchema = z.object({
  current: z.number().finite().nonnegative(), target: z.number().finite().positive(),
  unit: z.string().trim().min(1).max(40).optional(), period: z.literal('daily').optional(),
  checking: z.enum(['auto', 'manual', 'complete']).optional(), increment: z.number().finite().positive().optional(),
});

export const TASK_GOAL_UNITS = ['Count', 'Cup', 'Glass', 'Liter', 'Milliliter', 'Minute', 'Hour', 'Kilometer', 'Meter', 'Mile', 'Step', 'Page', 'Book', 'Rep', 'Push-up', 'Lap'];

export function validateTaskGoal(goal: unknown): TodoItem['goal'] {
  const result = taskGoalSchema.safeParse(goal);
  if (!result.success || typeof result.data.current !== 'number' || typeof result.data.target !== 'number') return undefined;
  return { ...result.data, current: result.data.current, target: result.data.target };
}

export function normalizeTaskGoal(current: number, target: number): TodoItem['goal'] {
  return validateTaskGoal({ current, target });
}

/** Only explicit known units or goal/custom-unit syntax count; relative reminders are left untouched. */
export function parseTaskGoal(input: string): { goal: NonNullable<TodoItem['goal']>; text: string; quantity: string } | undefined {
  const units = 'dafa|times?|counts?|cups?|glass(?:es)?|liters?|litres?|ml|milliliters?|millilitres?|minutes?|mins?|hours?|hrs?|kms?|kilometers?|kilometres?|meters?|metres?|miles?|steps?|pages?|books?|reps?|push[ -]?ups?|laps?';
  const amount = '(\\d+(?:\\.\\d+)?)';
  const daily = '(?:daily|every\\s+day|per\\s+day)';
  const patterns = [
    new RegExp(`\\b${daily}\\s+${amount}\\s*(${units})\\b`, 'i'),
    new RegExp(`\\b${amount}\\s*(${units})\\s+${daily}\\b`, 'i'),
    new RegExp(`\\b(?:goal\\s*:?\\s*)?${amount}\\s*(${units})\\b`, 'i'),
    /\bgoal\s*:?\s*(\d+(?:\.\d+)?)\s+(?:custom\s+unit\s*:?\s*)?["“]([^"”]{1,40})["”]/i,
    /\bgoal\s*:?\s*(\d+(?:\.\d+)?)\s+custom\s+unit\s*:?\s*([a-z][a-z -]{0,39})$/i,
  ];
  for (const pattern of patterns) {
    const match = input.match(pattern);
    if (!match) continue;
    const before = input.slice(0, match.index).trimEnd();
    if (/(?:\bin|\bafter|~|effort:|est:)\s*$/i.test(before)) continue;
    const rawUnit = match[2].trim();
    const unit = /^(dafa|times?|counts?)$/i.test(rawUnit) ? 'Count'
      : /^cups?$/i.test(rawUnit) ? 'Cup' : /^glass/i.test(rawUnit) ? 'Glass' : /^lit/i.test(rawUnit) ? 'Liter'
      : /^(ml|millilit)/i.test(rawUnit) ? 'Milliliter'
      : /^min/i.test(rawUnit) ? 'Minute' : /^(hour|hr)/i.test(rawUnit) ? 'Hour'
      : /^(km|kilomet)/i.test(rawUnit) ? 'Kilometer' : /^met/i.test(rawUnit) ? 'Meter'
      : /^mile/i.test(rawUnit) ? 'Mile' : /^step/i.test(rawUnit) ? 'Step'
      : /^page/i.test(rawUnit) ? 'Page' : /^book/i.test(rawUnit) ? 'Book'
      : /^rep/i.test(rawUnit) ? 'Rep' : /^push/i.test(rawUnit) ? 'Push-up' : /^lap/i.test(rawUnit) ? 'Lap' : rawUnit;
    const goal = validateTaskGoal({ current: 0, target: Number(match[1]), unit, checking: 'auto', increment: 1,
      ...(/\b(?:daily|every\s+day|per\s+day)\b/i.test(input) ? { period: 'daily' } : {}) });
    if (!goal) return undefined;
    // Keep recurrence words for the existing repeat parser.
    const recurrence = match[0].match(/\b(?:daily|every\s+day|per\s+day)\b/i)?.[0];
    const quantity = patterns.indexOf(pattern) < 3
      ? match[0].slice(match[0].indexOf(match[1]), match[0].indexOf(rawUnit) + rawUnit.length)
      : `${match[1]} ${rawUnit}`;
    return { goal, quantity, text: input.replace(match[0], `${recurrence === 'per day' ? 'daily' : recurrence ?? ''} ${quantity}`).replace(/\s+/g, ' ').trim() };
  }
  return undefined;
}

export function taskGoalProgress(goal: NonNullable<TodoItem['goal']>): number {
  return Math.min(1, Math.max(0, goal.current / goal.target));
}

export function recordTaskGoal(goal: NonNullable<TodoItem['goal']>, amount?: number): TodoItem['goal'] {
  const current = goal.checking === 'complete' ? goal.target : goal.current + (amount ?? goal.increment ?? 1);
  return validateTaskGoal({ ...goal, current });
}

/** Explicit user-entered quantities always win over automatic checking modes. */
export function recordTaskGoalQuantity(goal: NonNullable<TodoItem['goal']>, amount: number): TodoItem['goal'] {
  if (!Number.isFinite(amount) || amount <= 0) return undefined;
  return validateTaskGoal({ ...goal, current: goal.current + amount });
}