import { describe, expect, it, vi } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
vi.mock('@/utils/settingsStorage', () => ({ getSetting: vi.fn(), setSetting: vi.fn() }));

describe('meaningful app activity', () => {
  it('counts an explicit accent change', async () => {
    const { isMeaningfulActivity } = await import('@/utils/activityStreak');
    expect(isMeaningfulActivity('setting', 'accentTheme', 'teal', 'azure')).toBe(true);
  });
  it('counts an explicit dark mode change', async () => {
    const { isMeaningfulActivity } = await import('@/utils/activityStreak');
    expect(isMeaningfulActivity('setting', 'theme', 'light', 'obsidian')).toBe(true);
  });
  it('does not count opening the app, Notes or Tasks', async () => {
    const { isMeaningfulActivity } = await import('@/utils/activityStreak');
    for (const key of ['lastDashboard', 'todoSelectedFolder', 'onboarding-visited-progress']) {
      expect(isMeaningfulActivity('setting', key, undefined, true)).toBe(false);
    }
  });
  it('does not count reselecting the same theme', async () => {
    const { isMeaningfulActivity } = await import('@/utils/activityStreak');
    expect(isMeaningfulActivity('setting', 'theme', 'obsidian', 'obsidian')).toBe(false);
  });
  it('does not count a timestamp-only note save on opening', async () => {
    const { isMeaningfulActivity } = await import('@/utils/activityStreak');
    expect(isMeaningfulActivity('note', 'n', { title: 'Groceries', content: 'Milk', updatedAt: 'a' },
      { title: 'Groceries', content: 'Milk', updatedAt: 'b' })).toBe(false);
  });
  it('counts a changed task and a note checklist action', async () => {
    const { isMeaningfulActivity } = await import('@/utils/activityStreak');
    expect(isMeaningfulActivity('task', 't', { title: 'Milk', completed: false }, { title: 'Milk', completed: true })).toBe(true);
    expect(isMeaningfulActivity('note', 'n', { content: 'unchecked' }, { content: 'checked' })).toBe(true);
  });
});