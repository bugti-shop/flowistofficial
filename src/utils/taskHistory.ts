import type { TodoItem } from '@/types/note';
export interface TaskHistoryEntry {
  id: string; taskId: string; seriesId: string; title: string; occurrenceAt?: string; performedAt: string; quantity: number; total: number; target?: number; unit?: string; completed: boolean;
}
const iso = (date: unknown) => { const d = new Date(date as string); return Number.isFinite(d.getTime()) ? d.toISOString() : undefined; };
export function captureTaskHistory(previous: TodoItem | undefined, next: TodoItem, now = new Date()): TodoItem {
  const pending = new Map((previous?.historyPending ?? []).map(e => [e.id, e]));
  (next.historyPending ?? []).forEach(e => pending.set(e.id, e));
  const sameOccurrence = !previous || iso(previous.dueDate) === iso(next.dueDate);
  const before = sameOccurrence ? previous?.goal?.current ?? 0 : 0;
  const after = next.goal?.current ?? 0;
  const completed = next.completed && !previous?.completed;
  const quantity = Math.max(0, after - before);
  if (quantity > 0 || completed) {
    // A task-wide modifiedAt can be stale across several quantity actions.
    // Capture at the action boundary; pending entries retain this time on retries.
    const performedAt = (completed ? iso(next.completedAt) : undefined) ?? now.toISOString();
    const signature = `${next.id}:${iso(next.dueDate) ?? 'once'}:${performedAt}:${after}:${completed}`;
    if (![...pending.values()].some(e => e.id === signature)) pending.set(signature, { id: signature, taskId: next.id, seriesId: next.seriesId ?? previous?.seriesId ?? next.id, title: next.text, occurrenceAt: iso(next.dueDate), performedAt, quantity: next.goal ? quantity : 1, total: next.goal ? after : 1, target: next.goal?.target, unit: next.goal?.unit, completed });
  }
  return { ...next, seriesId: next.seriesId ?? previous?.seriesId ?? next.id, historyPending: [...pending.values()] };
}
