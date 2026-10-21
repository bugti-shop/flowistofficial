import { describe, it, expect } from 'vitest';
import { normalizePageMeta, moveItem, remapIndexAfterMove, pageRect, notebookLayout, inheritedPage, notebookInput, pinchPan, shouldExtendNotebook, constrainNotebookPan, constrainNotebookScroll, NOTEBOOK_SCROLL_GAIN } from '@/components/sketch/notebookPages';

describe('notebook pages', () => {
  it('preserves the pinch-selected horizontal position during ordinary scrolling', () => {
    expect(constrainNotebookScroll([{ format: 'a4', template: 'blank' }], { x: -180, y: 500 }, 1, { w: 360, h: 619 })).toEqual({ x: -180, y: -32 });
    expect(constrainNotebookScroll([{ format: 'a4', template: 'blank' }], { x: 25, y: -5000 }, 0.25, { w: 360, h: 619 })).toEqual({ x: 25, y: 161.125 });
  });
  it('prevents ordinary scrolling from revealing top or side margins', () => {
    expect(constrainNotebookPan([{ format: 'a4', template: 'blank' }], { x: 400, y: 500 }, 1, { w: 360, h: 619 })).toEqual({ x: -32, y: -32 });
    expect(constrainNotebookPan([{ format: 'a4', template: 'blank' }], { x: -2000, y: -5000 }, 1, { w: 360, h: 619 })).toEqual({ x: -466, y: -536 });
  });
  it('centers paper smaller than the viewport after zooming out', () => {
    expect(constrainNotebookPan([{ format: 'a4', template: 'blank' }], { x: 500, y: 500 }, 0.25, { w: 360, h: 619 })).toEqual({ x: 72.75, y: 161.125 });
  });
  it('keeps scrolling inside the full vertical notebook, not only the active page', () => {
    expect(constrainNotebookPan([{ format: 'a4', template: 'blank' }, { format: 'a4', template: 'blank' }], { x: -200, y: -1400 }, 1, { w: 360, h: 619 })).toEqual({ x: -200, y: -1400 });
  });
  it('makes vertical navigation faster than the finger travel', () => {
    expect(100 * NOTEBOOK_SCROLL_GAIN).toBeGreaterThan(100);
  });
  it('stacks pages vertically without changing their size', () => {
    const pages = notebookLayout([{ format: 'a4', template: 'blank' }, { format: 'a4', template: 'blank' }]);
    expect(pages[1].y).toBe(pages[0].y + 1123);
    expect(pages[1].w).toBe(pages[0].w);
    expect(pages[1].h).toBe(pages[0].h);
  });
  it('inherits Small Grid rather than replacing it with white A4', () => {
    expect(inheritedPage({ format: 'square', template: 'blank' }, 'grid-sm')).toEqual({ format: 'square', template: 'blank', background: 'grid-sm' });
  });
  it('inherits saved dotted paper and its size', () => {
    expect(inheritedPage({ format: 'letter', template: 'dot', background: 'dotted' }, 'grid-sm')).toEqual({ format: 'letter', template: 'dot', background: 'dotted' });
  });
  it('persists the inherited background', () => {
    expect(normalizePageMeta([{ format: 'a4', template: 'blank', background: 'grid-sm' }], 1)[0].background).toBe('grid-sm');
  });
  it('allows a finger or pen to draw in Draw mode', () => {
    expect(notebookInput('draw', 1)).toBe('draw');
    expect(notebookInput('draw', 0)).toBe('draw');
  });
  it('allows a finger or pen to scroll in Hand mode', () => {
    expect(notebookInput('hand', 1)).toBe('scroll');
    expect(notebookInput('hand', 0)).toBe('scroll');
  });
  it('uses two fingers for navigation in either mode', () => {
    expect(notebookInput('draw', 2)).toBe('scroll');
    expect(notebookInput('hand', 2)).toBe('scroll');
  });
  it('anchors pinch zoom while also following two-finger panning', () => {
    expect(pinchPan({ x: 20, y: -100 }, { x: 200, y: 300 }, { x: 220, y: 280 }, 2)).toEqual({ x: -140, y: -520 });
    expect(pinchPan({ x: 20, y: -100 }, { x: 200, y: 300 }, { x: 220, y: 280 }, 1)).toEqual({ x: 40, y: -120 });
  });
  it('extends only when scrolling downward near the last page', () => {
    expect(shouldExtendNotebook(1123, 1000, true)).toBe(true);
    expect(shouldExtendNotebook(1123, 500, true)).toBe(false);
    expect(shouldExtendNotebook(1123, 1000, false)).toBe(false);
  });
  it('old drawings without page info stay on the infinite canvas', () => {
    expect(normalizePageMeta(undefined, 2)).toEqual([
      { format: 'infinite', template: 'blank' },
      { format: 'infinite', template: 'blank' },
    ]);
  });
  it('keeps saved formats and drops unknown values', () => {
    expect(normalizePageMeta([{ format: 'a4', template: 'cornell' }, { format: 'x', template: 'y' }], 2)).toEqual([
      { format: 'a4', template: 'cornell' },
      { format: 'infinite', template: 'blank' },
    ]);
  });
  it('A4 keeps the standard portrait ratio and square is square', () => {
    const a4 = pageRect('a4');
    if (!a4) throw new Error('Missing A4 size');
    expect(a4.h / a4.w).toBeCloseTo(1.414, 2);
    const sq = pageRect('square');
    if (!sq) throw new Error('Missing square size');
    expect(sq.w).toBe(sq.h);
    expect(pageRect('infinite')).toBeNull();
  });
  it('reorders pages and follows the open page', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
    expect(remapIndexAfterMove(0, 0, 2)).toBe(2);
    expect(remapIndexAfterMove(1, 0, 2)).toBe(0);
    expect(remapIndexAfterMove(1, 2, 0)).toBe(2);
  });
});
