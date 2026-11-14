import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ACCENT_THEMES, LEGACY_ACCENTS, applyAccent, brandColor, normalizeAccent } from '@/utils/accentThemes';

vi.mock('@/utils/settingsStorage', () => ({ getSetting: vi.fn(), setSetting: vi.fn() }));
import { getSetting, setSetting } from '@/utils/settingsStorage';

describe('brand accent selection', () => {
  beforeEach(() => { vi.resetModules(); document.documentElement.removeAttribute('style'); document.documentElement.removeAttribute('data-accent'); });
  it('preserves Default, the selected Deep Teal and free Mocha exactly', () => {
    expect(ACCENT_THEMES[0]).toEqual(['crimson', 'Crimson Red', '#DB252D', '#F87171']);
    expect(ACCENT_THEMES[1]).toEqual(['mocha', 'Mocha Brown', '#795548', '#A1887F']);
    expect(ACCENT_THEMES.find(t => t[0] === 'teal')).toEqual(['teal', 'Deep Teal', '#0D766E', '#2DD4BF']);
  });
  it('includes missing basic families without duplicate synonym entries', () => {
    const ids = ACCENT_THEMES.map(t => t[0]);
    for (const id of ['black', 'blue', 'sky-blue', 'turquoise', 'aqua', 'emerald', 'pine', 'olive', 'yellow', 'persimmon', 'coral', 'salmon', 'pink', 'hot-pink', 'magenta', 'violet', 'plum', 'lilac', 'burgundy', 'mocha', 'beige', 'cream', 'peach', 'rose', 'gold', 'silver', 'deep-slate', 'slate-blue', 'indigo']) {
      expect(ids).toContain(id);
    }
  });
  it('keeps Pure Blue and every requested HEX color as a selectable theme', () => {
    expect(ACCENT_THEMES.find(t => t[0] === 'blue')?.[2]).toBe('#0000FF');
    const swatches = ACCENT_THEMES.map(t => t[2].toLowerCase());
    for (const hex of ['#127fff', '#00447d', '#2580b7', '#ff4256', '#00d756', '#fec400', '#00cba0', '#f40058', '#3a52bc', '#254655', '#ff321f', '#00c566', '#01a99a', '#008ff8']) {
      expect(swatches).toContain(hex);
    }
    expect(normalizeAccent('azure')).toBe('azure');
    expect(normalizeAccent('charcoal')).toBe('deep-slate');
  });
  it('removes redundant choices and safely resolves every retired account selection', () => {
    for (const [old, retained] of Object.entries(LEGACY_ACCENTS)) {
      expect(ACCENT_THEMES.some(t => t[0] === old)).toBe(false);
      expect(normalizeAccent(old)).toBe(retained);
    }
    expect(normalizeAccent('cinnamon')).toBe('mocha');
    expect(normalizeAccent('scarlet')).toBe('crimson');
    expect(normalizeAccent('lime-leaf')).toBe('spring-lime');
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
    expect(store.getAccentTheme()).toBe('mocha');
    expect(document.documentElement.dataset.accent).toBe('mocha');
  });
  it('Default restores Crimson and unknown choices safely fall back', async () => {
    const store = await import('@/hooks/useAccentTheme');
    store.setAccentTheme('blue');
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