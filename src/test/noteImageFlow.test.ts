import { describe, expect, it } from 'vitest';
import { createNoteImage, placeLegacyNoteImages, serializeNoteImages } from '@/utils/noteImageFlow';
const image = { id: 'photo-1', src: 'idb:image:photo', x: 20, y: 160, width: 200, height: 120, naturalWidth: 1000, naturalHeight: 600 };

describe('note document images', () => {
  it('keeps the original media reference and resized dimensions across serialization', () => {
    const root = document.createElement('div');
    const block = createNoteImage(image);
    root.append(block);
    const img = block.querySelector('img');
    img?.setAttribute('data-note-media-ref', image.src);
    img?.setAttribute('src', 'blob:temporary-url');
    const saved = document.createElement('div'); saved.innerHTML = serializeNoteImages(root.innerHTML);
    expect(saved.querySelector('img')?.getAttribute('src')).toBe('idb:image:photo');
    expect(saved.querySelector('img')?.width).toBe(200);
    expect(saved.querySelector('img')?.height).toBe(120);
  });
  it('migrates each old photo once without changing paragraph text', () => {
    const root = document.createElement('div'); root.innerHTML = '<p>Before</p><p>After</p>';
    placeLegacyNoteImages(root, [image]); placeLegacyNoteImages(root, [image]);
    expect(root.querySelectorAll('.note-flow-image')).toHaveLength(1);
    expect(Array.from(root.querySelectorAll('p')).map(p => p.textContent)).toEqual(['Before', 'After']);
    expect(root.querySelector('.note-flow-image')?.getAttribute('contenteditable')).toBe('false');
  });
  it('never saves image selection controls as note content', () => {
    const root = document.createElement('div'); const block = createNoteImage(image);
    block.setAttribute('data-selected', 'true');
    const controls = document.createElement('div'); controls.setAttribute('data-note-image-controls', 'true'); controls.textContent = 'Delete image'; block.append(controls); root.append(block);
    const saved = serializeNoteImages(root.innerHTML);
    expect(saved).not.toContain('Delete image');
    expect(saved).not.toContain('data-selected');
    expect(saved).toContain('idb:image:photo');
  });
});