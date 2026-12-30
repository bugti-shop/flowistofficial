import { describe, expect, it } from 'vitest';
import { formatFocusTotal, greetingKey, isChartEmpty, isStreakMilestoneUnlocked, nextCertificateGoal, nextStreakDay, showStreakShareCard, STREAK_MILESTONE_DAYS, streakDayWord, streakMilestonePercent, summarizeMonth } from '@/lib/retention';
import { isFreeFeature } from '@/utils/freeFeatures';

describe('first days in the app', () => {
  it('hides the share card until there is at least a 1-day streak', () => {
    expect([0, 1, 7].map(showStreakShareCard)).toEqual([false, true, true]);
  });
  it('says "1 day" and "7 days"', () => {
    expect([1, 7].map(streakDayWord)).toEqual(['day', 'days']);
  });
  it('invites a new person to Day 1 and a 2-day streak to Day 3', () => {
    expect(nextStreakDay(0)).toBe(1);
    expect(nextStreakDay(2)).toBe(3);
  });
  it('greets by time of day', () => {
    expect([7, 13, 21, 2].map(greetingKey)).toEqual(['goodMorning', 'goodAfternoon', 'goodEvening', 'goodEvening']);
  });
  it('treats a chart with nothing completed as empty', () => {
    expect(isChartEmpty([0, 0, 0])).toBe(true);
    expect(isChartEmpty([0, 2, 0])).toBe(false);
  });
  it('names the first certificate still to earn', () => {
    const goals = [{ tasks: 0, days: 0 }, { tasks: 10, days: 3 }, { tasks: 50, days: 7 }];
    expect(nextCertificateGoal(goals, 0, 0)).toEqual({ tasks: 10, days: 3 });
    expect(nextCertificateGoal(goals, 12, 3)).toEqual({ tasks: 50, days: 7 });
    expect(nextCertificateGoal(goals, 60, 9)).toBeUndefined();
  });
  it('unlocks the 30, 60 and 90-day certificates from the activity streak alone', () => {
    expect(STREAK_MILESTONE_DAYS).toEqual([30, 60, 90]);
    for (const days of STREAK_MILESTONE_DAYS) {
      expect(isStreakMilestoneUnlocked(days, days - 1)).toBe(false);
      expect(isStreakMilestoneUnlocked(days, days)).toBe(true);
      expect(streakMilestonePercent(days, days / 2)).toBe(50);
      expect(streakMilestonePercent(days, days + 10)).toBe(100);
    }
  });
  it('uses a streak-only next-certificate goal without inventing a task target', () => {
    expect(nextCertificateGoal([{ tasks: 0, days: 30 }], 0, 29)).toEqual({ tasks: 0, days: 30 });
    expect(nextCertificateGoal([{ tasks: 0, days: 30 }], 0, 30)).toBeUndefined();
  });
  it('sums only this month in the monthly summary', () => {
    const now = new Date(2026, 11, 30);
    const summary = summarizeMonth(
      [{ completed: true, completedAt: new Date(2026, 11, 2) }, { completed: true, completedAt: new Date(2026, 10, 30) }, { completed: false, completedAt: new Date(2026, 11, 3) }],
      [{ completions: [{ completed: true, date: '2026-12-05' }, { completed: true, date: '2026-11-05' }] }],
      [{ type: 'focus', completedAt: new Date(2026, 11, 4).getTime(), durationSec: 1500 }, { type: 'break', completedAt: new Date(2026, 11, 4).getTime(), durationSec: 300 }],
      now,
    );
    expect(summary).toEqual({ tasks: 1, habits: 1, focusSec: 1500 });
    expect(formatFocusTotal(1500)).toBe('25m');
    expect(formatFocusTotal(7500)).toBe('2h 5m');
  });
});

describe('Focus tree access', () => {
  it('is free for everyone', () => expect(isFreeFeature('focus_garden')).toBe(true));
});
