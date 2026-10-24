import { describe, it, expect, vi } from 'vitest';
vi.mock('@/utils/settingsStorage', () => ({ getSetting: vi.fn(), setSetting: vi.fn() }));
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => false, getPlatform: () => 'web' } }));
import { canShowForMilestone, isReminderDue, openPlayStoreReview } from '@/utils/smartReviewPrompt';

const base = { lastPromptDate: null, totalPrompts: 0, hasRated: false, dismissCount: 0, lastDismissDate: null };
const now = Date.parse('2026-10-14T12:00:00Z');
const day = 86400000;

describe('review prompt timing', () => {
  it('opens the Flowist Google Play review listing from the web', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    await openPlayStoreReview();
    expect(open).toHaveBeenCalledWith('https://play.google.com/store/apps/details?id=nota.npd.com&showAllReviews=true', '_blank', 'noopener,noreferrer');
    open.mockRestore();
  });
  it('asks on a 7-day streak, not on 3-day', () => {
    expect(canShowForMilestone(base, 7, now)).toBe(true);
    expect(canShowForMilestone(base, 3, now)).toBe(false);
  });
  it('remind later: not due before 3 days, due after', () => {
    const d = { ...base, remindAt: new Date(now + 3 * day).toISOString() };
    expect(isReminderDue(d, now + 2 * day)).toBe(false);
    expect(isReminderDue(d, now + 3 * day)).toBe(true);
    expect(canShowForMilestone(d, 7, now)).toBe(false);
  });
  it("don't ask again blocks everything", () => {
    const d = { ...base, optedOut: true, remindAt: new Date(now - day).toISOString() };
    expect(canShowForMilestone(d, 30, now)).toBe(false);
    expect(isReminderDue(d, now)).toBe(false);
  });
  it('never asks again after rating', () => {
    expect(canShowForMilestone({ ...base, hasRated: true }, 7, now)).toBe(false);
  });
});
