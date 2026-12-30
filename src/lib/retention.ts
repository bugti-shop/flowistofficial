/** Display-only rules for the first days in the app: what an empty or zero-streak screen says and when sharing appears. */

export type GreetingKey = 'goodMorning' | 'goodAfternoon' | 'goodEvening';

export const greetingKey = (hour: number): GreetingKey =>
  hour >= 5 && hour < 12 ? 'goodMorning' : hour >= 12 && hour < 17 ? 'goodAfternoon' : 'goodEvening';

/** A streak of zero is an invitation to start, never a trophy to show off. */
export const isStreakStarted = (streak: number): boolean => Number.isFinite(streak) && streak >= 1;

/** The share card (QR, name, share buttons) appears only once there is a streak to share. */
export const showStreakShareCard = (streak: number): boolean => isStreakStarted(streak);

/** "1 day", "7 days" — never "0 days" on a card, because that card is hidden. */
export const streakDayWord = (streak: number): 'day' | 'days' => (streak === 1 ? 'day' : 'days');

/** The streak day the person earns next. */
export const nextStreakDay = (streak: number): number => Math.max(0, Math.floor(streak || 0)) + 1;

export interface CertificateGoal { tasks: number; days: number }

/** The first certificate goal not yet reached on both counts; undefined once every goal is met. */
export const nextCertificateGoal = (goals: CertificateGoal[], tasksDone: number, bestStreak: number): CertificateGoal | undefined =>
  goals.filter(goal => goal.tasks > 0 || goal.days > 0).find(goal => tasksDone < goal.tasks || bestStreak < goal.days);

export const STREAK_MILESTONE_DAYS = [30, 60, 90] as const;

/** Streak-only certificates unlock at the exact milestone; tasks, notes and folders are irrelevant. */
export const isStreakMilestoneUnlocked = (days: number, bestStreak: number): boolean =>
  Number.isFinite(days) && days > 0 && Number.isFinite(bestStreak) && Math.floor(bestStreak) >= days;

export const streakMilestonePercent = (days: number, bestStreak: number): number => {
  if (!Number.isFinite(days) || days <= 0 || !Number.isFinite(bestStreak)) return 0;
  return Math.round(Math.min(Math.max(bestStreak, 0) / days, 1) * 100);
};

/** A chart with nothing completed shows a short invitation instead of a flat line. */
export const isChartEmpty = (values: number[]): boolean => values.every(value => !value);

export interface MonthSummary { tasks: number; habits: number; focusSec: number }

const inMonth = (value: unknown, now: Date): boolean => {
  if (!value) return false;
  const date = value instanceof Date ? value : new Date(value as string | number);
  return !isNaN(date.getTime()) && date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
};

/** Counts only what was finished in the current calendar month. */
export const summarizeMonth = (
  tasks: Array<{ completed?: boolean; completedAt?: unknown }>,
  habits: Array<{ completions?: Array<{ completed?: boolean; date?: unknown }> }>,
  focus: Array<{ type?: string; completedAt?: unknown; durationSec?: number }>,
  now: Date,
): MonthSummary => ({
  tasks: tasks.filter(task => task.completed && inMonth(task.completedAt, now)).length,
  habits: habits.reduce((sum, habit) => sum + (habit.completions ?? []).filter(entry => entry.completed && inMonth(entry.date, now)).length, 0),
  focusSec: focus.filter(session => session.type === 'focus' && inMonth(session.completedAt, now)).reduce((sum, session) => sum + (session.durationSec || 0), 0),
});

/** "45m", "2h 5m"; nothing focused reads "0m". */
export const formatFocusTotal = (seconds: number): string => {
  const minutes = Math.floor(Math.max(0, seconds) / 60);
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
};
