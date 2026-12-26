/** Single-column, date-grouped virtual notes list shared by dashboard and notebooks. */
import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { useVirtualizer, useWindowVirtualizer } from '@tanstack/react-virtual';
import { format } from '@/i18n/dateFormat';
import type { Note } from '@/types/note';
import { logPerfEvent, startScopedScrollFpsMonitor } from '@/utils/perfLogger';
import { getAdaptiveOverscan, useVirtualizationSettings } from '@/utils/virtualizationSettings';

interface NotesVirtualGridProps {
  notes: Note[];
  renderCard: (note: Note) => ReactNode;
  getRowKey?: (row: Note[], index: number) => string;
  /** Approximate note row height in px (headings are measured separately). */
  estimatedRowHeight?: number;
  /** Override global window/container virtualization for nested scroll areas. */
  useWindowing?: boolean;
}

type SectionRow = { kind: 'heading'; label: string; key: string } | { kind: 'note'; note: Note; key: string; first: boolean; last: boolean };

export function getNotesDateGroup(value: Date | string, now = new Date()): { key: string; label: string } {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { key: 'unknown', label: i18n.t("auto.earlier_13f7a", "Earlier") };
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
  const weekStart = new Date(today); weekStart.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  if (date >= today) return { key: 'today', label: i18n.t("auto.today_24345", "Today") };
  if (date >= yesterday) return { key: 'yesterday', label: i18n.t("auto.yesterday_da248", "Yesterday") };
  if (date >= weekStart) return { key: 'week', label: i18n.t("auto.thisWeek_7b728", "This week") };
  const key = format(date, 'yyyy-MM');
  return { key, label: date.getFullYear() === now.getFullYear() ? format(date, 'MMMM') : format(date, 'MMMM yyyy') };
}

/** Today's notes get no heading — the row timestamps already show they are today's. */
export const notesDateHeadingHidden = (key: string) => key === 'today';

export function NotesVirtualGrid({
  notes,
  renderCard,
  getRowKey,
  estimatedRowHeight,
  useWindowing,
}: NotesVirtualGridProps) {
  useTranslation();
  const [virtualizationSettings] = useVirtualizationSettings();
  const parentRef = useRef<HTMLDivElement>(null);
  const resolvedRowHeight = estimatedRowHeight ?? 46;
  const rowSize = (idx: number) => rows[idx]?.kind === 'heading'
    // A heading that opens the list (only possible when there are no notes
    // today) sits right under the folder chips, so keep it compact.
    ? (idx === 0 ? 30 : 56)
    // Every note strip gets the identical height (tags included) so no card
    // looks taller or shorter than its neighbours.
    : resolvedRowHeight + 4;
  const resolvedOverscan = getAdaptiveOverscan(virtualizationSettings.notes.overscan, notes.length, 'notes');
  const resolvedWindowing = useWindowing ?? virtualizationSettings.notes.windowing;

  const rows = useMemo<SectionRow[]>(() => {
    const byGroup = new Map<string, { label: string; notes: Note[] }>();
    // Keep each view's existing sort (date, title, type, pinned) inside its date sections.
    notes.forEach(note => {
      const { key, label } = getNotesDateGroup(note.updatedAt);
      if (!byGroup.has(key)) byGroup.set(key, { label, notes: [] });
      byGroup.get(key)?.notes.push(note);
    });
    const ordered = [...byGroup.entries()].sort(([a], [b]) => {
      const rank = (key: string) => key === 'today' ? 3 : key === 'yesterday' ? 2 : key === 'week' ? 1 : 0;
      return rank(b) - rank(a) || b.localeCompare(a);
    });
    return ordered.flatMap(([key, section]) => [
      ...(notesDateHeadingHidden(key) ? [] : [{ kind: 'heading' as const, key: `heading-${key}`, label: section.label }]),
      ...section.notes.map((note, index) => ({ kind: 'note' as const, key: note.id, note, first: index === 0, last: index === section.notes.length - 1 })),
    ]);
  }, [notes]);
  const rowCount = rows.length;

  // Offset accounts for the page header + filters that sit above this grid.
  const [scrollMargin, setScrollMargin] = useState(0);
  useEffect(() => {
    const measure = () => {
      const el = parentRef.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY;
      setScrollMargin(top);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [rows.length]);

  const containerVirtualizer = useVirtualizer({
    count: rowCount,
    getScrollElement: () => parentRef.current,
    estimateSize: rowSize,
    overscan: resolvedOverscan,
    getItemKey: (idx) => {
      const row = rows[idx];
      return row?.kind === 'note' ? (getRowKey?.([row.note], idx) ?? row.key) : (row?.key ?? idx);
    },
  });

  const windowVirtualizer = useWindowVirtualizer({
    count: rowCount,
    estimateSize: rowSize,
    // Keep a few rows ahead of a fast flick without mounting the whole list.
    overscan: resolvedOverscan,
    scrollMargin,
    getItemKey: (idx) => {
      const row = rows[idx];
      return row?.kind === 'note' ? (getRowKey?.([row.note], idx) ?? row.key) : (row?.key ?? idx);
    },
  });

  const virtualizer = resolvedWindowing ? windowVirtualizer : containerVirtualizer;

  useEffect(() => {
    logPerfEvent('render', {
      label: i18n.t("auto.notesvirtualgrid_386c8", "NotesVirtualGrid"),
      itemCount: notes.length,
      rows: rowCount,
      columns: 1,
      overscan: resolvedOverscan,
      rowHeight: resolvedRowHeight,
      windowing: resolvedWindowing ? 'window' : 'container',
    });
  }, [notes.length, resolvedOverscan, resolvedRowHeight, resolvedWindowing, rowCount]);

  useEffect(() => {
    const target = resolvedWindowing ? window : parentRef.current;
    if (!target) return;
    return startScopedScrollFpsMonitor(target, 'NotesVirtualGrid', {
      itemCount: notes.length,
      overscan: resolvedOverscan,
      rowHeight: resolvedRowHeight,
      windowing: resolvedWindowing ? 'window' : 'container',
    });
  }, [notes.length, resolvedOverscan, resolvedRowHeight, resolvedWindowing]);

  return (
    <div
      ref={parentRef}
      data-flowist-virtual-list="notes"
      data-virt-overscan={resolvedOverscan}
      data-virt-row-height={resolvedRowHeight}
      data-virt-windowing={resolvedWindowing ? 'window' : 'container'}
      style={resolvedWindowing
        ? { position: 'relative' }
        : { position: 'relative', height: 'min(72vh, 900px)', overflow: 'auto', WebkitOverflowScrolling: 'touch', contain: 'strict' }
      }
    >
      <div
        style={{
          height: `${virtualizer.getTotalSize()}px`,
          width: '100%',
          position: 'relative',
        }}
      >
        {virtualizer.getVirtualItems().map((vrow) => {
          const row = rows[vrow.index];
          if (!row) return null;
          return (
            <div
              key={vrow.key}
              data-index={vrow.index}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                height: `${vrow.size}px`,
                transform: `translateY(${vrow.start - (resolvedWindowing ? scrollMargin : 0)}px)`,
              } as React.CSSProperties}
            >
              {row.kind === 'heading' ? (
                  <h2 className="notes-date-heading flex h-full items-end px-1 pb-1.5 text-[17px] font-bold text-foreground">{row.label}</h2>
              ) : (
                <div className={`notes-date-row relative h-full min-w-0 border-x border-card bg-card px-3 ${row.first ? 'rounded-t-lg border-t' : ''} ${row.last ? 'rounded-b-lg border-b' : ''}`}>
                  {renderCard(row.note)}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
