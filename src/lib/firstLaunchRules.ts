export const FIRST_LAUNCH_KEY = 'flowist_first_launch_v2';
export type FirstLaunchState = 'checking' | 'welcome' | 'focus' | 'done';
export interface LaunchProgress { step: 'auth' | 'focus' | 'done'; startedAt?: number; accountId?: string; }
/** Only accounts created during this explicit welcome sign-in are new. */
export function needsFocusOnboarding(user: { id: string; created_at?: string }, progress: LaunchProgress | null): boolean {
  if (!progress || progress.step === 'done') return false;
  if (progress.step === 'focus') return progress.accountId === user.id;
  const createdAt = Date.parse(user.created_at || '');
  return Number.isFinite(createdAt) && !!progress.startedAt && createdAt >= progress.startedAt - 60_000;
}
export function recurringPaywallDue(lastShownAt: number, now: number): boolean {
  return lastShownAt > 0 && now - lastShownAt >= 6 * 24 * 60 * 60 * 1000;
}
