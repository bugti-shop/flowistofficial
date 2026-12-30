/** Focus is free in full: the timer and its growing tree and other scenes. */
export const isFreeFeature = (feature: string): boolean => feature === 'pomodoro' || feature === 'focus_garden';

export const isFreeAccent = (theme: string): boolean => theme === 'crimson' || theme === 'mocha';
/** A Flow reward frees only its accent, never any other subscription feature. */
export const isAvailableAccent = (theme: string, earned: readonly string[]): boolean => isFreeAccent(theme) || earned.includes(theme);
export const isFreeWidget = (widget: string): boolean =>
  ['single-note', 'single-task', 'add-note', 'notes'].includes(widget);