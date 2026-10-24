import { format, isAfter, startOfDay } from 'date-fns';
import type { Note, Folder } from '@/types/note';
import type { Habit } from '@/types/habit';
import { habitWeekDates } from '@/utils/habitWeek';
import { habitQuantityGoal } from '@/utils/habitGoal';
import { habitPresentation } from '@/utils/habitPresentation';
import { isHabitPausedOn } from '@/utils/habitPause';
import { compareOldestFirst } from '@/utils/taskOrder';
import { getTextPreviewFromHtml } from '@/utils/contentPreview';

export const COLLECTION_VISIBLE_ROWS = { notes: 4, habits: 3 } as const;
export interface WidgetHabitCheckIn {
  eventId: string;
  id: string;
  date: string;
  done: boolean;
  amount: number;
  baseAmount?: number;
}

export const buildCollectionWidgetPayload = (notes: Note[], folders: Folder[], habits: Habit[], today = new Date()) => {
  const realFolders = folders.filter(f => !f.isDefault && f.name.trim().toLowerCase() !== 'inbox');
  const folderIds = new Set(realFolders.map(f => f.id));
  const days = habitWeekDates(today);
  return {
    notes: notes.filter(n => !n.isDeleted && !n.isArchived && !n.isHidden && !n.isProtected)
      .sort(compareOldestFirst).map(n => ({
        id: n.id, title: n.title || 'Untitled',
        preview: getTextPreviewFromHtml(n.content, 180),
        folderId: n.folderId && folderIds.has(n.folderId) ? n.folderId : '',
      })),
    folders: realFolders.map(f => ({ id: f.id, name: f.name })),
    habits: habits.filter(h => !h.isArchived).sort(compareOldestFirst).map(h => {
      const todayKey = format(today, 'yyyy-MM-dd');
      const periodCurrent = habitQuantityGoal(h, today)?.current;
      return {
      id: h.id, title: habitPresentation(h).title,
      emoji: h.emoji?.startsWith('icon:') ? '🎯' : (h.emoji || '✨'),
      goalUnit: h.goalType === 'amount' ? (h.goalUnit || 'times') : '',
      goalType: h.goalType ?? 'all',
      today: todayKey,
      goalCurrent: periodCurrent ?? (h.completions.find(c => c.date === todayKey)?.completed ? 1 : 0),
      goalAmount: h.goalType === 'amount' ? Math.max(1, h.goalAmount ?? 1) : 1,
      days: days.map(day => {
        const date = format(day, 'yyyy-MM-dd');
        const record = h.completions.find(c => c.date === date);
        return { date, label: format(day, 'EEE'), done: !!record?.completed || record?.status === 'done',
          amount: record?.amount ?? (record?.completed && h.goalType === 'amount' ? h.goalAmount ?? 0 : 0),
          disabled: isAfter(startOfDay(day), startOfDay(today)) || isHabitPausedOn(h, day) };
      }),
    }; }),
  };
};

/** Apply absolute native state, not a second toggle; retries cannot duplicate a day. */
export const applyWidgetHabitCheckIn = (habit: Habit, event: WidgetHabitCheckIn): Habit => {
  const previous = habit.completions.find(c => c.date === event.date);
  const current = previous?.amount ?? (previous?.completed ? habit.goalAmount ?? 1 : 0);
  // A launcher snapshot cannot replace a later app edit. Absolute retries are no-ops.
  if (event.baseAmount !== undefined && current !== event.baseAmount && current !== event.amount) return habit;
  return { ...habit, updatedAt: new Date().toISOString(), completions: [
    ...habit.completions.filter(c => c.date !== event.date),
    { date: event.date, completed: event.done, status: event.done ? 'done' : undefined,
      amount: event.amount, note: previous?.note },
  ] };
};