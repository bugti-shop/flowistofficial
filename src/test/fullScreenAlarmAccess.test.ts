import { beforeEach, describe, expect, it, vi } from 'vitest';

const native = vi.hoisted(() => ({
  platform: 'android',
  canUseFullScreenIntent: vi.fn(), openFullScreenIntentSettings: vi.fn(),
  canShowOverOtherApps: vi.fn(), openAlarmOverlaySettings: vi.fn(), schedule: vi.fn(),
}));
vi.mock('@capacitor/core', () => ({
  Capacitor: { getPlatform: () => native.platform }, registerPlugin: () => native,
}));
vi.mock('sonner', () => ({ toast: { info: vi.fn() } }));
vi.mock('@/utils/alarmTaskImage', () => ({ resolveAlarmTaskImage: vi.fn().mockResolvedValue('') }));

describe('Android full-screen alarm access', () => {
  beforeEach(() => {
    vi.resetModules(); vi.clearAllMocks(); native.platform = 'android';
    native.canUseFullScreenIntent.mockResolvedValue({ allowed: true });
    native.canShowOverOtherApps.mockResolvedValue({ allowed: true });
  });
  it('opens only full-screen settings when lock-screen access is denied', async () => {
    native.canUseFullScreenIntent.mockResolvedValue({ allowed: false });
    const { prepareFullScreenAlarmAccess } = await import('@/utils/nativeAlarm');
    await prepareFullScreenAlarmAccess(); await prepareFullScreenAlarmAccess();
    expect(native.openFullScreenIntentSettings).toHaveBeenCalledTimes(1);
    expect(native.openAlarmOverlaySettings).not.toHaveBeenCalled();
  });
  it('asks for overlay access once for alarms over another app', async () => {
    native.canShowOverOtherApps.mockResolvedValue({ allowed: false });
    const { prepareFullScreenAlarmAccess } = await import('@/utils/nativeAlarm');
    await prepareFullScreenAlarmAccess(); await prepareFullScreenAlarmAccess();
    expect(native.openAlarmOverlaySettings).toHaveBeenCalledTimes(1);
    expect(native.openFullScreenIntentSettings).not.toHaveBeenCalled();
  });
  it('checks overlay access after full-screen access is granted on return', async () => {
    native.canUseFullScreenIntent.mockResolvedValueOnce({ allowed: false });
    native.canShowOverOtherApps.mockResolvedValue({ allowed: false });
    const { prepareFullScreenAlarmAccess } = await import('@/utils/nativeAlarm');
    await prepareFullScreenAlarmAccess(); await prepareFullScreenAlarmAccess();
    expect(native.openAlarmOverlaySettings).toHaveBeenCalledTimes(1);
  });
  it('does not interrupt when both display permissions are granted', async () => {
    const { prepareFullScreenAlarmAccess } = await import('@/utils/nativeAlarm');
    await prepareFullScreenAlarmAccess();
    expect(native.openAlarmOverlaySettings).not.toHaveBeenCalled();
    expect(native.openFullScreenIntentSettings).not.toHaveBeenCalled();
  });
  it('keeps scheduling the ringing alarm when display permission is denied', async () => {
    native.canUseFullScreenIntent.mockResolvedValue({ allowed: false });
    const { scheduleNativeAlarm } = await import('@/utils/nativeAlarm');
    expect(await scheduleNativeAlarm('task-example', 'Example', new Date(Date.now() + 60_000))).toBe(true);
    expect(native.schedule).toHaveBeenCalledWith(expect.objectContaining({ key: 'task-example' }));
  });
  it('does not request Android display permissions on web or iOS', async () => {
    const { prepareFullScreenAlarmAccess } = await import('@/utils/nativeAlarm');
    for (const platform of ['web', 'ios']) { native.platform = platform; await prepareFullScreenAlarmAccess(); }
    expect(native.canUseFullScreenIntent).not.toHaveBeenCalled();
    expect(native.canShowOverOtherApps).not.toHaveBeenCalled();
  });
  it('does not claim full-screen access when the native check fails', async () => {
    native.canUseFullScreenIntent.mockRejectedValue(new Error('Unavailable'));
    const { canUseFullScreenAlarm } = await import('@/utils/nativeAlarm');
    expect(await canUseFullScreenAlarm()).toBe(false);
  });
});