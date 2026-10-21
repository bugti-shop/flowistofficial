import { describe, expect, it } from 'vitest';
import { getNoteCardPreview } from '@/utils/noteCardPreview';
import type { Note } from '@/types/note';

const makeNote = (content: string): Note => ({ id: 'sample', content, type: 'regular', title: 'Test', voiceRecordings: [], createdAt: new Date(), updatedAt: new Date() });
const preview = (content: string) => getNoteCardPreview(makeNote(content));
describe('Notes card previews', () => {
  it('shows the first short sentence', () => {
    expect(preview('<p>Education helps us grow.</p><p>Learning builds a brighter future.</p>')).toBe('Education helps us grow.');
  });
  it('prefers full content over a cached preview', () => {
    const note = { ...makeNote('Life matters.'), __contentPreview: 'Life mat...' };
    expect(getNoteCardPreview(note)).toBe('Life matters.');
  });
  it('shows short unpunctuated notes whole', () => expect(preview('Buy milk')).toBe('Buy milk'));
  it('shows the opening words of a long note instead of nothing', () => {
    expect(preview('Learning '.repeat(500) + 'matters.')).toBe('Learning Learning Learning Learning Learning Learning Learning Learning');
  });
  it('removes ellipses', () => expect(preview('We can do it...')).not.toMatch(/\.{2,}|…/));
});
