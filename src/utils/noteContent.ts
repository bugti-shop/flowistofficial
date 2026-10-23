import type { Note } from '@/types/note';
import { splitNoteSketch } from './noteSketchAttachment';
function text(value: unknown) {
  return typeof value === 'string' && value.replace(/<[^>]*>/g, '').replace(/&(?:nbsp|#160|#x[aA]0);/g, ' ').replace(/[\s\u200B-\u200D\uFEFF]/g, '').length > 0;
}
export function hasSketchContent(value: string): boolean {
  try {
    const data = JSON.parse(value);
    const layers = [...(Array.isArray(data.layers) ? data.layers : []), ...(Array.isArray(data.pages) ? data.pages.flat() : [])];
    return layers.some(layer => ['strokes', 'images', 'washiTapes'].some(key => Array.isArray(layer?.[key]) && layer[key].length > 0) || ['textAnnotations', 'stickyNotes'].some(key => Array.isArray(layer?.[key]) && layer[key].some((item: { text?: string; content?: string }) => text(item.text ?? item.content)))) || !!data.audioRecording?.dataUrl || !!data.videoUrl;
  } catch { return false; }
}
export function hasMeaningfulNoteContent(note: Partial<Note>): boolean {
  if (text(note.title) || text(note.codeContent)) return true;
  if ([note.images, note.floatingImages, note.voiceRecordings, note.attachments].some(items => Array.isArray(items) && items.length > 0)) return true;
  const content = note.content ?? '';
  if (note.type === 'sketch') return hasSketchContent(content);
  const { html, sketch } = splitNoteSketch(content);
  return text(html) || /<(?:img|audio|video)\b[^>]*\bsrc\s*=\s*["'][^"']+/i.test(html) || hasSketchContent(sketch);
}
