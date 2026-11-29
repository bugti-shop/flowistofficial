import { describe, expect, it } from 'vitest';
import { emergencyRemaining, EMERGENCY_SECONDS, validLockdownMinutes, wallpaperEligible } from '@/utils/taskLockdown';
import type { TodoItem } from '@/types/note';

describe('task lockdown rules', () => {
  it('offers exactly the five requested durations', () => {
    for (const minutes of [25, 45, 60, 120, 240]) expect(validLockdownMinutes(minutes)).toBe(true);
    expect(validLockdownMinutes(30)).toBe(false);
    expect(validLockdownMinutes(-25)).toBe(false);
  });
  it('requires an unfinished task at least 24 hours old for wallpaper', () => {
    const task: TodoItem = { id: 'bill', text: 'Pay bill', completed: false, createdAt: new Date('2026-11-28T04:00:00Z') };
    expect(wallpaperEligible(task, Date.parse('2026-11-29T03:59:59Z'))).toBe(false);
    expect(wallpaperEligible(task, Date.parse('2026-11-29T04:00:00Z'))).toBe(true);
    expect(wallpaperEligible({ ...task, completed: true }, Date.parse('2026-11-29T04:00:00Z'))).toBe(false);
    expect(wallpaperEligible({ ...task, createdAt: undefined })).toBe(false);
  });
  it('uses 15 minutes and never completes a task when time expires', () => {
    expect(EMERGENCY_SECONDS).toBe(900);
    expect(emergencyRemaining(900000, 0)).toBe(900);
    expect(emergencyRemaining(900000, 901000)).toBe(0);
  });
});