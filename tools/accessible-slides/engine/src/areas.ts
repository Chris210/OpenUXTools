// SPDX-License-Identifier: GPL-3.0-or-later
// Where each item can be seen in the copy, for the outline Preview draws.

import type { Context } from './context.ts';
import { drawnBox } from './geometry.ts';
import { shapes } from './pptx.ts';
import type { ShapeInfo, Slide } from './pptx.ts';
import type { Document } from './xml.ts';

/**
 * A place on a slide. The numbers are shares of the slide, 0 to 1. `part` is
 * the slide it is on when the slide was split (from 0).
 */
export interface Area {
  part: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

const within = (n: number) => Math.min(1, Math.max(0, n));
const rounded = (n: number) => Math.round(n * 10000) / 10000;

/**
 * The areas of every item and picture that was marked, by its id or key. An
 * empty list means it is on the slide but its place cannot be worked out. One
 * that cannot be seen on the slide, such as a title added above it, is left
 * out. Call after every change to the slides, including splitting them.
 */
export function markedAreas(ctx: Context, copies: { source: Slide; doc: Document }[]): Record<string, Area[]> {
  const { slideWidth, slideHeight } = ctx.pkg;
  // The same shape has the same place in the list on every part of a split slide.
  const parts = new Map(ctx.pkg.slides.map((slide) => [slide, [slide.doc, ...copies.filter((c) => c.source === slide).map((c) => c.doc)].map((doc) => ({ view: { ...slide, doc }, all: null as ShapeInfo[] | null }))]));
  const shapesOf = (part: { view: Slide; all: ShapeInfo[] | null }) => (part.all ??= shapes(part.view.doc));
  const out: Record<string, Area[]> = {};
  for (const [key, { slide, marks }] of ctx.marks) {
    const areas: Area[] = [];
    let hidden = 0;
    let unknown = 0;
    const pages = parts.get(slide)!;
    pages.forEach((page, part) => {
      if (marks.has('slide')) { areas.push({ part, x: 0, y: 0, w: 1, h: 1 }); return; }
      shapesOf(pages[0]!).forEach(({ el }, index) => {
        const shape = marks.has(el) ? shapesOf(page)[index] : undefined;
        if (!shape) return;
        const box = drawnBox(shape, page.view);
        if (!box) { unknown++; return; }
        const [x, y, right, bottom] = [box.x / slideWidth, box.y / slideHeight, (box.x + box.cx) / slideWidth, (box.y + box.cy) / slideHeight];
        if (right < 0 || bottom < 0 || x > 1 || y > 1) { hidden++; return; }
        areas.push({ part, x: rounded(within(x)), y: rounded(within(y)), w: rounded(within(right) - within(x)), h: rounded(within(bottom) - within(y)) });
      });
    });
    if (areas.length || unknown || !hidden) out[key] = areas;
  }
  return out;
}
