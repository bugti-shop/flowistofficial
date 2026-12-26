import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import { useRef, useEffect, forwardRef, useImperativeHandle } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { FloatingImage } from '@/types/note';
import { Button } from '@/components/ui/button';
import { Trash2, Move } from 'lucide-react';
import { createNoteImage, NOTE_IMAGE_CLASS, placeLegacyNoteImages, serializeNoteImages } from '@/utils/noteImageFlow';
import { genId } from '@/utils/genId';
import { toast } from 'sonner';

export interface FloatingImageLayerHandle { triggerAdd: () => void }
interface FloatingImageLayerProps {
  images: FloatingImage[];
  onChange: (images: FloatingImage[]) => void;
  containerRef: React.RefObject<HTMLDivElement>;
  onContentChange: (content: string) => void;
}

/** Photos live inside the editable document; only their controls are temporary. */
export const FloatingImageLayer = forwardRef<FloatingImageLayerHandle, FloatingImageLayerProps>(({ images, onChange, containerRef, onContentChange }, ref) => {
  useTranslation();
  const fileRef = useRef<HTMLInputElement>(null);
  const selectionRef = useRef<Range | null>(null);
  const rootsRef = useRef<Map<HTMLElement, Root>>(new Map());
  const selectedRef = useRef<HTMLElement | null>(null);
  const publishRef = useRef(onContentChange);
  publishRef.current = onContentChange;
  const publish = () => {
    const editor = containerRef.current;
    if (editor) {
      const html = serializeNoteImages(editor.innerHTML);
      publishRef.current(html);
      editor.dispatchEvent(new Event('input', { bubbles: true }));
    }
  };
  useImperativeHandle(ref, () => ({ triggerAdd: () => fileRef.current?.click() }), []);

  useEffect(() => {
    const editor = containerRef.current;
    if (!editor) return;
    // The rich editor installs saved HTML in its own effect first.
    const migrationFrame = requestAnimationFrame(() => {
      if (!images.length) return;
      const title = editor.parentElement?.querySelector('.title-input');
      const bodyOffset = title ? editor.getBoundingClientRect().top - title.getBoundingClientRect().top : 0;
      placeLegacyNoteImages(editor, images, bodyOffset);
      publish();
      onChange([]);
    });
    const hydrate = () => {
      editor.querySelectorAll<HTMLElement>(`.${NOTE_IMAGE_CLASS}`).forEach(block => {
        block.contentEditable = 'false';
        const img = block.querySelector('img');
        const src = img?.getAttribute('src') || img?.getAttribute('data-note-media-ref');
        if (src?.startsWith('idb:') || src?.startsWith('fs:')) {
          img?.setAttribute('data-note-media-ref', src);
          void import('@/utils/taskMediaStorage').then(async ({ resolveTaskMediaUrl }) => {
            const url = await resolveTaskMediaUrl(src);
            if (img && editor.contains(img) && url) img.src = url;
          });
        }
      });
    };
    hydrate();
    const observer = new MutationObserver(hydrate);
    observer.observe(editor, { childList: true, subtree: true });
    const clear = () => {
      selectedRef.current?.removeAttribute('data-selected');
      selectedRef.current = null;
      for (const [host, root] of rootsRef.current) { root.unmount(); host.remove(); }
      rootsRef.current.clear();
    };
    const saveRange = () => {
      const sel = window.getSelection();
      if (sel?.rangeCount && editor.contains(sel.getRangeAt(0).commonAncestorContainer)) selectionRef.current = sel.getRangeAt(0).cloneRange();
    };
    const pointer = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      const block = target?.closest<HTMLElement>(`.${NOTE_IMAGE_CLASS}`);
      if (!block || !editor.contains(block)) { clear(); return; }
      if (target?.closest('[data-note-image-controls]')) return;
      // A finger swipe on a photo must still scroll the document.
      if (event.pointerType !== 'touch') event.preventDefault();
      if (selectedRef.current === block) return;
      clear();
      selectedRef.current = block;
      block.setAttribute('data-selected', 'true');
      const host = document.createElement('div');
      host.setAttribute('data-note-image-controls', 'true');
      host.contentEditable = 'false';
      block.append(host);
      const root = createRoot(host);
      rootsRef.current.set(host, root);
      root.render(<>
        <Button size="icon" variant="destructive" className="note-image-delete" aria-label={i18n.t("auto.deleteImage_ffc27", "Delete image")} title={i18n.t("auto.deleteImage_ffc27", "Delete image")} onClick={() => { clear(); block.remove(); publish(); }}><Trash2 className="h-3 w-3" /></Button>
        <Button size="icon" variant="default" className="note-image-move" aria-label={i18n.t("auto.moveImage_a97c8", "Move image")} title={i18n.t("auto.moveImage_a97c8", "Move image")} onPointerDown={event => {
          event.preventDefault(); event.stopPropagation();
          const handle = event.currentTarget; handle.setPointerCapture(event.pointerId);
          const startX = event.clientX; const startY = event.clientY;
          const left = parseFloat(block.style.marginLeft) || 0;
          const move = (e: PointerEvent) => { block.style.marginLeft = `${Math.max(0, Math.min(editor.clientWidth - block.offsetWidth - 32, left + e.clientX - startX))}px`; };
          const end = (e: PointerEvent) => {
            handle.removeEventListener('pointermove', move); handle.removeEventListener('pointerup', end); handle.removeEventListener('pointercancel', end);
            if (Math.abs(e.clientY - startY) > 12) {
              const siblings = Array.from(editor.children).filter(el => el !== block);
              const next = siblings.find(el => el.getBoundingClientRect().top + el.getBoundingClientRect().height / 2 > e.clientY);
              if (next) editor.insertBefore(block, next); else editor.append(block);
            }
            publish();
          };
          handle.addEventListener('pointermove', move); handle.addEventListener('pointerup', end); handle.addEventListener('pointercancel', end);
        }}><Move className="h-3 w-3" /></Button>
        {(['nw','ne','sw','se'] as const).map(corner => <span key={corner} className={`note-image-resize note-image-resize-${corner}`} role="slider" aria-label={i18n.t("auto.resizeImage_788bc", "Resize image {{v0}}", { v0: corner })} tabIndex={0} onPointerDown={event => {
          event.preventDefault(); event.stopPropagation();
          const handle = event.currentTarget; handle.setPointerCapture(event.pointerId);
          const startX = event.clientX; const width = block.offsetWidth;
          const image = block.querySelector('img');
          const ratio = image && image.width ? image.height / image.width : 1;
          const move = (e: PointerEvent) => {
            const size = Math.round(Math.max(40, Math.min(editor.clientWidth - 32 - (parseFloat(block.style.marginLeft) || 0), width + (e.clientX - startX) * (corner.includes('w') ? -1 : 1))));
            block.style.width = `${size}px`;
            if (image) { image.width = size; image.height = Math.round(size * ratio); }
          };
          const end = () => { handle.removeEventListener('pointermove', move); handle.removeEventListener('pointerup', end); handle.removeEventListener('pointercancel', end); publish(); };
          handle.addEventListener('pointermove', move); handle.addEventListener('pointerup', end); handle.addEventListener('pointercancel', end);
        }} />)}
      </>);
    };
    document.addEventListener('pointerdown', pointer, true);
    document.addEventListener('selectionchange', saveRange);
    return () => { cancelAnimationFrame(migrationFrame); observer.disconnect(); document.removeEventListener('pointerdown', pointer, true); document.removeEventListener('selectionchange', saveRange); clear(); };
  }, [containerRef, images, onChange]);

  return <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={event => {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 10 * 1024 * 1024) { toast.error(i18n.t("auto.chooseAnImageSmallerThan_71f3c", "Choose an image smaller than 10 MB")); return; }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const src = reader.result; const image = new Image();
      image.onload = () => {
        const editor = containerRef.current; if (!editor) return;
        const scale = Math.min(1, 280 / image.naturalWidth, 280 / image.naturalHeight, (editor.clientWidth - 32) / image.naturalWidth);
        const block = createNoteImage({ id: genId(), src, x: 16, y: 0, width: Math.round(image.naturalWidth * scale), height: Math.round(image.naturalHeight * scale), naturalWidth: image.naturalWidth, naturalHeight: image.naturalHeight });
        const range = selectionRef.current;
        let anchor = range?.startContainer instanceof Element ? range.startContainer : range?.startContainer.parentElement;
        while (anchor && anchor.parentElement !== editor && anchor !== editor) anchor = anchor.parentElement;
        if (anchor && anchor !== editor && editor.contains(anchor)) anchor.after(block); else editor.append(block);
        if (!block.nextSibling) { const p = document.createElement('p'); p.append(document.createElement('br')); editor.append(p); }
        publish();
      };
      image.src = src;
    };
    reader.readAsDataURL(file);
  }} />;
});
FloatingImageLayer.displayName = 'FloatingImageLayer';