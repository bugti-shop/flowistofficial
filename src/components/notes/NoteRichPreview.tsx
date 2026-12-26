import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import type { Note } from '@/types/note';
import { isNoteContentStub, loadNoteFromDB } from '@/utils/noteStorage';
import { getNoteRichPreview } from '@/utils/noteRichPreview';
import { ResolvedTaskImage } from '@/components/ResolvedTaskImage';
import { cn } from '@/lib/utils';
export function NoteRichPreview({ note }: { note: Note }) {
  useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const [fullNote, setFullNote] = useState<Note | null>(null);
  useEffect(() => {
    setFullNote(null);
    if (!isNoteContentStub(note) || !ref.current) return;
    let active = true;
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      void loadNoteFromDB(note.id).then(full => { if (active && full) setFullNote(full); }).catch(() => {});
    }, { rootMargin: '200px' });
    observer.observe(ref.current);
    return () => { active = false; observer.disconnect(); };
  }, [note.id, note.updatedAt, note.content]);
  const preview = useMemo(() => getNoteRichPreview(fullNote || note), [fullNote, note]);
  return <div ref={ref} className="notes-rich-preview">
    {preview.blocks.length > 0 && <div className="notes-rich-preview-lines">
      {preview.blocks.map((block, index) => <div key={index} className="notes-rich-preview-line">
        {block.kind === 'checklist' && <span aria-label={block.checked ? i18n.t("auto.completed_1798b", "Completed") : i18n.t("auto.notCompleted_2da0e", "Not completed")} className={cn('notes-preview-check', block.checked && 'notes-preview-check-done')}>{block.checked && <Check className="h-3 w-3" />}</span>}
        {block.kind === 'bullet' && <span aria-hidden="true" className="shrink-0">•</span>}
        {block.kind === 'number' && <span aria-hidden="true" className="shrink-0">{block.number}.</span>}
        <span className={block.kind === 'text' ? 'min-w-0' : 'min-w-0 truncate'}>{block.text}</span>
      </div>)}
    </div>}
    {preview.image && <ResolvedTaskImage srcRef={preview.image} alt={i18n.t("auto.noteAttachment_28ac7", "Note attachment")} className="notes-preview-image" />}
  </div>;
}
