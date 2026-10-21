import { describe, it, expect, vi } from 'vitest';
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => true },
  SystemBarsStyle: { Dark: 'DARK', Light: 'LIGHT' },
  SystemBars: { hide: vi.fn(), show: vi.fn(), setStyle: vi.fn() },
}));
vi.mock('@capacitor/app', () => ({ App: { addListener: vi.fn() } }));
vi.mock('@capacitor/screen-orientation', () => ({ ScreenOrientation: { lock: vi.fn(), unlock: vi.fn() } }));
import { SystemBars } from '@capacitor/core';
import { ScreenOrientation } from '@capacitor/screen-orientation';
import { setNativeFocusFullscreen } from '@/utils/focusFullscreen';
import { updateStatusBarStyle } from '@/utils/statusBar';
describe('Native Focus fullscreen', () => {
  it('locks horizontal orientation and hides phone bars', async () => {
    await setNativeFocusFullscreen(true);
    expect(ScreenOrientation.lock).toHaveBeenCalledWith({ orientation: 'landscape' });
    expect(SystemBars.hide).toHaveBeenCalledOnce();
  });
  it('restores bars and rotation on exit', async () => {
    await setNativeFocusFullscreen(false);
    expect(SystemBars.show).toHaveBeenCalledOnce();
    expect(ScreenOrientation.unlock).toHaveBeenCalledOnce();
    expect(SystemBars.setStyle).toHaveBeenLastCalledWith({ style: 'LIGHT' });
  });
  it('theme updates cannot show bars during intentional fullscreen', async () => {
    vi.mocked(SystemBars.show).mockClear();
    await setNativeFocusFullscreen(true);
    await updateStatusBarStyle(false);
    expect(SystemBars.show).not.toHaveBeenCalled();
    expect(SystemBars.setStyle).toHaveBeenLastCalledWith({ style: 'DARK' });
    await setNativeFocusFullscreen(false);
  });
  it('restores indicators if the landscape lock fails', async () => {
    vi.mocked(ScreenOrientation.lock).mockRejectedValueOnce(new Error('rotation denied'));
    vi.mocked(SystemBars.show).mockClear();
    await expect(setNativeFocusFullscreen(true)).rejects.toThrow('rotation denied');
    expect(SystemBars.show).toHaveBeenCalledOnce();
  });
});
