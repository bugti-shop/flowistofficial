import { beforeEach, describe, expect, it } from 'vitest';
import { clearNoteDraft, pickResumedNote, readNoteDraft, saveNoteDraft } from '@/utils/lastLocation';

describe('note resume after a sudden close', () => {
  beforeEach(() => clearNoteDraft());
  it('restores a never-saved new note from its draft', () => {
    saveNoteDraft({ id: 'n1', title: 'Draft', content: '<p>typed</p>', updatedAt: new Date().toISOString() });
    const draft = readNoteDraft<{ id: string; title: string }>('n1');
    expect(pickResumedNote(undefined, draft)?.title).toBe('Draft');
  });
  it('prefers the draft when it is newer than the stored note', () => {
    const stored = { id: 'n1', content: 'old', updatedAt: new Date(Date.now() - 60_000) };
    expect(pickResumedNote(stored, { note: { ...stored, content: 'new' }, savedAt: Date.now() })?.content).toBe('new');
  });
  it('keeps the stored note when it is newer than the draft', () => {
    const stored = { id: 'n1', content: 'saved', updatedAt: new Date() };
    expect(pickResumedNote(stored, { note: { ...stored, content: 'stale' }, savedAt: Date.now() - 60_000 })?.content).toBe('saved');
  });
  it('ignores a draft for a different note', () => {
    saveNoteDraft({ id: 'other', content: 'x' });
    expect(readNoteDraft('n1')).toBeNull();
  });
});
