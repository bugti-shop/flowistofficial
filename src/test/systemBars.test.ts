import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  setStyle: vi.fn(), show: vi.fn(), hide: vi.fn(), addListener: vi.fn(),
}));
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => true },
  SystemBarsStyle: { Dark: 'DARK', Light: 'LIGHT' },
  SystemBars: mocks,
}));
vi.mock('@capacitor/app', () => ({ App: { addListener: mocks.addListener } }));
import { configureStatusBar, updateStatusBarStyle, setSystemBarsImmersive } from '@/utils/statusBar';

beforeEach(async () => {
  await setSystemBarsImmersive(false);
  vi.clearAllMocks();
});
describe('Readable native phone indicators', () => {
  it('uses dark content and shows indicators on light pages', async () => {
    await updateStatusBarStyle(false);
    expect(mocks.setStyle).toHaveBeenCalledWith({ style: 'LIGHT' });
    expect(mocks.show).toHaveBeenCalledOnce();
    expect(mocks.hide).not.toHaveBeenCalled();
  });
  it('uses light content and shows indicators on dark pages', async () => {
    await updateStatusBarStyle(true);
    expect(mocks.setStyle).toHaveBeenCalledWith({ style: 'DARK' });
    expect(mocks.show).toHaveBeenCalledOnce();
  });
  it('restores visible indicators when the app resumes', async () => {
    await configureStatusBar(false);
    const callback = mocks.addListener.mock.calls[0]?.[1];
    expect(typeof callback).toBe('function');
    mocks.show.mockClear();
    callback({ isActive: true });
    await vi.waitFor(() => expect(mocks.show).toHaveBeenCalledOnce());
    expect(mocks.setStyle).toHaveBeenLastCalledWith({ style: 'LIGHT' });
  });
});