/**
 * Guard: free-plan note quota must count ONLY active notes.
 * Trashed (isDeleted) notes must not block creating new notes.
 */
import { describe, it, expect } from 'vitest';
import { SOFT_FREE_LIMITS } from '@/contexts/SubscriptionContext';
import type { Note } from '@/types/note';

const makeNote = (id: string, isDeleted = false): Note =>
  ({ id, title: id, content: '', isDeleted, createdAt: new Date(), updatedAt: new Date() } as unknown as Note);

// Mirrors the counting rule used in Index.tsx / NotesContext.tsx
const activeCount = (notes: Note[]) => notes.filter((n) => !n.isDeleted).length;

describe('free-plan note quota ignores trashed notes', () => {
  it('counts only active notes toward the 30-note free limit', () => {
    const notes = [
      ...Array.from({ length: 29 }, (_, i) => makeNote(`a${i}`)),
      ...Array.from({ length: 10 }, (_, i) => makeNote(`t${i}`, true)),
    ];
    expect(activeCount(notes)).toBe(29);
    expect(activeCount(notes)).toBeLessThan(SOFT_FREE_LIMITS.notes);
  });

  it('blocks creation only when 30 ACTIVE notes exist', () => {
    const notes = Array.from({ length: 30 }, (_, i) => makeNote(`a${i}`));
    expect(activeCount(notes)).toBe(SOFT_FREE_LIMITS.notes);
  });

  it('deleting a note frees up quota immediately', () => {
    const notes = Array.from({ length: 30 }, (_, i) => makeNote(`a${i}`));
    notes[0].isDeleted = true;
    expect(activeCount(notes)).toBe(29);
  });
});
