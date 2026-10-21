import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { loadNoteFromDB } from '@/utils/noteStorage';
import { getNoteCardPreview } from '@/utils/noteCardPreview';

/** Shows the note's opening text on a single line. */
export function NotePreviewText({ text, noteId }: { text: string; noteId?: string }) {
  const [restored, setRestored] = useState('');
  useEffect(() => {
    setRestored('');
    if (!noteId) return;
    let active = true;
    void loadNoteFromDB(noteId).then(note => {
      if (active && note) setRestored(getNoteCardPreview(note));
    }).catch(() => {});
    return () => { active = false; };
  }, [text, noteId]);
  const preview = restored || text;
  return <span className="min-w-0 flex-1 truncate text-[13px] leading-5">{preview}</span>;
}