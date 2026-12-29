import { describe, expect, it } from 'vitest';
import { onboardingReminderLine } from '@/lib/onboardingResult';

const same = (text: string) => text;
const fmt = (date: Date, pattern: string) => (pattern === 'p' ? `${date.getHours()}:00` : `d${date.getDate()}`);
const now = new Date(2026, 11, 29, 10, 0);

describe('Onboarding notification sentence', () => {
  it('names the task the person added', () => {
    expect(onboardingReminderLine('Call dentist', undefined, now, same, fmt)).toBe('I’ll remind you about “Call dentist”.');
  });
  it('adds the time when one was set', () => {
    expect(onboardingReminderLine('Call dentist', new Date(2026, 11, 30, 16, 0), now, same, fmt)).toBe('I’ll remind you about “Call dentist” tomorrow at 16:00.');
    expect(onboardingReminderLine('Call dentist', new Date(2026, 11, 29, 16, 0), now, same, fmt)).toBe('I’ll remind you about “Call dentist” today at 16:00.');
    expect(onboardingReminderLine('Call dentist', new Date(2027, 0, 3, 16, 0), now, same, fmt)).toBe('I’ll remind you about “Call dentist” on d3 at 16:00.');
  });
  it('ignores a time that already passed', () => {
    expect(onboardingReminderLine('Call dentist', new Date(2026, 11, 29, 9, 0), now, same, fmt)).toBe('I’ll remind you about “Call dentist”.');
  });
  it('talks about tasks in general when none was added', () => {
    expect(onboardingReminderLine('', undefined, now, same, fmt)).toBe('I’ll remind you about your tasks so you never miss one!');
  });
});
