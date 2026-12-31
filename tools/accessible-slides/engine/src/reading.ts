// SPDX-License-Identifier: GPL-3.0-or-later
// What a screen reader finds on each slide of the copy, in reading order, and
// the order a person chose for a slide. The list says what is saved in the
// file: PowerPoint, Keynote and VoiceOver settings can word it differently.

import type { Context } from './context.ts';
import { equations } from './describe.ts';
import { isDecorative, setDecorative } from './edit.ts';
import { drawnBox, overlaps } from './geometry.ts';
import { paragraphText, shapeInfo, spTree } from './pptx.ts';
import type { ShapeInfo, Slide } from './pptx.ts';
import { NS, desc, kid, kids, path } from './xml.ts';
import type { Document, Element } from './xml.ts';

export type ReadingKind = 'title' | 'text' | 'footer' | 'picture' | 'chart' | 'diagram' | 'video' | 'audio' | 'table' | 'group' | 'shape' | 'object';

export interface ReadingItem {
  /** Names the object in RunOptions.readingOrder. */
  key: string;
  kind: ReadingKind;
  /** The object's name in PowerPoint's Selection Pane. */
  name: string;
  /** The words that are read, '' when there are none. */
  text: string;
  /** True for a picture, chart, video or object with no description. */
  missing: boolean;
  /** True when it is marked as decorative, so screen readers skip it. */
  skipped: boolean;
}

/** The objects directly on a slide, in file order, which is the reading order. */
export function topLevel(doc: Document): Element[] {
  const tree = spTree(doc);
  return tree ? kids(tree).filter((k) => !['nvGrpSpPr', 'grpSpPr', 'extLst'].includes(k.localName ?? '')) : [];
}

/** The shape itself: PowerPoint wraps newer kinds in mc:AlternateContent. */
function unwrapped(el: Element): Element {
  if (el.localName !== 'AlternateContent') return el;
  const choice = kid(el, NS.mc, 'Choice') ?? kid(el, NS.mc, 'Fallback');
  return (choice && kids(choice)[0]) ?? el;
}

/**
 * Each object's key is its shape id, or `id.2` and so on where an id is
 * repeated. Keys are given out once and kept with the object, so they stay
 * the same after the objects are moved.
 */
export function readingKeys(ctx: Context, slide: Slide): Map<Element, string> {
  const keys = ctx.readingKeys;
  const objects = topLevel(slide.doc);
  const used = new Set(objects.map((el) => keys.get(el)));
  for (const el of objects) {
    if (keys.has(el)) continue;
    const id = String(shapeInfo(unwrapped(el)).id);
    let key = id;
    for (let n = 2; used.has(key); n++) key = `${id}.${n}`;
    used.add(key);
    keys.set(el, key);
  }
  return keys;
}

function kindOf(shape: ShapeInfo): ReadingKind {
  const { el } = shape;
  if (shape.role === 'title') return 'title';
  if (shape.role === 'footer') return 'footer';
  if (el.localName === 'grpSp') return 'group';
  if (el.localName === 'pic') {
    if (desc(el, NS.a, 'videoFile').length) return 'video';
    return desc(el, NS.a, 'audioFile').length || desc(el, NS.a, 'wavAudioFile').length ? 'audio' : 'picture';
  }
  if (el.localName === 'graphicFrame') {
    const uri = desc(el, NS.a, 'graphicData')[0]?.getAttribute('uri') ?? '';
    if (uri.endsWith('/table')) return 'table';
    if (uri.endsWith('/chart') || uri.includes('chartex')) return 'chart';
    return uri.endsWith('/diagram') ? 'diagram' : 'object';
  }
  if (el.localName === 'sp') return kid(el, NS.p, 'txBody') ? 'text' : 'shape';
  return el.localName === 'cxnSp' ? 'shape' : 'object';
}

const lines = (body: Element | null) => (body ? kids(body, NS.a, 'p').map((p) => paragraphText(p).trim()).filter(Boolean).join('\n') : '');

/** What one object says. Null when there is nothing to read, such as a plain line or an empty box. */
function read(wrapper: Element): Omit<ReadingItem, 'key'> | null {
  const el = unwrapped(wrapper);
  const shape = shapeInfo(el);
  if (['1', 'true'].includes(shape.cNvPr?.getAttribute('hidden') ?? '')) return null;
  let kind = kindOf(shape);
  const about = (shape.cNvPr?.getAttribute('descr') ?? '').trim();
  if (shape.cNvPr && isDecorative(shape.cNvPr)) return { kind, name: shape.name, text: '', missing: false, skipped: true };
  let text = about;
  let missing = false;
  if (kind === 'group') {
    const inside = kids(el).map((child) => (/^(nvGrpSpPr|grpSpPr|extLst)$/.test(child.localName!) ? null : read(child))).filter((item) => item && !item.skipped);
    text = [about, ...inside.map((item) => item!.text)].filter(Boolean).join('\n');
    missing = !about && inside.some((item) => item!.missing);
  } else if (kind === 'table') {
    text = [about, ...desc(el, NS.a, 'tr').map((row) => kids(row, NS.a, 'tc').map((cell) => lines(kid(cell, NS.a, 'txBody')).replaceAll('\n', ' ')).filter(Boolean).join(', '))].filter(Boolean).join('\n');
  } else if (el.localName === 'sp') {
    const words = lines(path(el, NS.p, 'txBody'));
    if (equations(el).length) {
      text = [words, about].filter(Boolean).join('\n');
      missing = !about;
    } else if (words) text = words;
    else if (about) kind = 'shape';
  } else {
    missing = !about && kind !== 'shape';
  }
  return text || missing ? { kind, name: shape.name, text, missing, skipped: false } : null;
}

export function readingList(ctx: Context, slide: Slide): ReadingItem[] {
  const keys = readingKeys(ctx, slide);
  return topLevel(slide.doc).flatMap((el) => {
    const item = read(el);
    return item ? [{ key: keys.get(el)!, ...item }] : [];
  });
}

/**
 * Puts each slide's objects in the order a person chose in Preview. The file
 * keeps one order for reading and for stacking, so an object with nothing to
 * read (a panel, a background picture) stays behind everything it was behind.
 * Objects that are read go exactly where the person put them; when two that
 * overlap swap places, the change is listed for them to check.
 */
export function applyChosenOrder(ctx: Context): void {
  for (const slide of ctx.pkg.slides) {
    const chosen = ctx.options.readingOrder?.[String(slide.number)] ?? [];
    const skip = ctx.options.readingSkipped?.[String(slide.number)] ?? [];
    if (!chosen.length && !skip.length) continue;
    const keys = readingKeys(ctx, slide);
    const all = topLevel(slide.doc).map((el, index) => {
      const item = read(el);
      const shape = shapeInfo(unwrapped(el));
      const at = chosen.indexOf(keys.get(el)!);
      // A slide keeps its title: screen reader users move between slides by it.
      const skipped = skip.includes(keys.get(el)!) && shape.role !== 'title' && !!shape.cNvPr && !item?.skipped;
      return {
        skipped,
        cNvPr: shape.cNvPr,
        el,
        index,
        name: shape.name,
        box: drawnBox(shape, slide),
        read: !!item && !item.skipped && !skipped,
        // Something added since the order was chosen: a title goes first, anything else last.
        rank: at >= 0 ? at : shape.role === 'title' ? -1 : chosen.length + index,
      };
    });
    type Entry = (typeof all)[number];
    const overlap = (a: Entry, b: Entry) => !a.box || !b.box || overlaps(a.box, b.box);
    // Built from the end: each unread object goes as far forward as it can
    // while staying behind what it was behind, so outlines drawn over a
    // picture stay over it too.
    const waiting = all.filter((e) => e.read).sort((a, b) => a.rank - b.rank);
    const unread = all.filter((e) => !e.read);
    // Each unread object waits for everything it is behind; counting them
    // once keeps a slide with thousands of shapes quick.
    const inFront = new Map(unread.map((u) => [u, all.filter((e) => e.index > u.index && overlap(u, e)).length]));
    // With no chosen order, only what is read out changes: nothing moves.
    const order: Entry[] = chosen.length ? [] : all;
    while (order.length < all.length) {
      const free = unread.filter((u) => inFront.get(u) === 0).pop();
      const next = free ?? waiting.pop()!;
      if (free) unread.splice(unread.indexOf(free), 1);
      for (const u of unread) if (next.index > u.index && overlap(u, next)) inFront.set(u, inFront.get(u)! - 1);
      order.unshift(next);
    }
    const silenced = all.filter((e) => e.skipped);
    const moved = !order.every((e, i) => e.index === i);
    if (!moved && !silenced.length) continue;
    const swapped = order.some((a, i) => order.slice(i + 1).some((b) => a.index > b.index && a.box && b.box && overlap(a, b)));
    const detail = [
      moved ? 'Screen readers will read this slide in the order you chose.' : '',
      silenced.length ? `Marked as decorative, so screen readers skip it: ${silenced.map((e) => e.name).join(', ')}.` : '',
      swapped ? 'Some objects that overlap have swapped places, so check that nothing is hidden.' : '',
    ].filter(Boolean).join(' ');
    if (ctx.report('reading-order', slide.number, { count: 1, severity: 'fail', chosen: true, detail, reviewed: !swapped || !!ctx.options.reviewed?.includes(`reading-order:${slide.number}`) })) {
      const tree = spTree(slide.doc)!;
      const anchor = kids(tree).find((k) => k.localName === 'extLst') ?? null;
      for (const e of silenced) setDecorative(e.cNvPr!, true);
      for (const e of order) tree.insertBefore(e.el, anchor);
      ctx.pkg.touch(slide.path);
    }
  }
}
