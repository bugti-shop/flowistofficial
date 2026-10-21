import { forwardRef } from 'react';
import { FloatingAddButton } from '@/components/FloatingAddButton';

/** Calendar add button — reuses the shared Today floating add control. */
export const NotesCalendarFab = forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement>>(
  (props, ref) => <FloatingAddButton ref={ref} {...props} />,
);
NotesCalendarFab.displayName = 'NotesCalendarFab';
