import { describe, expect, it } from 'vitest';
import { attachNoteSketch, splitNoteSketch } from '@/utils/noteSketchAttachment';
import { getNoteCardPreview } from '@/utils/noteCardPreview';
import type { Note } from '@/types/note';

describe('same-note Sketch attachment', () => {
  const html = '<p>My original regular note.</p>';
  const sketch = JSON.stringify({ layers: [{ strokes: [{ tool: 'pen', points: [{ x: 4, y: 8 }] }] }], title: 'Quotes " and <tags>' });
  it('restores the exact drawing with the original text', () => {
    expect(splitNoteSketch(attachNoteSketch(html, sketch))).toEqual({ html, sketch });
  });
  it('replaces the attachment instead of adding another', () => {
    expect(splitNoteSketch(attachNoteSketch(attachNoteSketch(html, sketch), 'updated'))).toEqual({ html, sketch: 'updated' });
  });
  it('keeps preview text free of drawing JSON', () => {
    const note = { type: 'regular', content: attachNoteSketch(html, sketch) } as Note;
    expect(getNoteCardPreview(note)).toBe('My original regular note.');
  });
  it('keeps drawings without text out of text previews', () => {
    expect(getNoteCardPreview({ type: 'regular', content: attachNoteSketch('', sketch) } as Note)).toBe('');
  });
  it('leaves legacy regular content unchanged', () => {
    expect(splitNoteSketch(html)).toEqual({ html, sketch: '' });
  });
});
