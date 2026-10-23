import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ACCENT_THEMES, applyAccent, brandColor, normalizeAccent } from '@/utils/accentThemes';

vi.mock('@/utils/settingsStorage', () => ({ getSetting: vi.fn(), setSetting: vi.fn() }));
import { getSetting, setSetting } from '@/utils/settingsStorage';

describe('brand accent selection', () => {
  beforeEach(() => { vi.resetModules(); document.documentElement.removeAttribute('style'); document.documentElement.removeAttribute('data-accent'); });
  it('offers all 32 exact named choices and the supplied default pair', () => {
    expect(ACCENT_THEMES).toHaveLength(32);
    expect(new Set(ACCENT_THEMES.map(t => t[0])).size).toBe(32);
    expect(ACCENT_THEMES[0]).toEqual(['crimson', 'Crimson Red', '#DB252D', '#F87171']);
    expect(ACCENT_THEMES[1]).toEqual(['mocha', 'Mocha Brown', '#795548', '#A1887F']);
    expect(ACCENT_THEMES[31]).toEqual(['monochrome', 'Monochrome Obsidian', '#4B5563', '#9CA3AF']);
  });
  it('never changes priority or overdue tokens', () => {
    const root = document.documentElement;
    const protectedColors = { '--priority-high': '0 84% 60%', '--priority-medium': '45 93% 47%', '--priority-low': '217 91% 60%', '--destructive': '0 84.2% 60.2%' };
    Object.entries(protectedColors).forEach(([key, value]) => root.style.setProperty(key, value));
    for (const [id] of ACCENT_THEMES) {
      applyAccent(id);
      Object.entries(protectedColors).forEach(([key, value]) => expect(root.style.getPropertyValue(key)).toBe(value));
    }
  });
  it('applies immediately and persists through existing settings', async () => {
    const store = await import('@/hooks/useAccentTheme');
    store.setAccentTheme('mocha');
    expect(store.getAccentTheme()).toBe('mocha');
    expect(document.documentElement.dataset.accent).toBe('mocha');
    expect(setSetting).toHaveBeenCalledWith('accentTheme', 'mocha');
  });
  it('restores the saved accent on startup', async () => {
    vi.mocked(getSetting).mockResolvedValue('walnut');
    const store = await import('@/hooks/useAccentTheme');
    await store.initializeAccentTheme();
    expect(store.getAccentTheme()).toBe('walnut');
    expect(document.documentElement.dataset.accent).toBe('walnut');
  });
  it('Default restores Crimson and unknown choices safely fall back', async () => {
    const store = await import('@/hooks/useAccentTheme');
    store.setAccentTheme('cobalt');
    store.setAccentTheme('crimson');
    expect(store.getAccentTheme()).toBe('crimson');
    expect(setSetting).toHaveBeenLastCalledWith('accentTheme', 'crimson');
    expect(normalizeAccent('removed-palette')).toBe('crimson');
  });
  it('theme selection does not rewrite stored custom folder colors', () => {
    expect(brandColor('#DB252D')).toBe('hsl(var(--primary))');
    expect(brandColor('#ef4444')).toBe('#ef4444');
  });
});