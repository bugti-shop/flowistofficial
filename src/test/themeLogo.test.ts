import { describe, expect, it, vi } from 'vitest';
import { ACCENT_THEMES } from '@/utils/accentThemes';
import { nativeIconName, themeLogoUrl } from '@/utils/themeLogo';

const setThemeIcon = vi.fn().mockResolvedValue(undefined);
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => true, isPluginAvailable: () => true },
  registerPlugin: () => ({ setThemeIcon }),
}));

describe('theme-linked original logo', () => {
  it('bundles all 55 themes in both appearances', () => {
    expect(ACCENT_THEMES).toHaveLength(55);
    for (const [id] of ACCENT_THEMES) {
      expect(themeLogoUrl(id)).toContain(`${id}-light.webp`);
      expect(themeLogoUrl(id, true)).toContain(`${id}-dark.webp`);
    }
  });
  it('maps Default to the primary iPhone icon and stable theme IDs to alternates', () => {
    expect(nativeIconName('crimson')).toBeNull();
    expect(nativeIconName('mocha')).toBe('Flowist_mocha');
    expect(nativeIconName('cornflower')).toBe('Flowist_cornflower');
    expect(nativeIconName('golden-wheat')).toBe('Flowist_golden_wheat');
  });
  it('sends the selected theme to the native launcher bridge', async () => {
    const { updateLauncherIcon } = await import('@/utils/launcherIcon');
    await updateLauncherIcon('mocha');
    expect(setThemeIcon).toHaveBeenCalledWith({ theme: 'mocha' });
    await updateLauncherIcon('crimson');
    expect(setThemeIcon).toHaveBeenLastCalledWith({ theme: 'crimson' });
  });
});