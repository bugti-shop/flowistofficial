import type { NoteType } from '@/types/note';

export const ACTIVE_NOTE_TYPES: NoteType[] = ['regular', 'sketch'];
export const DEFAULT_NEW_NOTE_TYPE: NoteType = 'regular';
export const resolveNewNoteType = (type: NoteType): NoteType => type === 'sketch' ? 'sketch' : DEFAULT_NEW_NOTE_TYPE;
export const opensInReadingMode = (type: NoteType): boolean => type !== 'sketch';
export const isEditingTap = (tapCount: number): boolean => tapCount >= 2;
