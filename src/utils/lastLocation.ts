import { useEffect, useRef } from 'react';

const PATH_KEY = 'flowist_last_path_v1';
const NOTE_KEY = 'flowist_resume_note_v1';

const SKIP = [/^\/$/, /^\/landing/, /^\/auth/, /^\/w\//, /^\/p\//, /^\/invite/, /^\/premium-unlock/, /^\/quick-add/, /^\/clip/, /^\/webclipper/, /^\/dev\//, /^\/admin/];

export const isResumablePath = (path: string) => !!path && !SKIP.some(r => r.test(path));

export const saveLastPath = (pathname: string, search = '') => {
  if (!isResumablePath(pathname)) return;
  try { localStorage.setItem(PATH_KEY, pathname + search); } catch { /* ignore */ }
};

export const getLastPath = (): string | null => {
  try {
    const p = localStorage.getItem(PATH_KEY);
    return p && isResumablePath(p.split('?')[0]) ? p : null;
  } catch { return null; }
};

export const setResumeNote = (id: string | null, path?: string) => {
  try {
    if (id) localStorage.setItem(NOTE_KEY, JSON.stringify({ id, path }));
    else localStorage.removeItem(NOTE_KEY);
  } catch { /* ignore */ }
};

export const getResumeNote = (path: string): string | null => {
  try {
    const raw = localStorage.getItem(NOTE_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as { id?: string; path?: string };
    return v.id && v.path === path ? v.id : null;
  } catch { return null; }
};

let resumeConsumed = false;

/** Reopens the note editor the user left open when the app was closed (once per launch). */
export const useResumeNoteEditor = <T extends { id: string }>(notes: T[], open: (note: T) => void) => {
  const openRef = useRef(open);
  openRef.current = open;
  useEffect(() => {
    if (resumeConsumed || notes.length === 0) return;
    const id = getResumeNote(window.location.pathname);
    if (!id) { resumeConsumed = true; return; }
    const found = notes.find(n => n.id === id);
    if (!found) return;
    resumeConsumed = true;
    openRef.current(found);
  }, [notes]);
};
