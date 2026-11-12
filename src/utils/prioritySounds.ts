import { getSetting, setSetting } from '@/utils/settingsStorage';

export const PRIORITY_LEVELS = ['High', 'Medium', 'Low'] as const;
export type SoundPriority = typeof PRIORITY_LEVELS[number];
export const PRIORITY_SOUNDS = {
  High: ['Emergency Pulse', 'Rapid Siren', 'Critical Beacon', 'Urgent Bell', 'Red Alert'],
  Medium: ['Clear Chime', 'Bright Signal', 'Steady Ping', 'Marimba Call', 'Double Bell'],
  Low: ['Peaceful Bells', 'Soft Water', 'Gentle Breeze', 'Warm Harmony', 'Quiet Dawn'],
} as const;
export const soundId = (priority: SoundPriority, index: number) => `priority_${priority.toLowerCase()}_${index + 1}`;
export const soundPriority = (priority?: string): SoundPriority | undefined =>
  PRIORITY_LEVELS.find(level => level.toLowerCase() === priority?.toLowerCase());
export function validatedSound(priority: SoundPriority, value: unknown): string {
  return PRIORITY_SOUNDS[priority].some((_, index) => soundId(priority, index) === value)
    ? String(value) : soundId(priority, 0);
}
export async function getPrioritySound(priority?: string): Promise<string> {
  const level = soundPriority(priority);
  if (!level) return 'flowist_alarm';
  return validatedSound(level, await getSetting(`prioritySound${level}`, soundId(level, 0)));
}
export async function setPrioritySound(priority: SoundPriority, value: string): Promise<void> {
  await setSetting(`prioritySound${priority}`, validatedSound(priority, value));
  window.dispatchEvent(new Event('prioritySoundsUpdated'));
  const { refreshTaskAlarmSounds } = await import('@/utils/reminderScheduler');
  await refreshTaskAlarmSounds();
}
const audioFiles = import.meta.glob('/src/assets/priority-sounds/*.wav', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const prioritySoundUrl = (id: string): string => audioFiles[`/src/assets/priority-sounds/${id}.wav`];