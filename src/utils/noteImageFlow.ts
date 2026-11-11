import { FloatingImage } from '@/types/note';

export const NOTE_IMAGE_CLASS = 'note-flow-image';

export function createNoteImage(image: FloatingImage): HTMLElement {
  const block = document.createElement('div');
  block.className = NOTE_IMAGE_CLASS;
  block.setAttribute('contenteditable', 'false');
  block.setAttribute('data-id', image.id);
  block.style.width = `${image.width}px`;
  // Legacy coordinates included the editor's 16px body inset.
  block.style.marginLeft = `${Math.max(0, image.x - 16)}px`;
  const img = document.createElement('img');
  img.src = image.src;
  img.alt = 'Note image';
  img.width = image.width;
  img.height = image.height;
  img.draggable = false;
  block.append(img);
  return block;
}

/** Convert old screen-coordinate photos to document blocks, without changing text. */
export function placeLegacyNoteImages(root: HTMLElement, images: FloatingImage[], bodyOffset = 0): void {
  const origin = root.getBoundingClientRect().top - root.scrollTop;
  const children = Array.from(root.children).filter(el => !el.classList.contains(NOTE_IMAGE_CLASS));
  for (const image of [...images].sort((a, b) => a.y - b.y)) {
    if (Array.from(root.querySelectorAll(`.${NOTE_IMAGE_CLASS}`)).some(el => el.getAttribute('data-id') === image.id)) continue;
    const targetY = image.y - bodyOffset;
    const next = children.find(el => el.getBoundingClientRect().bottom - origin > targetY + 8);
    const block = createNoteImage(image);
    // Place after an intersecting paragraph, never over its remaining lines.
    if (next) next.after(block);
    else root.append(block);
  }
}

/** Selection chrome is ephemeral; only image order, size and alignment are saved. */
export function serializeNoteImages(html: string): string {
  if (!html.includes(NOTE_IMAGE_CLASS)) return html;
  const root = document.createElement('div');
  root.innerHTML = html;
  root.querySelectorAll('[data-note-image-controls]').forEach(el => el.remove());
  root.querySelectorAll<HTMLElement>(`.${NOTE_IMAGE_CLASS}`).forEach(el => {
    el.removeAttribute('data-selected');
    el.querySelectorAll('img[data-note-media-ref]').forEach(img => {
      const ref = img.getAttribute('data-note-media-ref');
      if (ref) img.setAttribute('src', ref);
      img.removeAttribute('data-note-media-ref');
    });
  });
  return root.innerHTML;
}