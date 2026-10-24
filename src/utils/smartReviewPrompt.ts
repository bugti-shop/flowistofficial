/**
 * Smart Review Prompt — triggers an in-app review request at peak happiness moments.
 * Tracks prompt history to avoid annoying users.
 */

import { getSetting, setSetting } from './settingsStorage';
import { Capacitor } from '@capacitor/core';

const STORAGE_KEY = 'flowist_review_prompt';

interface ReviewPromptData {
  lastPromptDate: string | null;   // ISO date
  totalPrompts: number;
  hasRated: boolean;                // user tapped "Rate Now"
  dismissCount: number;
  lastDismissDate: string | null;
  remindAt?: string | null;         // user chose "Remind me later"
  optedOut?: boolean;               // user chose "Don't ask again"
}

export const REMIND_LATER_DAYS = 3;
const DAY_MS = 1000 * 60 * 60 * 24;

/** Pure rule: may we show the prompt for this milestone at `now`? */
export const canShowForMilestone = (data: ReviewPromptData, milestone: number, now = Date.now()): boolean => {
  if (milestone < 7) return false;
  if (data.hasRated || data.optedOut) return false;
  if (data.remindAt && new Date(data.remindAt).getTime() > now) return false;
  if (data.totalPrompts >= 3) return false;
  if (data.lastPromptDate && (now - new Date(data.lastPromptDate).getTime()) / DAY_MS < 30) return false;
  if (data.lastDismissDate && (now - new Date(data.lastDismissDate).getTime()) / DAY_MS < 7) return false;
  return true;
};

/** Pure rule: has a "Remind me later" reminder come due? */
export const isReminderDue = (data: ReviewPromptData, now = Date.now()): boolean =>
  !!data.remindAt && !data.hasRated && !data.optedOut && new Date(data.remindAt).getTime() <= now;

const getDefault = (): ReviewPromptData => ({
  lastPromptDate: null,
  totalPrompts: 0,
  hasRated: false,
  dismissCount: 0,
  lastDismissDate: null,
});

export const loadReviewData = async (): Promise<ReviewPromptData> => {
  return getSetting<ReviewPromptData>(STORAGE_KEY, getDefault());
};

const saveReviewData = async (data: ReviewPromptData) => {
  await setSetting(STORAGE_KEY, data);
};

/**
 * Determine if we should show the review prompt.
 * Rules:
 * - Never if user already tapped "Rate Now"
 * - Max 3 total prompts ever
 * - At least 30 days between prompts
 * - At least 7 days after a dismiss
 * - Only on milestones >= 7 days (skip the 3-day one)
 */
export const shouldShowReviewPrompt = async (milestone: number): Promise<boolean> =>
  canShowForMilestone(await loadReviewData(), milestone);

export const shouldShowDueReminder = async (): Promise<boolean> =>
  isReminderDue(await loadReviewData());

/** "Remind me later": ask again after REMIND_LATER_DAYS. */
export const recordRemindLater = async (now = Date.now()) => {
  const data = await loadReviewData();
  data.remindAt = new Date(now + REMIND_LATER_DAYS * DAY_MS).toISOString();
  await saveReviewData(data);
};

/** "Don't ask again": never prompt again. */
export const recordOptOut = async () => {
  const data = await loadReviewData();
  data.optedOut = true;
  data.remindAt = null;
  await saveReviewData(data);
};

/**
 * Record that we showed the prompt.
 */
export const recordPromptShown = async () => {
  const data = await loadReviewData();
  data.lastPromptDate = new Date().toISOString();
  data.totalPrompts += 1;
  data.remindAt = null;
  await saveReviewData(data);
};

/**
 * Record the user tapped "Rate Now".
 */
export const recordRated = async () => {
  const data = await loadReviewData();
  data.hasRated = true;
  await saveReviewData(data);
};

/**
 * Record the user dismissed the prompt.
 */
export const recordDismissed = async () => {
  const data = await loadReviewData();
  data.dismissCount += 1;
  data.lastDismissDate = new Date().toISOString();
  await saveReviewData(data);
};

/**
 * Open the Play Store listing for the app.
 */
export const openPlayStoreReview = async () => {
  const appId = 'nota.npd.com';
  const storeUrl = Capacitor.getPlatform() === 'ios'
    ? 'https://flowist.me/download'
    : `https://play.google.com/store/apps/details?id=${appId}&showAllReviews=true`;
  
  if (Capacitor.isNativePlatform()) {
    try {
      const { InAppReview } = await import('@capacitor-community/in-app-review');
      await InAppReview.requestReview();
      return;
    } catch { /* fall back to store page */ }
    try {
      const { Browser } = await import('@capacitor/browser');
      await Browser.open({
        url: storeUrl,
      });
    } catch {
      window.open(storeUrl, '_blank', 'noopener,noreferrer');
    }
  } else {
    window.open(storeUrl, '_blank', 'noopener,noreferrer');
  }
};
