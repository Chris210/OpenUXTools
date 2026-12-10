// SPDX-License-Identifier: GPL-3.0-or-later
// Where shapes sit on the slide, and an estimate of how much room text needs.
// Used so fixes never push text off the slide, and so contrast is measured
// against what is really behind the text (a dark band, a photo), not just the
// slide background.

import { NS, kid, kids, make, insertOrdered, SPPR_ORDER } from './xml.ts';
import type { Element } from './xml.ts';
import { findPlaceholder, paragraphs, spTree, shapeInfo } from './pptx.ts';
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

function boxOf(xfrm: Element | null): Box | null {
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

/** The shape's position on the slide, inherited from its placeholder if needed. Null if unknown. */
export function shapeBox(shape: ShapeInfo, slide: Slide): Box | null {
  if (inGroup(shape.el)) return null;
  const own = boxOf(xfrmOf(shape.el));
  if (own) return own;
  if (!shape.placeholder) return null;
  const onLayout = findPlaceholder(slide.layout, shape.placeholder);
  const fromLayout = boxOf(xfrmOf(onLayout?.el));
  if (fromLayout) return fromLayout;
  const onMaster = findPlaceholder(slide.master, shape.placeholder);
  return boxOf(xfrmOf(onMaster?.el));
}

function overlapShare(inner: Box, outer: Box): number {
  const w = Math.min(inner.x + inner.cx, outer.x + outer.cx) - Math.max(inner.x, outer.x);
  const h = Math.min(inner.y + inner.cy, outer.y + outer.cy) - Math.max(inner.y, outer.y);
  if (w <= 0 || h <= 0 || inner.cx <= 0 || inner.cy <= 0) return 0;
  return (w * h) / (inner.cx * inner.cy);
}

/** Shapes drawn under the given one, nearest first: earlier slide shapes, then layout and master artwork. */
export function shapesBehind(shape: ShapeInfo, slide: Slide): { info: ShapeInfo; box: Box | null }[] {
  const out: { info: ShapeInfo; box: Box | null }[] = [];
  const tree = spTree(slide.doc);
  if (tree) {
    const top = kids(tree, NS.p).filter((k) => ['sp', 'pic', 'graphicFrame', 'cxnSp', 'grpSp'].includes(k.localName ?? ''));
    const index = top.indexOf(shape.el);
    const below = index >= 0 ? top.slice(0, index) : [];
    for (const el of below.reverse()) {
      const info = shapeInfo(el);
      out.push({ info, box: shapeBox(info, slide) });
    }
  }
  const showMaster = (doc: typeof slide.doc | null) => doc?.documentElement?.getAttribute('showMasterSp') !== '0';
  const artwork = (doc: typeof slide.doc | null) => {
    const t = doc ? spTree(doc) : null;
    if (!t) return;
    const els = kids(t, NS.p).filter((k) => ['sp', 'pic', 'graphicFrame', 'cxnSp', 'grpSp'].includes(k.localName ?? ''));
    for (const el of els.reverse()) {
      const info = shapeInfo(el);
      if (info.placeholder) continue; // placeholders only show through on the slide itself
      out.push({ info, box: boxOf(xfrmOf(el)) });
    }
  };
  if (showMaster(slide.doc)) {
    artwork(slide.layout);
    if (showMaster(slide.layout)) artwork(slide.master);
  }
  return out;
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
  const box = shapeBox(shape, slide);
  if (!box) return { kind: 'complex' };
  for (const { info, box: other } of shapesBehind(shape, slide)) {
    if (!other) {
      // Unknown position (for example inside a group, or inherited from a
      // placeholder that has none). It may well sit behind the text, so
      // anything visible makes the background unknown rather than assumed.
      if (info.kind === 'cxnSp') continue;
      if (info.kind === 'pic' || info.kind === 'graphicFrame' || info.kind === 'grpSp') return { kind: 'complex' };
      if (fillKind(info.el) === 'none') continue;
      return { kind: 'complex' };
    }
    const share = overlapShare(box, other);
    if (share < 0.25) continue;
    if (info.kind === 'pic' || info.kind === 'graphicFrame' || info.kind === 'grpSp') return { kind: 'complex' };
    if (info.kind === 'cxnSp') continue;
    const kind = fillKind(info.el);
    if (kind === 'none') continue;
    if (kind === 'complex') return { kind: 'complex' };
    // A coloured shape under only part of the box: some of the text may sit
    // on the shape and some beside it, so neither colour can be trusted.
    if (share < FULLY_BEHIND) return { kind: 'complex' };
    return { kind: 'solid', el: info.el };
  }
  return null;
}

// --- How much room text needs ------------------------------------------------

export interface TextNeeds {
  height: number; // EMU
  widest: number; // EMU, the widest unbreakable line when wrapping is off
}

/**
 * A deliberately cautious estimate of the height the text needs. Average
 * glyph width is taken as 0.6 em, which suits wide, legible fonts such as
 * Atkinson Hyperlegible; lines are 1.2 em times the line spacing.
 */
export function estimateText(txBody: Element, width: number, sizeOf: (run: Element, paragraph: Element) => number, spacingOf: (paragraph: Element) => number): TextNeeds {
  const bodyPr = kid(txBody, NS.a, 'bodyPr');
  const wrap = bodyPr?.getAttribute('wrap') !== 'none';
  const lIns = Number(bodyPr?.getAttribute('lIns') ?? 91440);
  const rIns = Number(bodyPr?.getAttribute('rIns') ?? 91440);
  const tIns = Number(bodyPr?.getAttribute('tIns') ?? 45720);
  const bIns = Number(bodyPr?.getAttribute('bIns') ?? 45720);
  const usable = Math.max(1, width - lIns - rIns);
  let height = tIns + bIns;
  let widest = 0;
  for (const paragraph of paragraphs(txBody)) {
    const runs = kids(paragraph, NS.a).filter((k) => k.localName === 'r' || k.localName === 'fld');
    const sizes = runs.map((r) => sizeOf(r, paragraph));
    const endSize = Number(kid(paragraph, NS.a, 'endParaRPr')?.getAttribute('sz') ?? 0) / 100;
    const size = Math.max(...sizes, endSize || 0, sizes.length ? 0 : 18);
    // A line break (a:br, Shift+Return) starts a new line within the
    // paragraph, so each stretch between breaks wraps on its own.
    const stretches: number[] = [0];
    let i = 0;
    for (const child of kids(paragraph, NS.a)) {
      if (child.localName === 'br') stretches.push(0);
      else if (child.localName === 'r' || child.localName === 'fld') {
        const t = kid(child, NS.a, 't')?.textContent ?? '';
        stretches[stretches.length - 1]! += t.length * 0.6 * sizes[i]! * EMU_PER_POINT;
        i++;
      }
    }
    let lines = 0;
    for (const textWidth of stretches) {
      widest = Math.max(widest, textWidth + lIns + rIns);
      lines += wrap ? Math.max(1, Math.ceil(textWidth / usable)) : 1;
    }
    height += lines * size * 1.2 * spacingOf(paragraph) * EMU_PER_POINT;
  }
  return { height, widest };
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

