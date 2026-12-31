// SPDX-License-Identifier: GPL-3.0-or-later
// Every colour behind some text that does not sit on one plain colour: a
// gradient, a pattern, a picture, or a shape under only part of it. The slide
// is not drawn. Points spread over the words are followed down through
// whatever is drawn under each of them.

import { NS, desc, kid, kids } from './xml.ts';
import type { Element } from './xml.ts';
import type { ShapeInfo, Slide } from './pptx.ts';
import type { Context } from './context.ts';
import { decodeBase64 } from './base64.ts';
import { blend, lookFrom, opacity, ownFill, resolveColour, slideBackground } from './style.ts';
import type { Fill, RGB } from './style.ts';
import { drawnBox, placeOf, shapesUnder } from './geometry.ts';
import type { Box, DrawnBox, Place } from './geometry.ts';

/**
 * A picture's colours, made small and read by the Mac app or the browser: the
 * engine never opens pictures. `rgba` is base64, four bytes for each square, by rows.
 */
export interface PictureColours {
  width: number;
  height: number;
  rgba: string;
}

export interface Backdrop {
  colours: RGB[];
  /** True when any of them come from a picture or pattern. */
  busy: boolean;
}

interface Layer { rgb: RGB; alpha: number }
/** The colours a fill may have at a place in its shape (0 to 1 each way). More than one when it cannot be told which. */
type Paint = (u: number, v: number) => Layer[];

const COLUMNS = 48;
const ROWS = 24;
/** Steps a gradient is read in when it cannot be told which part is behind the words. */
const STEPS = 16;
/** Shapes that fill their box, or all but its corners. */
const BOXY = /^(rect|roundRect|round\d\w*Rect|snip\w*Rect|flowChartProcess|flowChartAlternateProcess)$/;

const share = (el: Element | null, name: string) => Number(el?.getAttribute(name) ?? 0) / 100000;

function gradientPaint(fill: Element, slide: Slide, colour: RGB | null | undefined, box: Box, straight: boolean): Paint | null {
  const stops: { at: number; rgb: RGB; alpha: number }[] = [];
  for (const gs of kids(kid(fill, NS.a, 'gsLst') ?? fill, NS.a, 'gs')) {
    const choice = kids(gs, NS.a)[0];
    const rgb = resolveColour(choice, slide, colour);
    if (!rgb) return null;
    stops.push({ at: share(gs, 'pos'), rgb, alpha: opacity(choice) });
  }
  if (!stops.length) return null;
  stops.sort((a, b) => a.at - b.at);
  const colourAt = (at: number): Layer => {
    const next = stops.findIndex((s) => s.at >= at);
    if (next === 0) return stops[0]!;
    if (next < 0) return stops[stops.length - 1]!;
    const [from, to] = [stops[next - 1]!, stops[next]!];
    const part = (at - from.at) / (to.at - from.at);
    return { rgb: blend(to.rgb, part, from.rgb), alpha: from.alpha + (to.alpha - from.alpha) * part };
  };
  const lin = kid(fill, NS.a, 'lin');
  // shortcut: a round or turned gradient counts as all its colours everywhere, work out its shape if that asks people to check too much.
  if (!lin || !straight) {
    const all = Array.from({ length: STEPS + 1 }, (_, i) => colourAt(i / STEPS));
    return () => all;
  }
  const angle = (Number(lin.getAttribute('ang') ?? 0) / 60000) * (Math.PI / 180);
  // "Scaled" turns the angle with the shape, as if the shape were square.
  const square = ['1', 'true'].includes(lin.getAttribute('scaled') ?? '');
  const across = Math.cos(angle) * (square ? 1 : box.cx);
  const down = Math.sin(angle) * (square ? 1 : box.cy);
  const length = Math.abs(across) + Math.abs(down) || 1;
  return (u, v) => [colourAt(Math.min(1, Math.max(0, ((u - 0.5) * across + (v - 0.5) * down) / length + 0.5)))];
}

function picturePaint(ctx: Context, fill: Element, slide: Slide, place: Pick<Place, 'flipH' | 'flipV' | 'sure'>): Paint | null {
  const blip = kid(fill, NS.a, 'blip');
  // Recoloured, faded and tiled pictures look different on the slide.
  if (!blip || !place.sure || kid(fill, NS.a, 'tile') || kids(blip).some((k) => k.localName !== 'extLst') || desc(blip, NS.a14, 'imgEffect').length) return null;
  const doc = fill.ownerDocument;
  const part = doc === slide.doc ? slide.path : doc === slide.layout ? slide.layoutPath : doc === slide.master ? slide.masterPath : null;
  const rel = part ? ctx.pkg.rels(part).find((r) => r.id === blip.getAttributeNS(NS.r, 'embed')) : null;
  if (!rel || rel.external) return null;
  ctx.backdrops.add(rel.target);
  const picture = ctx.pictureColours(rel.target);
  if (!picture) return null;
  const { width, height, pixels } = picture;
  const crop = kid(fill, NS.a, 'srcRect');
  const stretch = kid(kid(fill, NS.a, 'stretch'), NS.a, 'fillRect');
  const [l, t, r, b] = ['l', 't', 'r', 'b'].map((side) => share(crop, side)) as [number, number, number, number];
  const [sl, st, sr, sb] = ['l', 't', 'r', 'b'].map((side) => share(stretch, side)) as [number, number, number, number];
  return (u, v) => {
    const x = l + (((place.flipH ? 1 - u : u) - sl) / (1 - sl - sr)) * (1 - l - r);
    const y = t + (((place.flipV ? 1 - v : v) - st) / (1 - st - sb)) * (1 - t - b);
    if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) return [];
    const at = 4 * (Math.min(height - 1, Math.floor(y * height)) * width + Math.min(width - 1, Math.floor(x * width)));
    return [{ rgb: [pixels[at]!, pixels[at + 1]!, pixels[at + 2]!], alpha: pixels[at + 3]! / 255 }];
  };
}

/** How a fill is drawn, or null when it cannot be worked out. */
function paintOf(ctx: Context, fill: Fill, slide: Slide, place: Place): Paint | null {
  if (fill.kind === 'solid') return () => [{ rgb: fill.rgb, alpha: 1 }];
  if (fill.kind === 'none') return () => [];
  const { el } = fill;
  switch (el?.localName) {
    case 'solidFill': {
      const choice = kids(el, NS.a)[0];
      const rgb = resolveColour(choice, slide, fill.colour);
      return rgb ? () => [{ rgb, alpha: opacity(choice) }] : null;
    }
    case 'gradFill':
      return gradientPaint(el, slide, fill.colour, place.box, place.sure && !place.rot && !place.flipH && !place.flipV);
    case 'pattFill': {
      const colours = ['fgClr', 'bgClr'].map((name) => resolveColour(kids(kid(el, NS.a, name) ?? el, NS.a)[0], slide, fill.colour));
      return colours.every((c) => c) ? () => colours.map((rgb) => ({ rgb: rgb!, alpha: 1 })) : null;
    }
    case 'blipFill':
      return picturePaint(ctx, el, slide, place);
    default:
      return null;
  }
}

const isBusy = (fill: Fill) => fill.kind === 'complex' && ['blipFill', 'pattFill'].includes(fill.el?.localName ?? '');

/** The fill of anything on a slide. Null when what it shows cannot be known, such as a chart. */
function drawnFill(info: ShapeInfo, slide: Slide): Fill | null {
  if (info.kind === 'cxnSp') return { kind: 'none' };
  if (info.kind === 'graphicFrame') return null;
  if (info.kind !== 'pic') return ownFill(info.el, slide) ?? { kind: 'none' };
  // A video shows a picture of itself, then plays.
  if (desc(info.el, NS.a, 'videoFile').length) return null;
  const el = kid(info.el, NS.p, 'blipFill');
  return el ? { kind: 'complex', type: 'blipFill', el } : null;
}

/** The words' place on the slide: a box, turned about a point by an angle (in 60000ths of a degree). */
export interface WordsArea {
  box: Box;
  rot: number;
  about: Point;
}

type Point = { x: number; y: number };

/** A point turned about another by an angle in 60000ths of a degree. */
function turn({ x, y }: Point, about: Point, rot: number): Point {
  const angle = (rot / 60000) * (Math.PI / 180);
  const [dx, dy] = [x - about.x, y - about.y];
  return { x: about.x + dx * Math.cos(angle) - dy * Math.sin(angle), y: about.y + dx * Math.sin(angle) + dy * Math.cos(angle) };
}

/** Where a point is within a shape: 0 to 1 each way inside it. */
function within({ box, rot }: Place, point: Point): { u: number; v: number } {
  const p = turn(point, { x: box.x + box.cx / 2, y: box.y + box.cy / 2 }, -rot);
  return { u: (p.x - box.x) / box.cx, v: (p.y - box.y) / box.cy };
}

const keyOf = ([r, g, b]: RGB) => (r << 16) | (g << 8) | b;

/**
 * The colours behind the words, or null when any of them cannot be known.
 * `own` is the fill of the text's own shape or table cell.
 */
export function backdropOf(ctx: Context, area: WordsArea, own: Fill | undefined, shape: ShapeInfo, slide: Slide): Backdrop | null {
  /** `paint` is null for something that cannot be read. `certain` is false when the layer may not reach every point of its box. */
  const layers: { paint: Paint | null; place: Place; certain: boolean; busy: boolean; everywhere?: boolean }[] = [];
  const whole: Place = { box: { x: 0, y: 0, cx: ctx.pkg.slideWidth, cy: ctx.pkg.slideHeight }, rot: 0, flipH: false, flipV: false, sure: true };
  const add = (fill: Fill | null, place: Place, certain: boolean, everywhere = false) =>
    layers.push({ paint: fill && paintOf(ctx, fill, slide, place), place, certain, busy: !!fill && isBusy(fill), everywhere });
  add(slideBackground(slide).fill, whole, true, true);
  for (const { info, fully } of shapesUnder(shape, slide)) {
    const fill = drawnFill(info, slide);
    if (fill?.kind === 'none') continue;
    const place = placeOf(info, slide);
    if (!place) return null;
    const spPr = kid(info.el, NS.p, 'spPr');
    const preset = kid(spPr, NS.a, 'prstGeom')?.getAttribute('prst');
    add(fill, place, place.sure && (fully || (preset ? BOXY.test(preset) : !kid(spPr, NS.a, 'custGeom'))));
  }
  if (own && own.kind !== 'none') {
    const place = placeOf(shape, slide);
    if (!place) return null;
    // The words are on their own shape even where the estimate says they run past its edge.
    // Where a cell is in its table is not worked out.
    add(own, { ...place, sure: place.sure && shape.kind !== 'graphicFrame' }, true, true);
  }
  const found = new Map<number, RGB>();
  let busy = false;
  for (let i = 0; i < ROWS * COLUMNS; i++) {
    const { box } = area;
    const point = turn({ x: box.x + (((i % COLUMNS) + 0.5) / COLUMNS) * box.cx, y: box.y + ((Math.floor(i / COLUMNS) + 0.5) / ROWS) * box.cy }, area.about, area.rot);
    // The colours this point may have so far. Null for unknown.
    let under: RGB[] | null = [[255, 255, 255]];
    let mixed = false;
    for (const { paint, place, certain, busy: layerBusy, everywhere } of layers) {
      let { u, v } = within(place, point);
      if (everywhere) [u, v] = [Math.min(1, Math.max(0, u)), Math.min(1, Math.max(0, v))];
      if (!(u >= 0 && u <= 1 && v >= 0 && v <= 1)) continue;
      const tops: Layer[] | null = paint && paint(u, v);
      if (tops && !tops.some((top) => top.alpha > 0)) continue;
      const hides = !!tops && certain && tops.every((top) => top.alpha >= 1);
      if (hides) {
        under = tops.map((top) => top.rgb);
        mixed = layerBusy;
      } else if (!tops || !under) under = null;
      else {
        const below: RGB[] = under;
        const over = tops.flatMap(({ rgb, alpha }) => (alpha >= 1 ? [rgb] : below.map((c) => blend(rgb, alpha, c))));
        under = [...new Map([...(certain ? [] : below), ...over].map((rgb) => [keyOf(rgb), rgb])).values()];
        mixed ||= layerBusy;
      }
    }
    if (!under) return null;
    busy ||= mixed;
    for (const rgb of under) found.set(keyOf(rgb), rgb);
  }
  return { colours: [...found.values()], busy };
}

/** A setting of the text box (a:bodyPr), from the shape or the placeholder it follows. */
export const boxSetting = (shape: ShapeInfo, slide: Slide, name: string): string | null =>
  lookFrom(shape, slide).map((el) => kid(kid(el, NS.p, 'txBody'), NS.a, 'bodyPr')?.getAttribute(name) ?? null).find((v) => v !== null) ?? null;

/** The whole of the shape, for words whose place in it cannot be worked out. */
export function wholeShape(shape: ShapeInfo, slide: Slide): WordsArea | null {
  const box: DrawnBox | null = drawnBox(shape, slide);
  return box && { box, rot: 0, about: { x: 0, y: 0 } };
}

/** Null when the squares do not match the size given. */
export const decodePicture = ({ width, height, rgba }: PictureColours) => {
  const pixels = decodeBase64(rgba);
  return width > 0 && height > 0 && pixels.length >= width * height * 4 ? { width, height, pixels } : null;
};
