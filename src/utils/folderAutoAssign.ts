/**
 * Puts tasks and notes that have no folder into an existing folder, so nothing
 * floats unfiled. Users can still move items anywhere afterwards; this only
 * touches items whose folder is missing or points at a folder that no longer exists.
 */
import type { Folder, Note, TodoItem } from '@/types/note';

const isInbox = (f: Pick<Folder, 'name' | 'isDefault'>) => f.isDefault || f.name?.trim().toLowerCase() === 'inbox';

/** First real (non-Inbox, top-level) folder, else first real folder. */
export const pickTargetFolder = <F extends Pick<Folder, 'id' | 'name' | 'isDefault' | 'parentId'>>(folders: F[]): F | undefined => {
  const real = folders.filter((f) => f.id && !isInbox(f));
  return real.find((f) => !f.parentId) ?? real[0] ?? folders.find(f => f.id);
};

export const assignOrphanTasks = (tasks: TodoItem[], folders: Folder[]): TodoItem[] => {
  const target = pickTargetFolder(folders);
  if (!target) return [];
  const known = new Set(folders.map((f) => f.id));
  return tasks
    .filter((t) => !t.groceryCategory && (!t.folderId || !known.has(t.folderId)))
    .map((t) => ({ ...t, folderId: target.id }));
};

export const assignOrphanNotes = (notes: Note[], folders: Folder[]): Note[] => {
  const known = new Set(folders.map((f) => f.id));
  const changed: Note[] = [];
  for (const n of notes) {
    if ((n as { isDeleted?: boolean }).isDeleted) continue;
    if (n.folderId && known.has(n.folderId)) continue;
    const target = pickTargetFolder(folders.filter((f) => !f.noteType || f.noteType === n.type));
    if (target) changed.push({ ...n, folderId: target.id });
  }
  return changed;
};

let running = false;
export const runFolderAutoAssign = async (): Promise<void> => {
  if (running) return;
  running = true;
  try {
    const [{ getSetting }, taskStorage, noteStorage] = await Promise.all([
      import('@/utils/settingsStorage'), import('@/utils/taskStorage'), import('@/utils/noteStorage'),
    ]);
    const [todoFolders, noteFolders] = await Promise.all([
      getSetting<Folder[] | null>('todoFolders', null), getSetting<Folder[] | null>('folders', null),
    ]);
    const tasks = assignOrphanTasks(await taskStorage.loadTasksFromDB(), todoFolders || []);
    if (tasks.length) await taskStorage.bulkPutTasksInDB(tasks);
    const notes = assignOrphanNotes(await noteStorage.loadNotesFromDB(), noteFolders || []);
    if (notes.length) await noteStorage.bulkPutNotesInDB(notes);
  } catch (e) {
    console.warn('[folders] auto-assign skipped', e);
  } finally {
    running = false;
  }
};

let started = false;
export const startFolderAutoAssign = () => {
  if (started || typeof window === 'undefined') return;
  started = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = () => { clearTimeout(timer); timer = setTimeout(() => { void runFolderAutoAssign(); }, 2500); };
  schedule();
  ['foldersUpdated', 'foldersRestored', 'settingsUpdated', 'tasksRestored', 'notesRestored', 'tasksUpdated', 'notesUpdated'].forEach((e) => window.addEventListener(e, schedule));
};
