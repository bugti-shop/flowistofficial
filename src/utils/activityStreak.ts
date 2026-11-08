import { supabase } from '@/integrations/supabase/client';
import { getSetting, setSetting } from '@/utils/settingsStorage';
import type { StreakData } from '@/utils/streakStorage';

export const ACTIVITY_STREAK_KEY = 'flowist_activity_streak';
const settings = new Set(['theme', 'accentTheme', 'folders', 'todoFolders', 'todoSections', '__habitSections', '__tags', 'haptic_intensity', 'flowist_language']);
const ignored = new Set(['id', 'createdAt', 'updatedAt', 'modifiedAt', 'lastModified', 'historyPending', 'currentStreak', 'bestStreak']);
const comparable = (value: unknown): string => JSON.stringify(value && typeof value === 'object'
  ? Object.fromEntries(Object.entries(value).filter(([key]) => !ignored.has(key))) : value);

export function isMeaningfulActivity(kind: string, id: string, before: unknown, after: unknown): boolean {
  if (!['note', 'task', 'habit'].includes(kind) && !(kind === 'setting' && settings.has(id))) return false;
  return comparable(before) !== comparable(after);
}

export const activityTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

export async function refreshActivityStreak(): Promise<void> {
  const { data: session } = await supabase.auth.getSession();
  const owner = session.session?.user.id;
  if (!owner) return;
  const { data, error } = await supabase.from('account_records').select('payload')
    .eq('user_id', owner).eq('kind', 'setting').eq('client_id', ACTIVITY_STREAK_KEY).maybeSingle();
  if (error || !data) return;
  const payload = data.payload as { value?: StreakData };
  if (!payload.value) return;
  await setSetting(ACTIVITY_STREAK_KEY, payload.value, { skipCloudSync: true });
  window.dispatchEvent(new Event('streakUpdated'));
}

let recording: Promise<void> | undefined;
export async function recordFocusActivity(): Promise<void> {
  if (recording) return recording;
  recording = (async () => {
    const { data: session } = await supabase.auth.getSession();
    const owner = session.session?.user.id;
    if (!owner) return;
    // Retry a performed action, never turn app opening into a new activity.
    const key = `activity_pending_device_${owner}`;
    await setSetting(key, true, { skipCloudSync: true });
    const { data, error } = await supabase.rpc('record_app_activity', { p_source: 'focus', p_timezone: activityTimezone() });
    if (error || !data) return;
    const result = data as unknown as { data: StreakData; streakIncremented: boolean };
    await setSetting(ACTIVITY_STREAK_KEY, result.data, { skipCloudSync: true });
    await setSetting(key, false, { skipCloudSync: true });
    window.dispatchEvent(new Event('streakUpdated'));
  })().catch(() => {}).finally(() => { recording = undefined; });
  return recording;
}

export async function retryFocusActivity(): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const owner = data.session?.user.id;
  if (owner && await getSetting(`activity_pending_device_${owner}`, false)) await recordFocusActivity();
}