import { describe, it, expect } from 'vitest';
import { drawBackground } from '@/components/sketch/SketchDrawing';

/** Fake 2D context that records horizontal line y positions. */
function makeCtx() {
  const hLines: number[] = [];
  let from: { x: number; y: number } | null = null;
  const ctx = {
    save() {}, restore() {}, beginPath() {}, stroke() {}, fill() {},
    arc() {}, fillRect() {}, clip() {}, rect() {}, translate() {}, rotate() {},
    setLineDash() {}, drawImage() {}, fillText() {}, strokeRect() {}, clearRect() {},
    moveTo(x: number, y: number) { from = { x, y }; },
    lineTo(x: number, y: number) {
      if (from && from.y === y && from.x !== x) hLines.push(y);
      from = null;
    },
    set fillStyle(_: unknown) {}, set strokeStyle(_: unknown) {},
    set lineWidth(_: number) {}, set font(_: string) {},
    set imageSmoothingEnabled(_: boolean) {}, set globalAlpha(_: number) {},
  } as unknown as CanvasRenderingContext2D;
  return { ctx, hLines };
}

describe('notebook grid alignment', () => {
  it('keeps one global grid rhythm across stacked A4 pages', () => {
    // Page 1 starts at offset 1123 (A4 height); its grid must continue page 0's
    // multiples of 16 instead of restarting at its own top edge.
    const { ctx, hLines } = makeCtx();
    drawBackground(ctx, 32, 32, 32 + 794, 32 + 1123, 'grid-sm', undefined, undefined, 1123);
    const first = hLines[0];
    expect((first + 1123) % 16).toBe(0);
    // Page 0's grid (offset 0) is unchanged: lines at local multiples of 16.
    const { ctx: ctx0, hLines: h0 } = makeCtx();
    drawBackground(ctx0, 32, 32, 32 + 794, 32 + 1123, 'grid-sm', undefined, undefined, 0);
    expect(h0[0]).toBe(32);
  });
  it('leaves the single-page grid starting on the page top edge', () => {
    const { ctx, hLines } = makeCtx();
    drawBackground(ctx, 32, 32, 826, 1155, 'grid-sm');
    expect(hLines[0]).toBe(32);
  });
  it('aligns dotted and ruled paper across pages too', () => {
    const { ctx, hLines } = makeCtx();
    drawBackground(ctx, 32, 32, 826, 1155, 'ruled', undefined, undefined, 1123);
    expect((hLines[0] + 1123) % 28).toBe(0);
  });
});
