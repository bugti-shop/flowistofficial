import { memo, useEffect, useRef } from 'react';
import type { Layer } from './SketchTypes';
import { drawStroke } from './SketchDrawing';
import { drawPaper, pageRect, type PageMeta } from './notebookPages';

interface Props {
  layers: Layer[];
  meta: PageMeta;
  version: number;
  width?: number;
}

/** Live mini-render of one notebook page (paper + visible strokes). */
export const SketchPageThumb = memo(({ layers, meta, version, width = 72 }: Props) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const rect = pageRect(meta.format);
  const aspect = rect ? rect.h / rect.w : 0.75;
  const height = Math.round(width * aspect);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(width * dpr);
    c.height = Math.round(height * dpr);
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);

    let bounds = rect;
    if (!bounds) {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const l of layers) {
        if (!l.visible) continue;
        for (const s of l.strokes) for (const p of s.points) {
          if (p.x < x0) x0 = p.x; if (p.y < y0) y0 = p.y;
          if (p.x > x1) x1 = p.x; if (p.y > y1) y1 = p.y;
        }
      }
      if (!isFinite(x0)) return;
      const pad = 20;
      bounds = { x: x0 - pad, y: y0 - pad, w: Math.max(40, x1 - x0 + pad * 2), h: Math.max(30, y1 - y0 + pad * 2) };
    }
    const scale = Math.min(c.width / bounds.w, c.height / bounds.h);
    ctx.setTransform(scale, 0, 0, scale, -bounds.x * scale, -bounds.y * scale);
    if (rect) drawPaper(ctx, rect, meta.template, 0);
    for (const l of layers) {
      if (!l.visible) continue;
      ctx.globalAlpha = l.opacity ?? 1;
      for (const s of l.strokes) {
        try { drawStroke(ctx, s); } catch { /* skip malformed stroke */ }
      }
    }
    ctx.globalAlpha = 1;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layers, meta.format, meta.template, version, width, height]);

  return <canvas ref={ref} style={{ width, height }} className="block rounded-md" aria-hidden />;
});
SketchPageThumb.displayName = 'SketchPageThumb';
