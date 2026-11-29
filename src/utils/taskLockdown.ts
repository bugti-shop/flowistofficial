import { registerPlugin } from '@capacitor/core';
import type { TodoItem } from '@/types/note';

export const LOCKDOWN_MINUTES = [25, 45, 60, 120, 240] as const;
export const EMERGENCY_SECONDS = 15 * 60;
export const wallpaperEligible = (task: TodoItem, now = Date.now()) => {
  const created = task.createdAt ? new Date(task.createdAt).getTime() : NaN;
  return !task.completed && Number.isFinite(created) && now - created >= 24 * 60 * 60 * 1000;
};
export const validLockdownMinutes = (minutes: number) => LOCKDOWN_MINUTES.some(value => value === minutes);
export const emergencyRemaining = (endsAt: number, now: number) => Math.max(0, Math.ceil((endsAt - now) / 1000));

export interface LockdownApp { id: string; name: string }
export interface LockdownSession { taskId?: string; until?: number; apps?: string[] }
export const TaskLockdown = registerPlugin<{
  status(): Promise<{ enabled: boolean; session: LockdownSession }>;
  apps(): Promise<{ apps: LockdownApp[] }>;
  permission(): Promise<void>;
  start(options: { taskId: string; title: string; minutes: number; apps: string[] }): Promise<void>;
  stop(): Promise<void>;
  reconcile(options: { openIds: string[] }): Promise<void>;
  wallpaper(options: { title: string }): Promise<void>;
}>('FlowistTaskLockdown');