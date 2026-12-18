import { resolveAlarmTaskImage } from './alarmTaskImage';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { toast } from 'sonner';

interface FlowistAlarmPlugin {
  schedule(options: { key: string; title: string; priority: string; when: number; repeatDays?: number; replacementId?: number; imageUrl?: string }): Promise<void>;
  cancel(options: { key: string }): Promise<void>;
  canUseFullScreenIntent(): Promise<{ allowed: boolean }>;
  openFullScreenIntentSettings(): Promise<void>;
  canShowOverOtherApps(): Promise<{ allowed: boolean }>;
  openAlarmOverlaySettings(): Promise<void>;
}
const alarm = registerPlugin<FlowistAlarmPlugin>('FlowistAlarm');

interface FlowistAlarmKitPlugin {
  schedule(options: { key: string; title: string; when: number }): Promise<{ scheduled: boolean }>;
  cancel(options: { key: string }): Promise<void>;
}
const alarmKit = registerPlugin<FlowistAlarmKitPlugin>('FlowistAlarmKit');

/** iOS 26+ rings one-time task reminders through Apple's AlarmKit. */
const isIOSTaskAlarm = (key: string, repeatDays = 0) =>
  Capacitor.getPlatform() === 'ios' && repeatDays === 0 && (key.startsWith('task-') || key.startsWith('extra-'));

/** Android uses FlowistAlarm; iOS task reminders use AlarmKit (26+) or the plugin's time-sensitive alarm notification (15+). */

/** Android 14+ can revoke full-screen alarm permission — check before relying on it. */
export const canUseFullScreenAlarm = async (): Promise<boolean> => {
  if (Capacitor.getPlatform() !== 'android') return true;
  try {
    const { allowed } = await alarm.canUseFullScreenIntent();
    return allowed;
  } catch {
    return false;
  }
};

/** Opens the system settings page where the user grants full-screen alarm access. */
export const openFullScreenAlarmSettings = async (): Promise<void> => {
  if (Capacitor.getPlatform() !== 'android') return;
  try { await alarm.openFullScreenIntentSettings(); } catch (error) { console.warn('[Alarm] Could not open settings', error); }
};

let fullScreenPromptShown = false;
let overlayPromptShown = false;

/** One settings page per user action: do not stack permission screens or block scheduling. */
export const prepareFullScreenAlarmAccess = async (): Promise<void> => {
  if (Capacitor.getPlatform() !== 'android') return;
  const fullScreenAllowed = await canUseFullScreenAlarm();
  if (!fullScreenAllowed) {
    if (!fullScreenPromptShown) {
      fullScreenPromptShown = true;
      toast.info('Allow full-screen alarms to show reminders on your lock screen.');
      await openFullScreenAlarmSettings();
    }
    return;
  }
  try {
    const { allowed } = await alarm.canShowOverOtherApps();
    if (!allowed && !overlayPromptShown) {
      overlayPromptShown = true;
      toast.info('Allow Display over other apps for full-screen alarms while using another app.');
      await alarm.openAlarmOverlaySettings();
    }
  } catch (error) { console.warn('[Alarm] Could not check alarm display access', error); }
};

/** Resolves true when the native layer fully handled the reminder, so the caller can skip the duplicate local notification. */
export const scheduleNativeAlarm = async (key: string, title: string, when: Date, priority = 'None', repeatDays = 0, replacementId?: number, quiet = false): Promise<boolean> => {
  if (isIOSTaskAlarm(key, repeatDays)) {
    if (when.getTime() <= Date.now()) return false;
    try {
      const { scheduled } = await alarmKit.schedule({ key, title, when: when.getTime() });
      if (scheduled) return true;
    } catch (error) { console.warn('[Alarm] iOS alarm unavailable; notification remains', error); }
    return false;
  }
  if (Capacitor.getPlatform() !== 'android' || when.getTime() <= Date.now()) return false;
  try {
    // Background refreshes never open a settings page; only the user's own action does.
    if (!quiet) await prepareFullScreenAlarmAccess();
    const imageUrl = await resolveAlarmTaskImage(key).catch(() => '');
    await alarm.schedule({ key, title, priority, when: when.getTime(), repeatDays, replacementId, imageUrl });
    return true;
  } catch (error) {
    // Leave the existing local notification scheduled if alarm access is unavailable.
    console.warn('[Alarm] Exact alarm unavailable; local notification remains active', error);
  }
  return false;
};

export const cancelNativeAlarm = async (key: string) => {
  if (isIOSTaskAlarm(key)) {
    try { await alarmKit.cancel({ key }); } catch { /* not scheduled */ }
    return;
  }
  if (Capacitor.getPlatform() !== 'android') return;
  try { await alarm.cancel({ key }); } catch (error) { console.warn('[Alarm] Cancel failed', error); }
};
