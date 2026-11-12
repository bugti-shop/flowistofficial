import { Capacitor, registerPlugin } from '@capacitor/core';
import { getPrioritySound } from '@/utils/prioritySounds';

interface FlowistAlarmPlugin {
  schedule(options: { key: string; title: string; priority: string; sound: string; when: number; repeatDays?: number; replacementId?: number }): Promise<void>;
  cancel(options: { key: string }): Promise<void>;
  canUseFullScreenIntent(): Promise<{ allowed: boolean }>;
  openFullScreenIntentSettings(): Promise<void>;
}
const alarm = registerPlugin<FlowistAlarmPlugin>('FlowistAlarm');

interface FlowistAlarmKitPlugin {
  schedule(options: { key: string; title: string; priority: string; sound: string; when: number }): Promise<{ scheduled: boolean }>;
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
    return true;
  }
};

/** Opens the system settings page where the user grants full-screen alarm access. */
export const openFullScreenAlarmSettings = async (): Promise<void> => {
  if (Capacitor.getPlatform() !== 'android') return;
  try { await alarm.openFullScreenIntentSettings(); } catch (error) { console.warn('[Alarm] Could not open settings', error); }
};

let fullScreenPromptShown = false;

/** Resolves true when the native layer fully handled the reminder, so the caller can skip the duplicate local notification. */
export const scheduleNativeAlarm = async (key: string, title: string, when: Date, priority = 'None', repeatDays = 0, replacementId?: number): Promise<boolean> => {
  const sound = await getPrioritySound(priority);
  if (isIOSTaskAlarm(key, repeatDays)) {
    if (when.getTime() <= Date.now()) return false;
    try {
      const { scheduled } = await alarmKit.schedule({ key, title, priority, sound, when: when.getTime() });
      if (scheduled) return true;
    } catch (error) { console.warn('[Alarm] iOS alarm unavailable; notification remains', error); }
    return false;
  }
  if (Capacitor.getPlatform() !== 'android' || when.getTime() <= Date.now()) return false;
  try {
    // Android 14+ can revoke full-screen access: a ringing notification remains,
    // but the OS will not show the alarm activity automatically until granted.
    if (Capacitor.getPlatform() === 'android' && !fullScreenPromptShown) {
      const allowed = await canUseFullScreenAlarm();
      if (!allowed) {
        fullScreenPromptShown = true;
        await openFullScreenAlarmSettings();
      }
    }
    await alarm.schedule({ key, title, priority, sound, when: when.getTime(), repeatDays, replacementId });
    if (key.startsWith('task-') || key.startsWith('extra-')) return true;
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
