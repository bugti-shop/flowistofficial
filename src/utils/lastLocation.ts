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

type ResumeRecord = { id?: string; path?: string; editing?: boolean };

const readResume = (): ResumeRecord | null => {
  try {
    const raw = localStorage.getItem(NOTE_KEY);
    return raw ? JSON.parse(raw) as ResumeRecord : null;
  } catch { return null; }
};

export const setResumeNote = (id: string | null, path?: string, editing = false) => {
  try {
    if (id) localStorage.setItem(NOTE_KEY, JSON.stringify({ id, path, editing }));
    else localStorage.removeItem(NOTE_KEY);
  } catch { /* ignore */ }
};

export const getResumeNote = (path: string): string | null => {
  const v = readResume();
  return v?.id && v.path === path ? v.id : null;
};

const DRAFT_KEY = 'flowist_note_draft_v1';

/** Synchronous snapshot of the note open in the editor, so an app kill never loses typing. */
export const saveNoteDraft = (note: { id: string } & Record<string, unknown>) => {
  try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ note, savedAt: Date.now() })); } catch { /* quota */ }
};

export const clearNoteDraft = () => {
  try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
};

export const readNoteDraft = <T>(id: string): { note: T; savedAt: number } | null => {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as { note?: Record<string, unknown> & { id?: string }; savedAt?: number };
    if (!v.note || v.note.id !== id || !v.savedAt) return null;
    const note = { ...v.note } as Record<string, unknown>;
    for (const key of ['createdAt', 'updatedAt', 'reminderTime']) {
      if (typeof note[key] === 'string') note[key] = new Date(note[key] as string);
    }
    return { note: note as T, savedAt: v.savedAt };
  } catch { return null; }
};

/** Picks the newer of the stored note and the crash-safe draft snapshot. */
export const pickResumedNote = <T extends { id: string; updatedAt?: Date | string }>(stored: T | undefined, draft: { note: T; savedAt: number } | null): T | undefined => {
  if (!draft) return stored;
  if (!stored) return draft.note;
  const storedAt = stored.updatedAt ? new Date(stored.updatedAt).getTime() : 0;
  return draft.savedAt > storedAt ? { ...stored, ...draft.note } : stored;
};

let pendingResumeEditingId: string | null = null;
/** True once when the editor reopens a note the user was editing before the app closed. */
export const consumeResumeEditing = (id: string | undefined): boolean => {
  if (!id || pendingResumeEditingId !== id) return false;
  pendingResumeEditingId = null;
  return true;
};

let resumeConsumed = false;
let resumeWaits = 0;

/** Reopens the note editor the user left open when the app was closed (once per launch). */
export const useResumeNoteEditor = <T extends { id: string; updatedAt?: Date | string }>(notes: T[], open: (note: T) => void) => {
  const openRef = useRef(open);
  openRef.current = open;
  useEffect(() => {
    if (resumeConsumed) return;
    const record = readResume();
    if (!record?.id || record.path !== window.location.pathname) { resumeConsumed = true; return; }
    const found = notes.find(n => n.id === record.id);
    const draft = readNoteDraft<T>(record.id);
    // Wait briefly for the notes list to load before falling back to the draft alone.
    if (!found && !draft) { if (notes.length > 0 || ++resumeWaits > 3) resumeConsumed = notes.length > 0; return; }
    if (!found && notes.length === 0 && resumeWaits++ < 2) return;
    const target = pickResumedNote(found, draft);
    if (!target) return;
    resumeConsumed = true;
    if (record.editing) pendingResumeEditingId = target.id;
    openRef.current(target);
  }, [notes]);
};
