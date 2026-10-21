import { describe, expect, it, vi } from 'vitest';
vi.mock('@/utils/taskMediaStorage', () => ({
  isTaskMediaRef: (src: string) => src.startsWith('idb:image:'),
  resolveTaskMediaUrl: vi.fn(async () => 'data:image/png;base64,aGVsbG8='),
}));
import { prepareNoteReadingHtml, hydrateNoteReadingImages } from '@/utils/noteReadingMedia';
describe('Notes reading images', () => {
  it('resolves saved local images without entering editing mode', async () => {
    const root = document.createElement('div');
    root.innerHTML = prepareNoteReadingHtml('<p>Photo</p><img src="idb:image:saved-photo">');
    await hydrateNoteReadingImages(root);
    expect(root.querySelector('img')?.getAttribute('src')).toBe('data:image/png;base64,aGVsbG8=');
  });
  it('keeps unsafe executable image URLs out of the reader', () => {
    const root = document.createElement('div');
    root.innerHTML = prepareNoteReadingHtml('<img src="javascript:alert(1)" onerror="alert(1)">');
    expect(root.querySelector('img')?.getAttribute('src')).toBeNull();
    expect(root.querySelector('img')?.hasAttribute('onerror')).toBe(false);
  });
});