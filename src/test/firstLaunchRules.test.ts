import { describe, expect, it } from 'vitest';
import { needsFocusOnboarding, recurringPaywallDue } from '@/lib/firstLaunchRules';
const start = Date.parse('2026-12-29T00:40:00Z');
describe('First launch account rules', () => {
  it('new account proceeds to focus after welcome sign-in', () => {
    expect(needsFocusOnboarding({ id: 'new', created_at: '2026-12-29T00:40:01Z' }, { step: 'auth', startedAt: start })).toBe(true);
  });
  it('existing account skips onboarding even after welcome sign-in', () => {
    expect(needsFocusOnboarding({ id: 'old', created_at: '2025-01-01T00:00:00Z' }, { step: 'auth', startedAt: start })).toBe(false);
  });
  it('returning signed-in account without a pending welcome skips onboarding', () => {
    expect(needsFocusOnboarding({ id: 'old', created_at: '2025-01-01T00:00:00Z' }, null)).toBe(false);
  });
  it('interrupted focus only resumes for the same account', () => {
    expect(needsFocusOnboarding({ id: 'new' }, { step: 'focus', accountId: 'new' })).toBe(true);
    expect(needsFocusOnboarding({ id: 'other' }, { step: 'focus', accountId: 'new' })).toBe(false);
  });
  it('completed onboarding never repeats', () => {
    expect(needsFocusOnboarding({ id: 'new', created_at: '2026-12-29T00:40:01Z' }, { step: 'done', startedAt: start })).toBe(false);
  });
  it('never shows a first-launch paywall without a previous prompt baseline', () => {
    expect(recurringPaywallDue(0, start)).toBe(false);
  });
  it('keeps the existing six-day recurring paywall interval', () => {
    expect(recurringPaywallDue(start, start + 6 * 86400000)).toBe(true);
    expect(recurringPaywallDue(start, start + 5 * 86400000)).toBe(false);
  });
});
