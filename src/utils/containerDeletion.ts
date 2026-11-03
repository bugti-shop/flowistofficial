import type { Folder, TaskSection, TodoItem } from '@/types/note';
import { getDescendantFolderIds } from './folderHelpers';

/** Empty lists are intentional, not missing settings to bootstrap again. */
export const hasSavedContainerList = (value: unknown): value is unknown[] => Array.isArray(value);

export const folderDeletionPlan = (folders: Folder[], folderId: string) => {
  const removedIds = new Set([folderId, ...getDescendantFolderIds(folders, folderId)]);
  const remaining = folders.filter(folder => !removedIds.has(folder.id));
  const fallbackId = [...remaining].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())[0]?.id;
  return { removedIds, remaining, fallbackId };
};

export const removeTaskSection = (sections: TaskSection[], tasks: TodoItem[], sectionId: string) => {
  const remaining = sections.filter(section => section.id !== sectionId)
    .sort((a, b) => a.order - b.order).map((section, order) => ({ ...section, order }));
  const items = tasks.map(task => {
    if (task.sectionId !== sectionId) return task;
    const fallback = remaining.find(section => (section.folderId || null) === (task.folderId || null));
    return { ...task, sectionId: fallback?.id };
  });
  return { remaining, items };
};