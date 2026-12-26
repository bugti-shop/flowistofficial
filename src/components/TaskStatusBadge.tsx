import i18n from '@/i18n';
import { TaskStatus } from '@/types/note';
import { cn } from '@/lib/utils';
import { Circle, Clock, AlertCircle, CheckCircle2 } from 'lucide-react';

interface TaskStatusBadgeProps {
  status?: TaskStatus;
  showLabel?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

export const getStatusConfig = (status?: TaskStatus) => {
  switch (status) {
    case 'in_progress':
      return {
        label: i18n.t("auto.inProgress_f61ea", "In Progress"),
        color: 'bg-info/20 text-info',
        icon: Clock,
        dotColor: 'bg-info',
      };
    case 'almost_done':
      return {
        label: i18n.t("auto.almostDone_f8fa8", "Almost Done"),
        color: 'bg-warning/20 text-warning',
        icon: AlertCircle,
        dotColor: 'bg-warning',
      };
    case 'completed':
      return {
        label: i18n.t("auto.completed_1798b", "Completed"),
        color: 'bg-success/20 text-success',
        icon: CheckCircle2,
        dotColor: 'bg-success',
      };
    case 'not_started':
    default:
      return {
        label: i18n.t("auto.notStarted_8e9f1", "Not Started"),
        color: 'bg-muted text-muted-foreground',
        icon: Circle,
        dotColor: 'bg-muted-foreground',
      };
  }
};

export const TaskStatusBadge = ({ status, showLabel = true, size = 'sm', className }: TaskStatusBadgeProps) => {
  const config = getStatusConfig(status);
  const Icon = config.icon;
  
  return (
    <span className={cn(
      "inline-flex items-center gap-1 rounded-full px-2 py-0.5",
      config.color,
      size === 'sm' ? 'text-[10px]' : 'text-xs',
      className
    )}>
      <Icon className={cn("flex-shrink-0", size === 'sm' ? 'h-2.5 w-2.5' : 'h-3 w-3')} />
      {showLabel && <span>{config.label}</span>}
    </span>
  );
};

export const TASK_STATUS_OPTIONS: { value: TaskStatus; label: string }[] = [
  { value: 'not_started', get label() { return i18n.t("auto.notStarted_8e9f1", "Not Started"); } },
  { value: 'in_progress', get label() { return i18n.t("auto.inProgress_f61ea", "In Progress"); } },
  { value: 'almost_done', get label() { return i18n.t("auto.almostDone_f8fa8", "Almost Done"); } },
  { value: 'completed', get label() { return i18n.t("auto.completed_1798b", "Completed"); } },
];
