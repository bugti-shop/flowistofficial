import { forwardRef } from 'react';
import { FloatingAddButton } from '@/components/FloatingAddButton';

/** Calendar add button — reuses the shared Today floating add control. */
export const TodoCalendarFab = forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement>>(
  (props, ref) => <FloatingAddButton ref={ref} {...props} />,
);
TodoCalendarFab.displayName = 'TodoCalendarFab';
