/**
 * Pure builder for the Android Tasks widget payload. Kept separate from the
 * Capacitor bridge so the grouping rules (Inbox, folders, sections) are
 * testable without a device.
 */
import { compareOldestFirst } from '@/utils/taskOrder';
import { validateTaskGoal } from '@/utils/taskGoal';
import type { TodoItem, TaskSection, Folder } from '@/types/note';

export interface WidgetTaskPayload {
  id: string;
  text: string;
  color: string;
  /** Empty string = Inbox (no folder, unknown folder, or the default Inbox folder). */
  folderId: string;
  /** Empty string = unsectioned (rendered without a header). */
  sectionId: string;
  done: boolean;
  goal?: TodoItem['goal'];
}

export interface WidgetFolderPayload { id: string; name: string }

export interface WidgetSectionPayload {
  id: string;
  name: string;
  color: string;
  /** Empty string = global section, shown in every folder. */
  folderId: string;
}

export interface WidgetPayload {
  tasks: WidgetTaskPayload[];
  folders: WidgetFolderPayload[];
  sections: WidgetSectionPayload[];
}

const MAX_DONE_PER_FOLDER = 30;

export const buildWidgetPayload = (
  items: TodoItem[],
  priorities: { id: string; color: string }[],
  folders: Pick<Folder, 'id' | 'name' | 'isDefault'>[],
  sections: TaskSection[],
): WidgetPayload => {
  const inboxIds = new Set(folders.filter((f) => f.isDefault || f.name?.trim().toLowerCase() === 'inbox').map((f) => f.id));
  const realFolders = folders.filter((f) => f.id && !inboxIds.has(f.id));
  const folderIds = new Set(realFolders.map((f) => f.id));
  const realSections = sections.filter((s) => s.id && s.id !== 'default');
  const sectionIds = new Set(realSections.map((s) => s.id));

  const colorOf = (priorityId?: string): string =>
    priorities.find((p) => p.id === (priorityId || 'none'))?.color || '#94a3b8';
  const folderOf = (t: TodoItem) => (t.folderId && folderIds.has(t.folderId) ? t.folderId : '');

  const toPayload = (t: TodoItem, done: boolean): WidgetTaskPayload => ({
    id: t.id,
    text: t.text,
    color: colorOf(t.priority),
    folderId: folderOf(t),
    sectionId: t.sectionId && sectionIds.has(t.sectionId) ? t.sectionId : '',
    done,
    goal: validateTaskGoal(t.goal),
  });

  const open = items
    .filter((t) => !t.completed)
    .sort((a, b) => {
      if (!!a.isPinned !== !!b.isPinned) return a.isPinned ? -1 : 1;
      // Same order as the app: oldest on top, newest added at the bottom.
      return compareOldestFirst(a, b);
    })
    .map((t) => toPayload(t, false));

  // Newest completions first, capped per folder so every folder keeps its own
  // Completed section without bloating the widget.
  const perFolder = new Map<string, number>();
  const done = items
    .filter((t) => t.completed)
    .sort((a, b) => new Date(b.completedAt ?? 0).getTime() - new Date(a.completedAt ?? 0).getTime())
    .filter((t) => {
      const key = folderOf(t);
      const n = perFolder.get(key) ?? 0;
      perFolder.set(key, n + 1);
      return n < MAX_DONE_PER_FOLDER;
    })
    .map((t) => toPayload(t, true));

  return {
    tasks: [...open, ...done],
    folders: realFolders.map((f) => ({ id: f.id, name: f.name })),
    sections: [...realSections]
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .map((s) => ({ id: s.id, name: s.name, color: s.color || '#94a3b8', folderId: s.folderId || '' })),
  };
};
