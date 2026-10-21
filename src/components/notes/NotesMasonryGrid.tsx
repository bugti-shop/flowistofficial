import type { ReactNode } from 'react';
import type { Note } from '@/types/note';
/** Independent column flow keeps photo cards from stretching their neighbours. */
export function NotesMasonryGrid({ notes, renderCard }: { notes: Note[]; renderCard: (note: Note) => ReactNode }) {
  const columns = [notes.filter((_, i) => i % 2 === 0), notes.filter((_, i) => i % 2 === 1)];
  return <div className="notes-masonry-grid" data-notes-layout="masonry">
    {columns.map((column, i) => <div key={i} className="notes-masonry-column">
      {column.map(note => <div key={note.id} className="notes-masonry-item">{renderCard(note)}</div>)}
    </div>)}
  </div>;
}
