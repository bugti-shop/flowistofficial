import { describe, it, expect } from 'vitest';
import { parseNaturalLanguageTask, hasNaturalLanguagePatterns } from '@/utils/naturalLanguageParser';

describe('deadline natural-language parsing', () => {
  it('routes "deadline is 23 october" to the deadline, not the due date', () => {
    const parsed = parseNaturalLanguageTask('Submit report deadline is 23 october');
    expect(parsed.deadline).toBeDefined();
    expect(parsed.deadline!.getMonth()).toBe(9); // October
    expect(parsed.deadline!.getDate()).toBe(23);
    expect(parsed.dueDate).toBeUndefined();
  });

  it('defaults a date-only deadline to the end of that day', () => {
    const parsed = parseNaturalLanguageTask('Submit report deadline 23 october');
    expect(parsed.deadline!.getHours()).toBe(23);
    expect(parsed.deadline!.getMinutes()).toBe(59);
  });

  it('keeps an explicit deadline time', () => {
    const parsed = parseNaturalLanguageTask('Submit report deadline friday at 5pm');
    expect(parsed.deadline).toBeDefined();
    expect(parsed.deadline!.getHours()).toBe(17);
    expect(parsed.deadline!.getMinutes()).toBe(0);
  });

  it('strips the deadline phrase from the task text', () => {
    const parsed = parseNaturalLanguageTask('Submit report deadline is 23 october');
    expect(parsed.text.toLowerCase()).not.toContain('deadline');
    expect(parsed.text.toLowerCase()).not.toContain('october');
    expect(parsed.text).toContain('Submit report');
  });

  it('detects deadline as a natural-language pattern', () => {
    expect(hasNaturalLanguagePatterns('finish slides deadline monday')).toBe(true);
  });

  it('binds to the deadline keyword that is followed by a date', () => {
    const parsed = parseNaturalLanguageTask('Verify deadline task deadline is 23 october');
    expect(parsed.deadline).toBeDefined();
    expect(parsed.deadline!.getDate()).toBe(23);
    expect(parsed.text.toLowerCase()).not.toContain('october');
    expect(parsed.text.toLowerCase()).not.toContain('deadline is');
  });
});

describe('reminder natural-language parsing', () => {
  it('routes "remind me tomorrow at 5pm" to the reminder time', () => {
    const parsed = parseNaturalLanguageTask('Call Ahmed remind me tomorrow at 5pm');
    expect(parsed.reminderTime).toBeDefined();
    expect(parsed.reminderTime!.getHours()).toBe(17);
    expect(parsed.text.toLowerCase()).not.toContain('remind');
  });

  it('supports both deadline and reminder in one sentence', () => {
    const parsed = parseNaturalLanguageTask('Submit report deadline is 23 october remind me tomorrow at 9am');
    expect(parsed.deadline).toBeDefined();
    expect(parsed.deadline!.getDate()).toBe(23);
    expect(parsed.reminderTime).toBeDefined();
    expect(parsed.reminderTime!.getHours()).toBe(9);
  });
});
