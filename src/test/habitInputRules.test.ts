import { describe, expect, it } from 'vitest';
import { HABIT_EXAMPLES, nextHabitExample } from '@/utils/habitExamples';
import { parseHabitInput } from '@/utils/habitInputRules';
import { detectHabitEmoji } from '@/utils/habitGoal';

describe('supplied numeric habit rules', () => {
  for (const example of HABIT_EXAMPLES) {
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
  it('retains sixty NLP examples while selecting only narrow single-line hints', () => {
    expect(HABIT_EXAMPLES).toHaveLength(60);
    const hints = Array.from({ length: 60 }, () => nextHabitExample(240).text);
    expect(hints.every(text => text.length * 8.5 + 32 <= 240)).toBe(true);
    expect(hints).not.toContain('Stand up for 5 minutes every hour of desk work.');
  });
});