/** Trial access uses a server snapshot and elapsed monotonic time, never wall-clock dates. */
export const PRO_TRIAL_HOURS = 72;
export const LIFETIME_USD_PRICE = 58.99;
export interface ProTrialSnapshot {
  startedAt: string;
  expiresAt: string;
  serverNow: string;
  active: boolean;
  showWelcome: boolean;
  showExpired: boolean;
  showFriday: boolean;
}
export function trialRemainingMs(snapshot: ProTrialSnapshot | null, elapsedMs = 0): number {
  if (!snapshot) return 0;
  const remaining = Date.parse(snapshot.expiresAt) - Date.parse(snapshot.serverNow) - Math.max(0, elapsedMs);
  return Number.isFinite(remaining) ? Math.max(0, remaining) : 0;
}
export function automaticTrialPrompt(snapshot: ProTrialSnapshot | null, paid: boolean, elapsedMs = 0): 'welcome' | 'expired' | 'friday' | null {
  if (!snapshot || paid) return null;
  if (trialRemainingMs(snapshot, elapsedMs) > 0) return snapshot.showWelcome ? 'welcome' : null;
  if (snapshot.showExpired) return 'expired';
  return snapshot.showFriday ? 'friday' : null;
}
