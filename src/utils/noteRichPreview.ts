import type { Note } from '@/types/note';
export interface NotePreviewBlock {
  kind: 'text' | 'checklist' | 'bullet' | 'number';
  text: string;
  checked?: boolean;
  number?: number;
}
/** Only real opening content; no executable HTML or editor controls. */
export function getNoteRichPreview(note: Note): { blocks: NotePreviewBlock[]; image?: string } {
  const root = document.createElement('div');
  root.innerHTML = note.content || '';
  root.querySelectorAll('script, style, button, .voice-recording, [data-note-sketch], [data-sketch-attachment]').forEach(el => el.remove());
  const image = root.querySelector('img')?.getAttribute('src') || note.floatingImages?.[0]?.src || note.images?.[0];
  const blocks: NotePreviewBlock[] = [];
  const clean = (text: string) => text.replace(/\s+/g, ' ').trim();
  const visit = (node: Node) => {
    if (blocks.length >= 3) return;
    if (node.nodeType === Node.TEXT_NODE) {
      const text = clean(node.textContent || '');
      if (text) blocks.push({ kind: 'text', text });
      return;
    }
    if (!(node instanceof HTMLElement) || node.matches('img, input, svg, canvas')) return;
    if (node.matches('li, .checklist-item')) {
      const text = clean(node.querySelector('.checklist-text')?.textContent || node.textContent || '');
      if (!text) return;
      const checkbox = node.querySelector('input[type="checkbox"]');
      const checklist = !!checkbox || node.matches('.checklist-item, [data-type="taskItem"]') || node.parentElement?.matches('.checklist, [data-type="taskList"]');
      const ordered = node.parentElement?.tagName === 'OL';
      blocks.push({ kind: checklist ? 'checklist' : ordered ? 'number' : 'bullet', text,
        checked: checkbox?.hasAttribute('checked') || node.classList.contains('checked') || node.getAttribute('data-checked') === 'true',
        number: ordered ? Array.from(node.parentElement?.children || []).indexOf(node) + Number(node.parentElement?.getAttribute('start') || 1) : undefined });
      return;
    }
    if (node.querySelector('li, .checklist-item') || node.children.length > 0 && !node.matches('p, h1, h2, h3, h4, h5, h6, blockquote, pre')) {
      node.childNodes.forEach(visit);
      return;
    }
    const text = clean(node.textContent || '');
    if (text) blocks.push({ kind: 'text', text });
  };
  root.childNodes.forEach(visit);
  if (blocks.length === 0 && note.todoItems?.length) {
    note.todoItems.slice(0, 3).forEach(item => blocks.push({ kind: 'checklist', text: item.text, checked: item.completed }));
  }
  return { blocks, image };
}
