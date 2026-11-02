import { describe, expect, it, vi } from 'vitest';
import { ACCENT_THEMES } from '@/utils/accentThemes';
import { nativeIconName, themeLogoUrl } from '@/utils/themeLogo';

const setThemeIcon = vi.fn().mockResolvedValue(undefined);
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => true, isPluginAvailable: () => true },
  registerPlugin: () => ({ setThemeIcon }),
}));

describe('theme-linked original logo', () => {
  it('bundles every cleaned theme in both appearances', () => {
    for (const [id] of ACCENT_THEMES) {
      expect(themeLogoUrl(id)).toMatch(/^data:image\/webp;base64,/);
      expect(themeLogoUrl(id, true)).toMatch(/^data:image\/webp;base64,/);
      expect(themeLogoUrl(id)).not.toBe(themeLogoUrl(id, true));
    }
  });
  it('maps Default to the primary iPhone icon and stable theme IDs to alternates', () => {
    expect(nativeIconName('crimson')).toBeNull();
    expect(nativeIconName('mocha')).toBe('Flowist_mocha');
    expect(nativeIconName('sky-blue')).toBe('Flowist_sky_blue');
    expect(nativeIconName('gold')).toBe('Flowist_gold');
    expect(nativeIconName('azure')).toBe('Flowist_azure');
  });
  it('sends the selected theme to the native launcher bridge', async () => {
    const { updateLauncherIcon } = await import('@/utils/launcherIcon');
    await updateLauncherIcon('mocha');
    expect(setThemeIcon).toHaveBeenCalledWith({ theme: 'mocha' });
    await updateLauncherIcon('crimson');
    expect(setThemeIcon).toHaveBeenLastCalledWith({ theme: 'crimson' });
  });
});