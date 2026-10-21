// Multi-page notebook model for Sketch: per-page paper format + template.
// Stored alongside `pages` in the sketch JSON as `pageMeta`; missing meta
// means the legacy infinite canvas so older drawings keep rendering unchanged.

export type PageFormat = 'infinite' | 'a4' | 'letter' | 'square';
export type PageTemplate = 'blank' | 'lined' | 'dot' | 'cornell' | 'weekly';

export interface PageMeta {
  format: PageFormat;
  template: PageTemplate;
  background?: import('./SketchTypes').BackgroundType;
}

export const PAGE_FORMATS: { id: PageFormat; label: string }[] = [
  { id: 'infinite', label: 'Infinite' },
  { id: 'a4', label: 'A4' },
  { id: 'letter', label: 'Letter' },
  { id: 'square', label: 'Square' },
];

export const PAGE_TEMPLATES: { id: PageTemplate; label: string }[] = [
  { id: 'blank', label: 'Blank' },
  { id: 'lined', label: 'Lined' },
  { id: 'dot', label: 'Dot Grid' },
  { id: 'cornell', label: 'Cornell' },
  { id: 'weekly', label: 'Weekly' },
];

export const LEGACY_PAGE_META: PageMeta = { format: 'infinite', template: 'blank' };
export const NEW_PAGE_META: PageMeta = { format: 'a4', template: 'blank' };

const FORMAT_SIZE: Record<Exclude<PageFormat, 'infinite'>, { w: number; h: number }> = {
  a4: { w: 794, h: 1123 },
  letter: { w: 816, h: 1056 },
  square: { w: 900, h: 900 },
};

export const PAGE_ORIGIN = 32;

export interface PageRect { x: number; y: number; w: number; h: number }

/** World-space rectangle of a fixed page, or null for the infinite canvas. */
export function pageRect(format: PageFormat): PageRect | null {
  if (format === 'infinite') return null;
  const s = FORMAT_SIZE[format];
  return { x: PAGE_ORIGIN, y: PAGE_ORIGIN, w: s.w, h: s.h };
}

const FORMATS = new Set<PageFormat>(['infinite', 'a4', 'letter', 'square']);
const TEMPLATES = new Set<PageTemplate>(['blank', 'lined', 'dot', 'cornell', 'weekly']);

export function normalizePageMeta(raw: unknown, count: number): PageMeta[] {
  const arr = Array.isArray(raw) ? raw : [];
  return Array.from({ length: count }, (_, i) => {
    const m = arr[i] as Partial<PageMeta> | undefined;
    return {
      format: m && FORMATS.has(m.format as PageFormat) ? (m.format as PageFormat) : 'infinite',
      template: m && TEMPLATES.has(m.template as PageTemplate) ? (m.template as PageTemplate) : 'blank',
      ...(m?.background && ['plain', 'grid-sm', 'grid-lg', 'dotted', 'ruled', 'isometric', 'dark', 'dotted-grid', 'graph-sm', 'music-staff'].includes(m.background) ? { background: m.background } : {}),
    };
  });
}

export const PAGE_GAP = 0;

/** Local ink coordinates stay unchanged; only display rectangles are stacked. */
export function notebookLayout(meta: PageMeta[]): (PageRect & { offset: number })[] {
  let offset = 0;
  return meta.map(m => {
    const local = pageRect(m.format) ?? pageRect('a4');
    const r = local ?? { x: PAGE_ORIGIN, y: PAGE_ORIGIN, w: 794, h: 1123 };
    const result = { ...r, y: r.y + offset, offset };
    offset += r.h + PAGE_GAP;
    return result;
  });
}

export function inheritedPage(meta: PageMeta, background: import('./SketchTypes').BackgroundType): PageMeta {
  return { ...meta, background: meta.background ?? background };
}

export type NotebookInputMode = 'draw' | 'hand';

export function notebookInput(mode: NotebookInputMode, touchCount = 0): 'scroll' | 'draw' {
  return mode === 'hand' || touchCount >= 2 ? 'scroll' : 'draw';
}

/** Keep the world point beneath the initial pinch midpoint under the new midpoint. */
export function pinchPan(pan: { x: number; y: number }, start: { x: number; y: number }, end: { x: number; y: number }, ratio: number) {
  return { x: end.x - (start.x - pan.x) * ratio, y: end.y - (start.y - pan.y) * ratio };
}

export function shouldExtendNotebook(bottom: number, viewportBottom: number, scrollingDown: boolean): boolean {
  return scrollingDown && viewportBottom >= bottom - 160;
}

export const NOTEBOOK_SCROLL_GAIN = 1.8;

/** Ordinary navigation stays on paper; undersized zoomed-out paper stays centered. */
export function constrainNotebookPan(meta: PageMeta[], pan: { x: number; y: number }, zoom: number, viewport: { w: number; h: number }) {
  const layout = notebookLayout(meta);
  const first = layout[0];
  const last = layout[layout.length - 1];
  if (!first || !last || zoom <= 0) return pan;
  const centerY = (viewport.h / 2 - pan.y) / zoom;
  const page = layout.find(r => centerY >= r.y && centerY <= r.y + r.h) ?? (centerY < first.y ? first : last);
  const width = page.w * zoom;
  const height = (last.y + last.h - first.y) * zoom;
  return {
    x: width < viewport.w ? (viewport.w - width) / 2 - page.x * zoom : Math.min(-page.x * zoom, Math.max(viewport.w - (page.x + page.w) * zoom, pan.x)),
    y: height < viewport.h ? (viewport.h - height) / 2 - first.y * zoom : Math.min(-first.y * zoom, Math.max(viewport.h - (last.y + last.h) * zoom, pan.y)),
  };
}

/** Scrolling is vertical-only; preserve the horizontal position chosen by pinch. */
export function constrainNotebookScroll(meta: PageMeta[], pan: { x: number; y: number }, zoom: number, viewport: { w: number; h: number }) {
  return { ...constrainNotebookPan(meta, pan, zoom, viewport), x: pan.x };
}

/** Move an item from one index to another, returning a new array. */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || from >= list.length) return list.slice();
  const next = list.slice();
  const [item] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(to, next.length)), 0, item);
  return next;
}

/** Index of `active` after moving `from` → `to`. */
export function remapIndexAfterMove(active: number, from: number, to: number): number {
  if (active === from) return to;
  if (from < active && to >= active) return active - 1;
  if (from > active && to <= active) return active + 1;
  return active;
}

const LINE = 'rgba(100,116,139,0.28)';
const ACCENT = 'rgba(219,37,45,0.35)';

/** Draw the paper sheet and its template. ctx must already be in world space. */
export function drawPaper(ctx: CanvasRenderingContext2D, r: PageRect, template: PageTemplate, scale = 1) {
  ctx.save();
  ctx.shadowColor = 'rgba(15,23,42,0.18)';
  ctx.shadowBlur = 18 * scale;
  ctx.shadowOffsetY = 4 * scale;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.w, r.h);
  ctx.clip();
  ctx.lineWidth = 1;
  ctx.strokeStyle = LINE;
  const hLine = (y: number, x0 = r.x, x1 = r.x + r.w) => {
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
  };
  const vLine = (x: number, y0 = r.y, y1 = r.y + r.h) => {
    ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke();
  };

  if (template === 'lined') {
    const top = r.y + 96;
    for (let y = top; y < r.y + r.h - 24; y += 32) hLine(y);
    ctx.strokeStyle = ACCENT;
    vLine(r.x + 80);
  } else if (template === 'dot') {
    ctx.fillStyle = 'rgba(100,116,139,0.45)';
    for (let y = r.y + 24; y < r.y + r.h; y += 24) {
      for (let x = r.x + 24; x < r.x + r.w; x += 24) {
        ctx.beginPath(); ctx.arc(x, y, 1.3, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else if (template === 'cornell') {
    const summaryTop = r.y + r.h * 0.78;
    const cueX = r.x + r.w * 0.3;
    for (let y = r.y + 96; y < summaryTop; y += 32) hLine(y, cueX, r.x + r.w);
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 1.5;
    hLine(r.y + 72);
    vLine(cueX, r.y + 72, summaryTop);
    hLine(summaryTop);
    ctx.fillStyle = 'rgba(100,116,139,0.7)';
    ctx.font = '600 13px Inter, sans-serif';
    ctx.fillText('Cues', r.x + 20, r.y + 96);
    ctx.fillText('Notes', cueX + 20, r.y + 96 - 8);
    ctx.fillText('Summary', r.x + 20, summaryTop + 26);
  } else if (template === 'weekly') {
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const top = r.y + 72;
    const pad = 24;
    const colW = (r.w - pad * 3) / 2;
    const rows = 4;
    const rowH = (r.h - (top - r.y) - pad) / rows;
    ctx.fillStyle = 'rgba(100,116,139,0.8)';
    ctx.font = '700 18px Inter, sans-serif';
    ctx.fillText('This Week', r.x + pad, r.y + 46);
    ctx.font = '600 13px Inter, sans-serif';
    ctx.strokeStyle = LINE;
    for (let i = 0; i < 8; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = r.x + pad + col * (colW + pad);
      const y = top + row * rowH;
      ctx.strokeRect(x, y, colW, rowH - 12);
      ctx.fillText(days[i] ?? 'Notes', x + 12, y + 22);
    }
  }
  ctx.restore();
}
