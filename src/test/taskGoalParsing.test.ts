import { describe, it, expect } from 'vitest';
import { parseNaturalLanguageTask } from '@/utils/naturalLanguageParser';
import { validateTaskGoal, recordTaskGoal } from '@/utils/taskGoal';

describe('quantity goals from task input', () => {
  it('records auto increments, manual quantities and complete targets', () => {
    expect(recordTaskGoal({ current: 0, target: 10, checking: 'auto', increment: 2 })?.current).toBe(2);
    expect(recordTaskGoal({ current: 2, target: 10, checking: 'manual' }, 3)?.current).toBe(5);
    expect(recordTaskGoal({ current: 2, target: 10, checking: 'complete' })?.current).toBe(10);
  });
  it.each([1, 2, 3, 10])('detects daily %i dafa', n => {
    const parsed = parseNaturalLanguageTask(`Exercise daily ${n} dafa`);
    expect(parsed.goal).toMatchObject({ current: 0, target: n, unit: 'Count', period: 'daily' });
    expect(parsed.repeatType).toBe('daily');
    expect(parsed.text).toBe('Exercise');
  });
  it.each([['Walk 5km daily', 5, 'Kilometer'], ['Study daily 30 minutes', 30, 'Minute'], ['Work 2 hours', 2, 'Hour'], ['Read 10 pages daily', 10, 'Page']])('detects %s', (input, target, unit) => {
    expect(parseNaturalLanguageTask(String(input)).goal).toMatchObject({ target, unit });
  });
  it('detects an explicit custom unit', () => {
    expect(parseNaturalLanguageTask('Practice goal 20 "strokes"').goal).toMatchObject({ target: 20, unit: 'strokes' });
  });
  it('does not steal a relative reminder', () => {
    const result = parseNaturalLanguageTask('Remind me to call in 30 minutes');
    expect(result.goal).toBeUndefined();
    expect(result.dueDate).toBeInstanceOf(Date);
  });
  it('validates a manually selected custom unit and rejects invalid quantities', () => {
    expect(validateTaskGoal({ current: 0, target: 3, unit: 'laps' })).toEqual({ current: 0, target: 3, unit: 'laps' });
    expect(validateTaskGoal({ current: 0, target: 0, unit: 'laps' })).toBeUndefined();
    expect(validateTaskGoal({ current: 0, target: 3, unit: ' ' })).toBeUndefined();
  });
});