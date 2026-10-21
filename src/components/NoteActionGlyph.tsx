import backIcon from '@/assets/note-icon-back.png';
import undoIcon from '@/assets/note-icon-undo.png';
import shareIcon from '@/assets/note-icon-share.png';
import editIcon from '@/assets/note-icon-compose.png';
import nibIcon from '@/assets/note-icon-nib.png';

/** Original PNG artwork bundled by Vite; no hosting or CSS-mask dependency. */
export const NoteActionGlyph = ({ kind, className }: {
  kind: 'back' | 'undo' | 'share' | 'sketch' | 'edit';
  className?: string;
}) => {
  const src = { back: backIcon, undo: undoIcon, share: shareIcon, edit: editIcon, sketch: nibIcon }[kind];
  return <img src={src} className={`note-action-png ${className || ''}`} alt="" aria-hidden="true" draggable={false} />;
};