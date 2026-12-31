// SPDX-License-Identifier: GPL-3.0-or-later
// Where shapes sit on the slide, and an estimate of how much room text needs.
// Used so fixes never push text off the slide, and so contrast is measured
// against what is really behind the text (a dark band, a photo), not just the
// slide background.

import { NS, kid, kids, make, insertOrdered, textOf, SPPR_ORDER } from './xml.ts';
import type { Element } from './xml.ts';
import { findMasterPlaceholder, findPlaceholder, paragraphs, spTree, shapeInfo } from './pptx.ts';
import type { ShapeInfo, Slide } from './pptx.ts';

export interface Box {
  x: number;
  y: number;
  cx: number;
  cy: number;
}

const EMU_PER_POINT = 12700;

function xfrmOf(el: Element | null | undefined): Element | null {
  if (!el) return null;
  const spPr = kid(el, NS.p, 'spPr') ?? kid(el, NS.p, 'grpSpPr');
  const xfrm = spPr ? kid(spPr, NS.a, 'xfrm') : kid(el, NS.p, 'xfrm'); // graphicFrame keeps p:xfrm
  return xfrm ?? null;
}

export function boxOf(xfrm: Element | null): Box | null {
  const off = xfrm ? kid(xfrm, NS.a, 'off') : null;
  const ext = xfrm ? kid(xfrm, NS.a, 'ext') : null;
  if (!off || !ext) return null;
  const box = {
    x: Number(off.getAttribute('x') ?? 0),
    y: Number(off.getAttribute('y') ?? 0),
    cx: Number(ext.getAttribute('cx') ?? 0),
    cy: Number(ext.getAttribute('cy') ?? 0),
  };
  return [box.x, box.y, box.cx, box.cy].every(Number.isFinite) ? box : null;
}

/**
 * True when the shape sits inside a group, whose coordinates are scaled,
 * including inside a group's mc:AlternateContent.
 */
export function inGroup(el: Element): boolean {
  for (let node = el.parentNode as Element | null; node; node = node.parentNode as Element | null) {
    if (node.localName === 'grpSp') return true;
    if (node.localName === 'spTree') return false;
  }
  return false;
}

/**
 * True when the shape's text runs across the slide the ordinary way: the box
 * is not rotated (rot) and the text is not vertical or turned (bodyPr vert or
 * rot). Room for text is only measured for upright text.
 */
export function isUpright(shape: ShapeInfo): boolean {
  const rot = Number(xfrmOf(shape.el)?.getAttribute('rot') ?? 0);
  if (rot % 21600000 !== 0) return false;
  const bodyPr = kid(kid(shape.el, NS.p, 'txBody'), NS.a, 'bodyPr');
  const vert = bodyPr?.getAttribute('vert');
  if (vert && vert !== 'horz') return false;
  return Number(bodyPr?.getAttribute('rot') ?? 0) % 21600000 === 0;
}

/** The a:xfrm that places the shape: its own, or that of its layout or master placeholder. */
function placedBy(shape: ShapeInfo, slide: Slide): Element | null {
  const own = xfrmOf(shape.el);
  if (boxOf(own) || !shape.placeholder) return own;
  const fromLayout = xfrmOf(findPlaceholder(slide.layout, shape.placeholder)?.el);
  if (boxOf(fromLayout)) return fromLayout;
  return xfrmOf(findMasterPlaceholder(slide.master, shape.placeholder)?.el);
}

/** The shape's position on the slide, inherited from its placeholder if needed. Null if unknown. */
export function shapeBox(shape: ShapeInfo, slide: Slide): Box | null {
  return inGroup(shape.el) ? null : boxOf(placedBy(shape, slide));
}

/** Where a shape is drawn. `exact` is false when it is turned at an angle, so it fills only part of the box. */
export interface DrawnBox extends Box {
  exact: boolean;
}

/** The box a turned shape takes up. Its position and size are stored as they were before turning. */
function turned(box: Box, rot: number): DrawnBox {
  const angle = ((rot / 60000) % 180) * (Math.PI / 180);
  if (!angle) return { ...box, exact: true };
  const cos = Math.abs(Math.cos(angle));
  const sin = Math.abs(Math.sin(angle));
  const cx = box.cx * cos + box.cy * sin;
  const cy = box.cx * sin + box.cy * cos;
  return { x: box.x + (box.cx - cx) / 2, y: box.y + (box.cy - cy) / 2, cx, cy, exact: rot % 5400000 === 0 };
}

/**
 * Where the shape is drawn on the slide, with its rotation and the scaling of
 * any groups it is in worked out. Null if unknown, including inside a group
 * that is itself turned. For seeing what lies behind what; text is only ever
 * resized using shapeBox().
 */
export function drawnBox(shape: ShapeInfo, slide: Slide): DrawnBox | null {
  const xfrm = placedBy(shape, slide);
  const box = boxOf(xfrm);
  if (!box) return null;
  let out = turned(box, Number(xfrm?.getAttribute('rot') ?? 0));
  for (let node = shape.el.parentNode as Element | null; node && node.localName !== 'spTree'; node = node.parentNode as Element | null) {
    if (node.localName !== 'grpSp') continue;
    const group = xfrmOf(node);
    if (!group) continue; // no transform: the shapes in it use slide coordinates
    const at = boxOf(group);
    const chOff = kid(group, NS.a, 'chOff');
    const chExt = kid(group, NS.a, 'chExt');
    if (!at || !chOff || !chExt || Number(group.getAttribute('rot') ?? 0) || ['1', 'true'].includes(group.getAttribute('flipH') ?? '') || ['1', 'true'].includes(group.getAttribute('flipV') ?? '')) return null;
    const scale = (size: number, inside: number) => (inside > 0 ? size / inside : 1);
    const sx = scale(at.cx, Number(chExt.getAttribute('cx')));
    const sy = scale(at.cy, Number(chExt.getAttribute('cy')));
    out = {
      x: at.x + (out.x - Number(chOff.getAttribute('x'))) * sx,
      y: at.y + (out.y - Number(chOff.getAttribute('y'))) * sy,
      cx: out.cx * sx,
      cy: out.cy * sy,
      exact: out.exact,
    };
  }
  return out;
}

/** Where a shape is, before turning, and how it is turned and flipped. */
export interface Place {
  box: Box;
  /** 60000ths of a degree. */
  rot: number;
  flipH: boolean;
  flipV: boolean;
  /** False when `box` is only the room a turned shape in a group takes up. */
  sure: boolean;
}

export function placeOf(shape: ShapeInfo, slide: Slide): Place | null {
  const xfrm = placedBy(shape, slide);
  const grouped = inGroup(shape.el);
  const box = grouped ? drawnBox(shape, slide) : boxOf(xfrm);
  if (!box || box.cx <= 0 || box.cy <= 0) return null;
  const rot = Number(xfrm?.getAttribute('rot') ?? 0);
  const flipped = (name: string) => ['1', 'true'].includes(xfrm?.getAttribute(name) ?? '');
  return { box, rot: grouped ? 0 : rot, flipH: flipped('flipH'), flipV: flipped('flipV'), sure: !grouped || rot % 21600000 === 0 };
}

export const overlaps = (a: Box, b: Box): boolean => a.x < b.x + b.cx && b.x < a.x + a.cx && a.y < b.y + b.cy && b.y < a.y + a.cy;

function overlapShare(inner: Box, outer: Box): number {
  const w = Math.min(inner.x + inner.cx, outer.x + outer.cx) - Math.max(inner.x, outer.x);
  const h = Math.min(inner.y + inner.cy, outer.y + outer.cy) - Math.max(inner.y, outer.y);
  if (w <= 0 || h <= 0 || inner.cx <= 0 || inner.cy <= 0) return 0;
  return (w * h) / (inner.cx * inner.cy);
}

const DRAWN = ['sp', 'pic', 'graphicFrame', 'cxnSp'];

/**
 * Every shape in the order it is drawn, with the shapes in groups and in
 * mc:AlternateContent (whose first choice PowerPoint draws) in their place.
 */
function drawingOrder(parent: Element, out: Element[] = []): Element[] {
  for (const el of kids(parent)) {
    if (el.namespaceURI === NS.mc && el.localName === 'AlternateContent') {
      const choice = kid(el, NS.mc, 'Choice') ?? kid(el, NS.mc, 'Fallback');
      if (choice) drawingOrder(choice, out);
    } else if (el.localName === 'grpSp') drawingOrder(el, out);
    else if (DRAWN.includes(el.localName ?? '')) out.push(el);
  }
  return out;
}

/** Everything drawn on a slide, in order: master and layout artwork, then the slide's own shapes. */
interface Drawing {
  shapes: { info: ShapeInfo; box: DrawnBox | null }[];
  place: Map<Element, number>;
  /** Where the slide's own shapes start. */
  own: number;
}

function drawingOf(slide: Slide): Drawing {
  const drawn = (doc: typeof slide.doc | null) => {
    const tree = doc ? spTree(doc) : null;
    return tree ? drawingOrder(tree).map(shapeInfo) : [];
  };
  const showMaster = (doc: typeof slide.doc | null) => doc?.documentElement?.getAttribute('showMasterSp') !== '0';
  // Placeholders only show through on the slide itself.
  const artwork = (doc: typeof slide.doc | null) => drawn(doc).filter((info) => !info.placeholder);
  const layout = showMaster(slide.doc) ? artwork(slide.layout) : [];
  const master = showMaster(slide.doc) && showMaster(slide.layout) ? artwork(slide.master) : [];
  const shapes = [...master, ...layout, ...drawn(slide.doc)].map((info) => ({ info, box: drawnBox(info, slide) }));
  return { shapes, place: new Map(shapes.map(({ info }, i) => [info.el, i])), own: master.length + layout.length };
}

let kept: { slide: Slide; drawing: Drawing } | null = null;

/**
 * Runs `read` with the slide's drawing worked out once, not again for each
 * text box. `read` must not change the slide.
 */
export function withDrawing<T>(slide: Slide, read: () => T): T {
  kept = { slide, drawing: drawingOf(slide) };
  try {
    return read();
  } finally {
    kept = null;
  }
}

/**
 * What is drawn directly behind the text box: a solid shape colour, 'complex'
 * for a photo, chart, gradient or anything that cannot be measured, or null
 * when nothing covers it (so the slide background shows).
 */
/** Share of a text box a shape must cover to count as the whole background. */
const FULLY_BEHIND = 0.9;

export type Behind = { kind: 'solid'; el: Element } | { kind: 'complex' } | null;

export function whatIsBehind(shape: ShapeInfo, slide: Slide, fillKind: (el: Element) => 'solid' | 'none' | 'complex'): Behind {
  const drawn = drawnBox(shape, slide);
  if (!drawn) return { kind: 'complex' };
  // A straight line has no height (or width) of its own.
  const box = { ...drawn, cx: Math.max(1, drawn.cx), cy: Math.max(1, drawn.cy) };
  const { shapes, place, own } = kept?.slide === slide ? kept.drawing : drawingOf(slide);
  // Nearest first: earlier slide shapes, then layout and master artwork.
  for (let i = (place.get(shape.el) ?? own) - 1; i >= 0; i--) {
    const { info, box: other } = shapes[i]!;
    if (!other) {
      // Unknown position (for example inside a turned group, or inherited from a
      // placeholder that has none). It may well sit behind the text, so
      // anything visible makes the background unknown rather than assumed.
      if (info.kind === 'cxnSp') continue;
      if (info.kind === 'pic' || info.kind === 'graphicFrame') return { kind: 'complex' };
      if (fillKind(info.el) === 'none') continue;
      return { kind: 'complex' };
    }
    const share = overlapShare(box, other);
    if (share < 0.25) continue;
    if (info.kind === 'pic' || info.kind === 'graphicFrame') return { kind: 'complex' };
    if (info.kind === 'cxnSp') continue;
    const kind = fillKind(info.el);
    if (kind === 'none') continue;
    if (kind === 'complex') return { kind: 'complex' };
    // A coloured shape under only part of the box: some of the text may sit
    // on the shape and some beside it, so neither colour can be trusted.
    if (share < FULLY_BEHIND || !other.exact) return { kind: 'complex' };
    return { kind: 'solid', el: info.el };
  }
  return null;
}

/** Everything drawn under a shape that touches it, the furthest back first, and whether it lies under all of it. */
export function shapesUnder(shape: ShapeInfo, slide: Slide): { info: ShapeInfo; fully: boolean }[] {
  const box = drawnBox(shape, slide);
  const { shapes, place, own } = kept?.slide === slide ? kept.drawing : drawingOf(slide);
  return shapes.slice(0, place.get(shape.el) ?? own).flatMap(({ info, box: other }) => {
    const share = box && other ? overlapShare(box, other) : 1;
    return share > 0 ? [{ info, fully: !!other?.exact && share >= FULLY_BEHIND }] : [];
  });
}

/** Shapes that overlap this one, nearest first, and how much of it each covers. One with no known place may cover it all. */
export function overlapping(shape: ShapeInfo, slide: Slide): { behind: Overlap[]; inFront: Overlap[] } {
  const box = drawnBox(shape, slide);
  const { shapes, place } = kept?.slide === slide ? kept.drawing : drawingOf(slide);
  const at = place.get(shape.el);
  if (!box || at === undefined) return { behind: [], inFront: [] };
  const overlap = ({ info, box: other }: (typeof shapes)[number]): Overlap => ({ info, share: other ? overlapShare(box, other) : 1, exact: !!other?.exact });
  const covers = (list: typeof shapes) => list.map(overlap).filter((o) => o.share > 0);
  return { behind: covers(shapes.slice(0, at)).reverse(), inFront: covers(shapes.slice(at + 1)) };
}

export interface Overlap {
  info: ShapeInfo;
  /** Share of the shape it covers, from 0 to 1. */
  share: number;
  /** False when it is turned at an angle, or its place is not known. */
  exact: boolean;
}

// --- How much room text needs ------------------------------------------------

export interface TextNeeds {
  height: number; // EMU
  widest: number; // EMU, the widest unbreakable line when wrapping is off
  widths: Map<Element, number>; // EMU of box width each paragraph needs to stay unwrapped
}

/**
 * Average advance width of English text, in em, measured from the font files
 * (or from a metric-compatible font with the same widths). Used so a change
 * of font (Calibri to Atkinson Hyperlegible Next is about 8% wider) counts
 * when deciding whether text still fits. Fonts not listed use 0.6 em, which
 * is wider than any listed font but OpenDyslexic, so unknown fonts are
 * measured cautiously.
 */
const AVERAGE_WIDTH: Record<string, number> = {
  'atkinson hyperlegible next': 0.441, // the font file the Mac app ships
  'atkinson hyperlegible': 0.441, // assumed the same as Next; not measured
  calibri: 0.408, // Carlito, metric-compatible with Calibri
  'calibri light': 0.408,
  arial: 0.443, // Liberation Sans, metric-compatible with Arial
  helvetica: 0.443,
  'helvetica neue': 0.443,
  'times new roman': 0.406, // Liberation Serif, metric-compatible
  verdana: 0.506, // DejaVu Sans, close to Verdana's proportions; approximate
  'open sans': 0.465,
  lexend: 0.486,
  lato: 0.44,
  'comic neue': 0.429,
  opendyslexic: 0.776, // the font file the Mac app ships
};

/** True when the font's width has been measured, so an estimate can rely on it. */
export const isMeasuredFont = (font: string | null | undefined): boolean => !!font && font.trim().toLowerCase() in AVERAGE_WIDTH;

/** The width used for unlisted fonts when a low estimate is the cautious one: that of the narrowest listed font. */
export const NARROWEST_WIDTH = Math.min(...Object.values(AVERAGE_WIDTH));

/** Average glyph width in em for a font name (theme font names resolved first). */
export function averageGlyphWidth(font: string | null | undefined, unlisted = 0.6): number {
  return (font && AVERAGE_WIDTH[font.trim().toLowerCase()]) || unlisted;
}

/**
 * Height of a line of single-spaced text, in em, read from the font files
 * (or from a metric-compatible font). Fonts not listed use 1.2 em.
 */
const LINE_HEIGHT: Record<string, number> = {
  'atkinson hyperlegible next': 1.3, // the font file the Mac app ships
  'atkinson hyperlegible': 1.24,
  calibri: 1.22, // Carlito
  arial: 1.15, // Liberation Sans
  'times new roman': 1.15, // Liberation Serif
  verdana: 1.16, // DejaVu Sans; approximate
  'open sans': 1.36,
  lexend: 1.25,
  'comic neue': 1.15,
  opendyslexic: 1.82, // the font file the Mac app ships
};

/** Height of a single-spaced line in em for a font name (theme font names resolved first). */
export function lineHeight(font: string | null | undefined): number {
  return (font && LINE_HEIGHT[font.trim().toLowerCase()]) || 1.2;
}

/**
 * The line spacing to aim for, in percent, for text with this line height.
 * 1.5 lines of a font with the usual 1.2 em is 1.8 em. OpenDyslexic has that
 * at single spacing, and at 1.5 its lines would be 2.7 em apart.
 */
export const wantedSpacing = (lineEm: number): number => (lineEm >= 1.8 ? 100 : 150);

/** Chinese, Japanese and Korean characters and punctuation, which are one em wide in every font. */
const FULL_WIDTH = /[\u1100-\u115F\u2E80-\u303E\u3041-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFF60\uFFE0-\uFFE6\u{20000}-\u{3FFFD}]/u;

/** Room each paragraph takes besides its lines: its indent and the space before and after it. */
export interface ParagraphRoom {
  indent: number; // EMU taken from the left of every line (marL)
  before: number; // EMU above the paragraph
  after: number; // EMU below the paragraph
}

/**
 * An estimate of the height the text needs. Each run's characters are given
 * the average width of its font (bold 6% wider) with a 5% margin for
 * caution, and lines break between words, as PowerPoint does, so a long word
 * that does not fit on a line starts the next one. Lines are 1.2 em, or the
 * height `lineOf` gives, times the line spacing. Paragraph indents and the space before and after
 * paragraphs are counted when `roomOf` is given.
 */
export function estimateText(
  txBody: Element,
  width: number,
  sizeOf: (run: Element, paragraph: Element) => number,
  spacingOf: (paragraph: Element) => number,
  glyphOf: (run: Element, paragraph: Element) => number = () => 0.6,
  roomOf: (paragraph: Element, index: number) => ParagraphRoom = () => ({ indent: 0, before: 0, after: 0 }),
  lineOf: (paragraph: Element) => number = () => 1.2,
): TextNeeds {
  const bodyPr = kid(txBody, NS.a, 'bodyPr');
  const wrap = bodyPr?.getAttribute('wrap') !== 'none';
  const lIns = Number(bodyPr?.getAttribute('lIns') ?? 91440);
  const rIns = Number(bodyPr?.getAttribute('rIns') ?? 91440);
  const tIns = Number(bodyPr?.getAttribute('tIns') ?? 45720);
  const bIns = Number(bodyPr?.getAttribute('bIns') ?? 45720);
  let height = tIns + bIns;
  let widest = 0;
  const widths = new Map<Element, number>();
  paragraphs(txBody).forEach((paragraph, index) => {
    const room = roomOf(paragraph, index);
    const usable = Math.max(1, width - lIns - rIns - room.indent);
    const runs = kids(paragraph, NS.a).filter((k) => k.localName === 'r' || k.localName === 'fld');
    const sizes = runs.map((r) => sizeOf(r, paragraph));
    // The mark at the end only sets the height of a paragraph with no text;
    // without one, that takes the size the text box gives its text.
    const size = sizes.length ? Math.max(...sizes) : sizeOf(kid(paragraph, NS.a, 'endParaRPr') ?? paragraph, paragraph);
    // A line break (a:br, Shift+Return) starts a new line within the
    // paragraph, so each stretch between breaks wraps on its own. Each
    // stretch is a list of words with their widths; spaces end words.
    const stretches: { words: number[]; spaces: number[] }[] = [{ words: [0], spaces: [0] }];
    let i = 0;
    for (const child of kids(paragraph, NS.a)) {
      if (child.localName === 'br') stretches.push({ words: [0], spaces: [0] });
      else if (child.localName === 'r' || child.localName === 'fld') {
        const t = textOf(kid(child, NS.a, 't'));
        const rPr = kid(child, NS.a, 'rPr');
        const bold = rPr?.getAttribute('b') === '1' || rPr?.getAttribute('b') === 'true';
        const em = sizes[i]! * EMU_PER_POINT;
        const glyph = glyphOf(child, paragraph) * (bold ? 1.06 : 1) * 1.05 * em;
        const stretch = stretches[stretches.length - 1]!;
        for (const ch of t) {
          if (ch === ' ' || ch === '\t') {
            stretch.spaces[stretch.spaces.length - 1]! += glyph;
            if (stretch.words[stretch.words.length - 1]! > 0) { stretch.words.push(0); stretch.spaces.push(0); }
          } else {
            stretch.words[stretch.words.length - 1]! += FULL_WIDTH.test(ch) ? em : glyph;
          }
        }
        i++;
      }
    }
    let lines = 0;
    for (const { words, spaces } of stretches) {
      const total = words.reduce((a, b) => a + b, 0) + spaces.reduce((a, b) => a + b, 0);
      const unwrapped = total + lIns + rIns + room.indent;
      widest = Math.max(widest, unwrapped);
      widths.set(paragraph, Math.max(widths.get(paragraph) ?? 0, unwrapped));
      if (!wrap) { lines += 1; continue; }
      let count = 1;
      let line = 0;
      words.forEach((word, n) => {
        if (line > 0 && line + word > usable) { count++; line = 0; }
        // A word wider than the line is broken across lines.
        if (word > usable) { count += Math.ceil(word / usable) - 1; line = word % usable; }
        else line += word;
        line += spaces[n]!;
      });
      lines += count;
    }
    height += room.before + lines * size * lineOf(paragraph) * spacingOf(paragraph) * EMU_PER_POINT + room.after;
  });
  return { height, widest, widths };
}

/** Gives the shape its own position (copied from its placeholder if inherited) and sets its height. */
export function setShapeBox(shape: ShapeInfo, box: Box): void {
  const spPr = kid(shape.el, NS.p, 'spPr');
  if (!spPr) return;
  let xfrm = kid(spPr, NS.a, 'xfrm');
  if (!xfrm) {
    xfrm = make(spPr.ownerDocument!, NS.a, 'a:xfrm');
    insertOrdered(spPr, xfrm, SPPR_ORDER);
  }
  let off = kid(xfrm, NS.a, 'off');
  let ext = kid(xfrm, NS.a, 'ext');
  if (!off) { off = make(xfrm.ownerDocument!, NS.a, 'a:off'); xfrm.insertBefore(off, xfrm.firstChild); }
  if (!ext) { ext = make(xfrm.ownerDocument!, NS.a, 'a:ext'); xfrm.appendChild(ext); }
  off.setAttribute('x', String(Math.round(box.x)));
  off.setAttribute('y', String(Math.round(box.y)));
  ext.setAttribute('cx', String(Math.round(box.cx)));
  ext.setAttribute('cy', String(Math.round(box.cy)));
}

