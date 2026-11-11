import { sanitizeForDisplay } from '@/lib/sanitize';
import { isTaskMediaRef, resolveTaskMediaUrl } from '@/utils/taskMediaStorage';
export function prepareNoteReadingHtml(html: string): string {
  const root = document.createElement('div');
  root.innerHTML = html;
  root.querySelectorAll('[data-note-image-controls]').forEach(el => el.remove());
  root.querySelectorAll<HTMLElement>('.note-flow-image, .resizable-image-wrapper').forEach(el => {
    el.removeAttribute('data-selected');
    el.style.outline = 'none';
  });
  root.querySelectorAll('img').forEach(img => {
    const src = img.getAttribute('src') || '';
    if (isTaskMediaRef(src)) {
      img.setAttribute('data-note-media-ref', src);
      img.removeAttribute('src');
    }
  });
  return sanitizeForDisplay(root.innerHTML);
}
export async function hydrateNoteReadingImages(root: HTMLElement): Promise<void> {
  await Promise.all(Array.from(root.querySelectorAll<HTMLImageElement>('img[data-note-media-ref]')).map(async img => {
    const ref = img.getAttribute('data-note-media-ref');
    if (!ref || !isTaskMediaRef(ref)) return;
    const url = await resolveTaskMediaUrl(ref);
    if (root.contains(img) && url && !isTaskMediaRef(url)) img.src = url;
  }));
}