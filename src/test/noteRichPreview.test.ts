import { describe, expect, it } from 'vitest';
import { getNoteRichPreview } from '@/utils/noteRichPreview';
import type { Note } from '@/types/note';

const note = (content: string, extra: Partial<Note> = {}): Note => ({ id: 'preview', title: 'My note', type: 'regular', content, voiceRecordings: [], createdAt: new Date(), updatedAt: new Date(), ...extra });

describe('rich note opening content', () => {
  it('keeps only the first three content blocks', () => {
    expect(getNoteRichPreview(note('<p>First</p><p>Second</p><p>Third</p><p>Fourth</p>')).blocks.map(block => block.text)).toEqual(['First', 'Second', 'Third']);
  });
  it('preserves actual checklist text and completion', () => {
    const result = getNoteRichPreview(note('<ul class="checklist"><li class="checklist-item"><input type="checkbox" checked><span class="checklist-text">Drink water</span></li><li class="checklist-item"><input type="checkbox"><span class="checklist-text">Read a book</span></li></ul>'));
    expect(result.blocks.map(({kind, text, checked}) => ({kind, text, checked}))).toEqual([{kind: 'checklist', text: 'Drink water', checked: true}, {kind: 'checklist', text: 'Read a book', checked: false}]);
  });
  it('preserves bullet points rather than inventing a summary', () => {
    expect(getNoteRichPreview(note('<ul><li>Offline sync</li><li>Widgets</li></ul>')).blocks.map(({kind,text}) => ({kind,text}))).toEqual([{kind: 'bullet', text: 'Offline sync'}, {kind: 'bullet', text: 'Widgets'}]);
  });
  it('uses the user image even after the first three paragraphs', () => {
    expect(getNoteRichPreview(note('<p>A</p><p>B</p><p>C</p><img src="idb:image:photo">')).image).toBe('idb:image:photo');
  });
  it('supports floating and separately attached images', () => {
    expect(getNoteRichPreview(note('', { images: ['data:image/png;base64,photo'] })).image).toBe('data:image/png;base64,photo');
    expect(getNoteRichPreview(note('', { floatingImages: [{id: 'img', src: 'idb:image:floating', x: 0, y: 0, width: 100, height: 100, naturalWidth: 100, naturalHeight: 100}] })).image).toBe('idb:image:floating');
  });
});