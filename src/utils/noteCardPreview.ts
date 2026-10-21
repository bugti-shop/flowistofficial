import { getTextPreviewFromHtml } from '@/utils/contentPreview';
import type { Note } from '@/types/note';

const OPENING_WORDS = 8;

/** Preview shows the note's opening: its first sentence if short, otherwise its first words. */
export const getNoteCardPreview = (note: Note): string => {
  const raw = note.content || (note as Note & { __contentPreview?: string }).__contentPreview || '';
  const text = getTextPreviewFromHtml(raw.replace(/<\/(?:p|div|li|h[1-6])\s*>/gi, '\n'), 600)
    .replace(/\.{2,}|…/g, '.').trim();
  if (!text) return '';
  const first = text.match(/^[^.!?]+[.!?](?:["”’])?/)?.[0]?.trim();
  if (first && first.length <= 140) return first;
  const words = text.split(/\s+/);
  if (words.length <= OPENING_WORDS && text.length <= 140) return text;
  return words.slice(0, OPENING_WORDS).join(' ').replace(/[.,;:!?]+$/, '');
};
