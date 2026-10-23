import type { ReactNode } from 'react';
import { AppLogo } from '@/components/AppLogo';
import { cn } from '@/lib/utils';

interface SectionHeaderRowProps {
  title: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export const SectionHeaderRow = ({ title, actions, className }: SectionHeaderRowProps) => (
  <div className={cn('section-header-row', className)}>
    <div className="section-header-identity">
      <AppLogo size="header" />
      <h1 className="section-header-title">{title}</h1>
    </div>
    {actions && <div className="section-header-actions">{actions}</div>}
  </div>
);