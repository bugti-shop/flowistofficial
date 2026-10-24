import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseNaturalLanguageTask } from '@/utils/naturalLanguageParser';
import { formatTaskPlaceholder, placeholderNeedsExtraLine, randomTaskPlaceholder, TASK_PLACEHOLDERS } from '@/utils/randomTaskPlaceholder';
import { SCHEDULED_GOAL_HINTS } from '@/utils/shortGoalExamples';

describe('inline task scheduling', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 9, 9, 10)); });
  afterEach(() => vi.useRealTimers());

  it.each([
    ['Wake up daily at 7am', 'Wake up', 9, 7, 'daily', undefined],
    ['Drink water every morning', 'Drink water', 9, 9, 'daily', undefined],
    ['Study daily at 5pm p2', 'Study', 9, 17, 'daily', 'medium'],
    ['Pay rent by Friday p3', 'Pay rent', 16, 0, undefined, 'low'],
    ['Call mom tonight', 'Call mom', 9, 21, undefined, undefined],
    ['Clean room tomorrow', 'Clean room', 10, 0, undefined, undefined],
    ['Buy groceries this weekend', 'Buy groceries', 10, 0, undefined, undefined],
    ['Visit grandparents on Sunday', 'Visit grandparents', 11, 0, undefined, undefined],
    ['Plan family dinner for Sunday', 'Plan family dinner', 11, 0, undefined, undefined],
    ['Reply to emails by 2pm', 'Reply to emails', 9, 14, undefined, undefined],
    ['Trim beard tomorrow morning', 'Trim beard', 10, 9, undefined, undefined],
    ['Call bank tomorrow at 11am', 'Call bank', 10, 11, undefined, undefined],
    ['Renew ID card by next week p3', 'Renew ID card', 16, 0, undefined, 'low'],
    ['Send birthday wishes at midnight', 'Send birthday wishes', 9, 0, undefined, undefined],
    ['Clean kitchen after dinner', 'Clean kitchen', 9, 20, undefined, undefined],
    ['Charge phone before bed', 'Charge phone', 9, 22, undefined, undefined],
    ['Read before bed every night', 'Read', 9, 22, 'daily', undefined],
    ['Plan weekly budget every Sunday', 'Plan weekly budget', 11, 0, 'custom', undefined],
    ['Clean shoes before Monday', 'Clean shoes', 12, 0, undefined, undefined],
    ['Clean car this Sunday', 'Clean car', 11, 0, undefined, undefined],
    ['Book salon appointment this week', 'Book salon appointment', 11, 0, undefined, undefined],
  ])('%s saves clean title and scheduling fields', (input, title, day, hour, repeat, priority) => {
    const result = parseNaturalLanguageTask(String(input));
    expect(result.text).toBe(title);
    expect(result.dueDate?.getDate()).toBe(day);
    expect(result.dueDate?.getHours()).toBe(hour);
    expect(result.repeatType).toBe(repeat);
    expect(result.priority).toBe(priority);
  });

  it('P1 sets high priority without becoming title text', () => {
    expect(parseNaturalLanguageTask('Research Flight Tickets P1')).toMatchObject({ text: 'Research Flight Tickets', priority: 'high' });
  });
  it('10k steps keeps the original title spelling and creates a 10000-step goal', () => {
    expect(parseNaturalLanguageTask('Complete 10k steps tomorrow remind me at 9am p1')).toMatchObject({
      text: 'Complete 10k steps', goal: { target: 10000, unit: 'Step' }, priority: 'high',
    });
  });
  it('all fifty new task hints include scheduling, reminder time and one of the three priorities', () => {
    expect(SCHEDULED_GOAL_HINTS).toHaveLength(50);
    for (const [index, hint] of SCHEDULED_GOAL_HINTS.entries()) {
      const parsed = parseNaturalLanguageTask(hint);
      expect(parsed.dueDate).toBeDefined();
      expect(parsed.reminderTime?.getHours()).toBe([9, 18, 20][index % 3]);
      expect(parsed.priority).toBe(['high', 'medium', 'low'][index % 3]);
    }
  });
  it('P4 explicitly selects no priority', () => {
    expect(parseNaturalLanguageTask('Write research article p4')).toMatchObject({ text: 'Write research article', priority: 'none' });
  });
  it('keeps contextual event phrases with no defined clock time', () => {
    expect(parseNaturalLanguageTask('Check grocery list before shopping').text).toBe('Check grocery list before shopping');
    expect(parseNaturalLanguageTask('Buy snacks for movie night').text).toBe('Buy snacks for movie night');
  });
  it('repeat daily is metadata, not task title text', () => {
    expect(parseNaturalLanguageTask('Walk repeat daily at 7pm')).toMatchObject({ text: 'Walk', repeatType: 'daily' });
  });
  it('rotates to a different supplied example even with the same random draw', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const first = randomTaskPlaceholder();
    const next = randomTaskPlaceholder(first);
    expect(next).not.toBe(first);
    expect(TASK_PLACEHOLDERS).toContain(next);
    vi.restoreAllMocks();
  });
  it('labels the rotating example as an e.g. hint', () => {
    expect(formatTaskPlaceholder('Buy milk')).toBe('e.g. Buy milk');
  });
  it('gives a long rotating example its own second composer line', () => {
    expect(placeholderNeedsExtraLine(formatTaskPlaceholder('Read before bed every night'))).toBe(false);
    expect(placeholderNeedsExtraLine(formatTaskPlaceholder('Prepare dinner for family at 7pm'))).toBe(true);
  });
});