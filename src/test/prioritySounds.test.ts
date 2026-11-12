import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PRIORITY_LEVELS, PRIORITY_SOUNDS, getPrioritySound, setPrioritySound, soundId, validatedSound, prioritySoundUrl } from '@/utils/prioritySounds';
const values = vi.hoisted(() => new Map<string, unknown>());
vi.mock('@/utils/settingsStorage', () => ({ getSetting: async (key: string, fallback: unknown) => values.get(key) ?? fallback, setSetting: async (key: string, value: unknown) => { values.set(key, value); } }));
vi.mock('@/utils/reminderScheduler', () => ({ refreshTaskAlarmSounds: vi.fn() }));
beforeEach(() => values.clear());
describe('Priority alarm sounds', () => {
  it.each(PRIORITY_LEVELS)('%s has at least five playable sounds', priority => {
    expect(PRIORITY_SOUNDS[priority].length).toBeGreaterThanOrEqual(5);
    PRIORITY_SOUNDS[priority].forEach((_, index) => expect(prioritySoundUrl(soundId(priority, index))).toBeTruthy());
  });
  it('starts with a distinct default per priority', async () => {
    expect(await getPrioritySound('high')).toBe('priority_high_1');
    expect(await getPrioritySound('medium')).toBe('priority_medium_1');
    expect(await getPrioritySound('low')).toBe('priority_low_1');
  });
  it('keeps one selection per priority without changing the other levels', async () => {
    await setPrioritySound('High', 'priority_high_2');
    await setPrioritySound('High', 'priority_high_5');
    expect(await getPrioritySound('High')).toBe('priority_high_5');
    expect(await getPrioritySound('Medium')).toBe('priority_medium_1');
    expect(await getPrioritySound('Low')).toBe('priority_low_1');
  });
  it('rejects foreign or invalid selections using the priority default', () => {
    expect(validatedSound('Low', 'priority_high_5')).toBe('priority_low_1');
    expect(validatedSound('High', 'missing')).toBe('priority_high_1');
  });
  it('preserves unprioritized and non-task alarm tone', async () => {
    expect(await getPrioritySound('none')).toBe('flowist_alarm');
    expect(await getPrioritySound()).toBe('flowist_alarm');
  });
});