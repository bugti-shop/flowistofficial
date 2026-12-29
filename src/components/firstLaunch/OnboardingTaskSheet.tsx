import { useCallback, useEffect, useRef, useState } from 'react';
import { TaskInputSheet } from '@/components/TaskInputSheet';
import type { Folder, TaskSection, TodoItem } from '@/types/note';
import { getSetting, setSetting } from '@/utils/settingsStorage';
import { buildOnboardingSheetTask } from '@/lib/onboardingResult';

interface Props { open: boolean; onClose: () => void; onAdded: (task: TodoItem) => void }

/** The app's own task sheet, shown over onboarding so tasks made there are real tasks with every option. */
export default function OnboardingTaskSheet({ open, onClose, onAdded }: Props) {
  const [folders, setFolders] = useState<Folder[]>([]);
  const [sections, setSections] = useState<TaskSection[]>([]);
  const foldersRef = useRef(folders); foldersRef.current = folders;
  const sectionsRef = useRef(sections); sectionsRef.current = sections;

  useEffect(() => {
    let alive = true;
    void (async () => {
      const [savedFolders, savedSections] = await Promise.all([getSetting<Folder[] | null>('todoFolders', null), getSetting<TaskSection[]>('todoSections', [])]);
      if (!alive) return;
      if (Array.isArray(savedFolders)) setFolders(savedFolders);
      if (Array.isArray(savedSections)) setSections(savedSections);
    })().catch(() => {});
    return () => { alive = false; };
  }, []);

  const addFolder = useCallback((name: string, color?: string): string => {
    const now = new Date();
    const folder = { id: crypto.randomUUID(), name, color: color || '#db252d', isDefault: false, createdAt: now, updatedAt: now } as Folder;
    const next = [...foldersRef.current, folder];
    foldersRef.current = next; setFolders(next);
    void setSetting('todoFolders', next).catch(() => {});
    return folder.id;
  }, []);

  const ensureFolder = useCallback((rawName: string): string | null => {
    const name = (rawName || '').trim();
    if (!name) return null;
    return foldersRef.current.find((folder) => (folder.name || '').trim().toLowerCase() === name.toLowerCase())?.id || addFolder(name);
  }, [addFolder]);

  const ensureSection = useCallback((rawName: string, folderId?: string | null, folderlessOnly = false): string | null => {
    const name = (rawName || '').trim();
    if (!name) return null;
    const all = sectionsRef.current;
    const same = (section: TaskSection) => (section.name || '').trim().toLowerCase() === name.toLowerCase();
    const existing = all.find((section) => (section.folderId || null) === (folderId || null) && same(section)) || (!folderlessOnly ? all.find(same) : undefined);
    if (existing) return existing.id;
    const section = { id: crypto.randomUUID(), name, color: '#db252d', isCollapsed: false, order: Math.max(0, ...all.map((s) => s.order || 0)) + 1, folderId: folderId || undefined, updatedAt: new Date() } as TaskSection;
    const next = [...all, section];
    sectionsRef.current = next; setSections(next);
    void setSetting('todoSections', next).catch(() => {});
    return section.id;
  }, []);

  const addTask = useCallback(async (task: Omit<TodoItem, 'id' | 'completed'>) => {
    const item = buildOnboardingSheetTask(task, new Date(), crypto.randomUUID());
    const { saveTodoItem } = await import('@/utils/todoItemsStorage');
    await saveTodoItem(item);
    window.dispatchEvent(new Event('tasksUpdated'));
    onAdded(item);
  }, [onAdded]);

  return <TaskInputSheet isOpen={open} onClose={onClose} onAddTask={addTask} folders={folders} onCreateFolder={(name, color) => { addFolder(name, color); }} onEnsureFolder={ensureFolder} onEnsureSection={ensureSection} sections={sections} />;
}
