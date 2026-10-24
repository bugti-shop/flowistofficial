import { describe, expect, it } from 'vitest';
import { HABIT_EXAMPLES, nextHabitExample } from '@/utils/habitExamples';
import { parseHabitInput } from '@/utils/habitInputRules';
import { detectHabitEmoji } from '@/utils/habitGoal';
import { SHORT_GOAL_EXAMPLES } from '@/utils/shortGoalExamples';

describe('supplied numeric habit rules', () => {
  for (const example of [...HABIT_EXAMPLES, ...SHORT_GOAL_EXAMPLES]) {
    it(`detects ${example.text}`, () => {
      const result = parseHabitInput(example.text);
      expect(result.frequency).toBe(example.frequency);
      expect(detectHabitEmoji(example.text)).toBe(example.emoji);
      expect(detectHabitEmoji(example.text, '⭐')).toBe('⭐');
      if (example.avoid) { expect(result.avoid).toBe(true); expect(result.goal).toBeUndefined(); }
      else expect(result.goal).toMatchObject({ target: example.target, unit: example.unit });
    });
  }
  it('detects every two weeks as a 14-day interval', () => {
    expect(parseHabitInput('Schedule 1 dedicated date night, social outing every two weeks.').intervalDays).toBe(14);
  });
  it('detects five exercise days per week separately from the 30-minute goal', () => {
    expect(parseHabitInput('Exercise for 30 minutes 5 days a week.')).toMatchObject({ weeklyCount: 5, goal: { target: 30, unit: 'Minute' } });
  });
  it('retains sixty originals and rotates through all fifty new titles, even longer ones', () => {
    expect(HABIT_EXAMPLES).toHaveLength(60);
    expect(SHORT_GOAL_EXAMPLES).toHaveLength(50);
    const hints = Array.from({ length: 110 }, () => nextHabitExample(240).text);
    for (const example of SHORT_GOAL_EXAMPLES) expect(hints).toContain(example.text);
    expect(hints[0]).not.toBe(hints[1]);
    expect(hints).not.toContain('Stand up for 5 minutes every hour of desk work.');
  });
});