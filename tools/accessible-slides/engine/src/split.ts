// SPDX-License-Identifier: GPL-3.0-or-later
// Moving text that would run off the bottom of a slide onto a new slide, and
// writing text sizes out in full so every viewer lays the slide out the same.
//
// Splitting: when the fixes make a list too long for its slide (larger text,
// 1.5 line spacing, a wider font), the first top-level (level 1) bullet that
// would run below the slide moves, with its sub-bullets and every bullet after
// it, to a new slide placed straight after. The new slide is a copy of the
// slide (same layout, title, pictures), holding only the moved bullets, and
// its title says it continues. Text is never shrunk to make it fit.
//
// Writing sizes out: PowerPoint's "shrink text on overflow" stores a scale
// (fontScale, lnSpcReduction) that only PowerPoint applies. Quick Look, and
// so the app's preview, ignores it and draws the text at full size. The
// engine therefore writes the sizes and line spacing PowerPoint would use
// into the text itself, so the preview and the exported file look the same.

import { NS, PPR_ORDER, desc, insertOrdered, kid, kids, parseXml, path, remove, serializeXml } from './xml.ts';
import type { Document, Element } from './xml.ts';
import { ADDED_SLIDE_NUMBER, continuedLabel, nextSlideId, paragraphText, shapes, textBodies } from './pptx.ts';
import type { Package, ShapeInfo, Slide } from './pptx.ts';
import { levelChain, runStyle } from './style.ts';
import { ensureParagraphProps, ensureRunProps, setLineSpacing } from './edit.ts';
import { animatesParagraphs, moveParagraphAnimations } from './animations.ts';
import { setShapeBox } from './geometry.ts';
import type { Box } from './geometry.ts';
import { nextFreePath, relative, removeCommentLink } from './review-notes.ts';

const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const CT = 'application/vnd.openxmlformats-officedocument.presentationml';

/** Relationship types a copied slide can share with the slide it copies (a "slide" one is a link to another slide). */
const SHAREABLE = /\/(slide|slideLayout|image|hyperlink|media|audio|video)$/;
/** Relationship types that belong to one slide and are not copied. */
const NOT_COPIED = /\/(notesSlide|comments)$/;

const level = (paragraph: Element) => Number(kid(paragraph, NS.a, 'pPr')?.getAttribute('lvl') ?? 0);
const hasText = (paragraph: Element) => paragraphText(paragraph).trim() !== '';

/**
 * The paragraphs of a text box in groups: each group is a level 1 paragraph
 * with the deeper paragraphs and empty paragraphs that follow it. Paragraphs
 * before the first level 1 paragraph join the first group.
 */
export function bulletGroups(body: Element): Element[][] {
  const groups: Element[][] = [];
  for (const paragraph of kids(body, NS.a, 'p')) {
    if (level(paragraph) === 0 && hasText(paragraph) && groups.length && groups[groups.length - 1]!.some(hasText)) groups.push([paragraph]);
    else if (groups.length) groups[groups.length - 1]!.push(paragraph);
    else groups.push([paragraph]);
  }
  return groups;
}

/** A group's paragraphs without the empty paragraphs at its end. */
const trimmed = (group: Element[]) => {
  const out = [...group];
  while (out.length > 1 && !hasText(out[out.length - 1]!)) out.pop();
  return out;
};

/** A copy of `body` holding only `paragraphs` (copied). */
export function bodyWith(body: Element, paragraphs: Element[]): Element {
  const copy = body.cloneNode(false) as Element;
  for (const child of kids(body)) if (child.localName !== 'p') copy.appendChild(child.cloneNode(true));
  for (const paragraph of paragraphs) copy.appendChild(paragraph.cloneNode(true));
  return copy;
}

/** A split decided for one text box: the paragraphs of each slide, in order. */
export interface SplitPlan {
  slide: Slide;
  shape: ShapeInfo;
  box: Box;
  /** Paragraphs for the slide itself, then for each new slide. */
  pages: Element[][];
  /** Height each page's text needs, in EMU. */
  heights: number[];
  /** Each page's animations, when single paragraphs are animated (null for a page with none). */
  timings?: (Element | null)[];
}

/**
 * Works out how to share a text box's bullets between this slide and new
 * slides after it, so that no text runs below `limit` (EMU of height the box
 * may take). Null when the text has fewer than two level 1 bullets, or one
 * paragraph on its own is too long for a slide.
 */
export function planSplit(body: Element, limit: number, heightOf: (body: Element) => number): { pages: Element[][]; heights: number[] } | null {
  const bullets = bulletGroups(body).filter((g) => g.some(hasText));
  if (bullets.length < 2) return null;
  // A level 1 bullet whose sub-bullets make it too long for one slide is
  // shared out between slides at its sub-bullets, so its first sub-bullets
  // stay with it and the rest continue on the next slide.
  const groups: Element[][] = [];
  for (const group of bullets) {
    if (heightOf(bodyWith(body, trimmed(group))) <= limit) { groups.push(group); continue; }
    for (const paragraph of group) {
      if (groups.length && groups[groups.length - 1] !== undefined && !hasText(paragraph)) groups[groups.length - 1]!.push(paragraph);
      else groups.push([paragraph]);
    }
  }
  const pages: Element[][][] = [];
  const heights: number[] = [];
  let current: Element[][] = [];
  let currentHeight = 0;
  for (const group of groups) {
    const tryGroups = [...current, group];
    const height = heightOf(bodyWith(body, trimmed(tryGroups.flat())));
    if (height <= limit) {
      current = tryGroups;
      currentHeight = height;
      continue;
    }
    if (!current.length) return null; // one bullet on its own is too long
    pages.push(current);
    heights.push(currentHeight);
    current = [group];
    currentHeight = heightOf(bodyWith(body, trimmed(group)));
    if (currentHeight > limit) return null;
  }
  if (current.length) { pages.push(current); heights.push(currentHeight); }
  if (pages.length < 2) return null;
  // A last slide with one bullet looks like a mistake, so it takes one more
  // from the slide before, if that slide keeps at least two.
  const last = pages.length - 1;
  if (pages[last]!.length === 1 && pages[last - 1]!.length > 2) {
    const fuller = [pages[last - 1]!.at(-1)!, ...pages[last]!];
    const height = heightOf(bodyWith(body, trimmed(fuller.flat())));
    if (height <= limit) {
      pages[last - 1] = pages[last - 1]!.slice(0, -1);
      pages[last] = fuller;
      heights[last - 1] = heightOf(bodyWith(body, trimmed(pages[last - 1]!.flat())));
      heights[last] = height;
    }
  }
  return { pages: pages.map((page) => trimmed(page.flat())), heights };
}

/** True when the slide can be copied: it uses nothing that a copy could not share. */
export function canCopySlide(slide: Slide): boolean {
  return slide.rels.every((r) => r.external || SHAREABLE.test(r.type) || NOT_COPIED.test(r.type));
}

/** Keeps only the first page's paragraphs in the slide's own text box. */
export function applyFirstPage(plan: SplitPlan): void {
  const body = path(plan.shape.el, NS.p, 'txBody');
  if (!body) return;
  const root = plan.slide.doc.documentElement!;
  const timing = kid(root, NS.p, 'timing');
  if (animatesParagraphs(timing, plan.shape.id)) {
    const before = kids(body, NS.a, 'p');
    plan.timings = plan.pages.map((page) => {
      const copy = timing.cloneNode(true) as Element;
      const now = before.map((p) => (page.includes(p) ? [page.indexOf(p)] : []));
      return moveParagraphAnimations(copy, plan.shape.id, now) ? copy : null;
    });
    setTiming(plan.slide.doc, plan.timings[0]!);
  }
  const keep = new Set(plan.pages[0]);
  for (const paragraph of kids(body, NS.a, 'p')) if (!keep.has(paragraph)) remove(paragraph);
  if (plan.heights[0]! > plan.box.cy) setShapeBox(plan.shape, { ...plan.box, cy: plan.heights[0]! });
}

/** Replaces a slide's animations. */
function setTiming(doc: Document, timing: Element | null): void {
  const root = doc.documentElement!;
  const old = kid(root, NS.p, 'timing');
  if (old) remove(old);
  if (timing) root.insertBefore(doc.importNode(timing, true), kid(root, NS.p, 'extLst'));
}

/** How a paragraph is numbered (its own setting or an inherited one), or null when it is not. */
function autoNumber(shape: ShapeInfo, slide: Slide, presentation: Document | null, paragraph: Element): Element | null {
  const pPr = kid(paragraph, NS.a, 'pPr');
  for (const el of [pPr, ...levelChain(shape, slide, presentation, level(paragraph)).map((s) => s.el)]) {
    const kind = el && kids(el, NS.a).find((k) => ['buNone', 'buAutoNum', 'buChar', 'buBlip'].includes(k.localName ?? ''));
    if (kind) return kind.localName === 'buAutoNum' ? kind : null;
  }
  return null;
}

/**
 * PowerPoint numbers each text box from the start, so a numbered list that
 * continues on a new slide is told which number to carry on from. Every point
 * of the list gets the same start, as PowerPoint itself writes it. `pages`
 * holds the paragraphs as they were; `copies` the same paragraphs of `page`
 * on the new slide.
 */
function continueNumbers(plan: SplitPlan, page: number, copies: Element[], presentation: Document | null): void {
  interface List { kind: string; count: number; startAt: number; from: number | null }
  const lists = new Map<number, List>();
  const first = plan.pages.slice(0, page).reduce((n, p) => n + p.length, 0);
  plan.pages.slice(0, page + 1).flat().forEach((paragraph, index) => {
    if (!hasText(paragraph)) return; // an empty paragraph shows no number and does not end a list
    const lvl = level(paragraph);
    for (const deeper of [...lists.keys()]) if (deeper > lvl) lists.delete(deeper);
    const auto = autoNumber(plan.shape, plan.slide, presentation, paragraph);
    if (!auto) { lists.delete(lvl); return; }
    const startAt = Number(auto.getAttribute('startAt') ?? 1);
    const kind = `${auto.getAttribute('type')} ${startAt}`;
    let list = lists.get(lvl);
    if (list?.kind !== kind) {
      list = { kind, count: 0, startAt, from: null };
      lists.set(lvl, list);
    }
    const number = list.startAt + list.count++;
    const copy = copies[index - first];
    if (index < first || !copy) return;
    list.from ??= number;
    if (list.from === startAt) return;
    const pPr = ensureParagraphProps(copy);
    let own = kid(pPr, NS.a, 'buAutoNum');
    if (!own) own = insertOrdered(pPr, copy.ownerDocument!.importNode(auto, true) as Element, PPR_ORDER);
    own.setAttribute('startAt', String(list.from));
  });
}

/** Index of a shape among all shapes of its slide, to find it again in a copy. */
const shapeIndex = (doc: Document, el: Element) => shapes(doc, { intoGroups: true }).findIndex((s) => s.el === el);

/**
 * Adds the new slides of every plan to the deck, each straight after the
 * slide it continues, and returns how many slides follow each original slide
 * (by original slide number). Call after every other change to the slides,
 * as the copies are made from the slides as they are then.
 */
export function insertContinuations(pkg: Package, plans: SplitPlan[], titleLanguage: string): { added: Map<number, number>; copies: { source: Slide; doc: Document; path: string }[] } {
  const added = new Map<number, number>();
  const copies: { source: Slide; doc: Document; path: string }[] = [];
  const presDoc = pkg.xml('ppt/presentation.xml');
  const list = path(presDoc?.documentElement, NS.p, 'sldIdLst');
  if (!presDoc || !list) return { added, copies };
  const presRels = pkg.rels('ppt/presentation.xml');
  for (const plan of plans) {
    const { slide } = plan;
    const sldId = kids(list, NS.p, 'sldId').find((el) => presRels.find((r) => r.id === el.getAttributeNS(NS.r, 'id'))?.target === slide.path);
    if (!sldId) continue;
    const index = shapeIndex(slide.doc, plan.shape.el);
    let after = sldId;
    const total = plan.pages.length;
    for (let page = 1; page < total; page++) {
      const doc = parseXml(serializeXml(slide.doc));
      const shape = shapes(doc, { intoGroups: true })[index];
      const body = shape ? path(shape.el, NS.p, 'txBody') : null;
      if (!shape || !body) break;
      for (const paragraph of kids(body, NS.a, 'p')) remove(paragraph);
      const moved = plan.pages[page]!.map((paragraph) => body.appendChild(doc.importNode(paragraph, true)) as Element);
      continueNumbers(plan, page, moved, presDoc);
      removeCommentLink(doc); // comments stay with the slide itself
      if (plan.timings) setTiming(doc, plan.timings[page]!);
      setShapeBox(shape, { ...plan.box, cy: Math.max(plan.box.cy, plan.heights[page]!) });
      markContinued(doc, page + 1, total, titleLanguage);
      const { sldId: next, path: copyPath } = addSlideAfter(pkg, presDoc, list, after, doc, slide);
      after = next;
      copies.push({ source: slide, doc, path: copyPath });
      added.set(slide.number, (added.get(slide.number) ?? 0) + 1);
    }
  }
  return { added, copies };
}

/** Every slide part in the order the deck shows them. */
export function finalSlideOrder(pkg: Package): string[] {
  const presDoc = pkg.xml('ppt/presentation.xml');
  const list = path(presDoc?.documentElement, NS.p, 'sldIdLst');
  const rels = pkg.rels('ppt/presentation.xml');
  return list ? kids(list, NS.p, 'sldId').map((el) => rels.find((r) => r.id === el.getAttributeNS(NS.r, 'id'))?.target ?? '').filter(Boolean) : [];
}

/** Adds " (continued)" to the copy's title, or " (continued, 2 of 3)" when the slide was split more than once. */
function markContinued(doc: Document, page: number, total: number, language: string): void {
  const title = textBodies(doc).find(({ shape }) => shape.role === 'title');
  const paragraphs = title ? kids(title.body, NS.a, 'p').filter((p) => paragraphText(p).trim()) : [];
  const last = paragraphs[paragraphs.length - 1];
  if (!last) return;
  const runs = kids(last, NS.a).filter((k) => k.localName === 'r');
  const lastRun = runs[runs.length - 1];
  if (!lastRun) return;
  const run = lastRun.cloneNode(true) as Element;
  const rPr = ensureRunProps(run);
  rPr.setAttribute('lang', language);
  const t = kid(run, NS.a, 't');
  if (!t) return;
  t.textContent = continuedLabel(page, total);
  last.insertBefore(run, lastRun.nextSibling);
}

/** Saves `doc` as a new slide after the slide `after` in the slide list, with the same relationships as `source` (less its notes and comments). */
function addSlideAfter(pkg: Package, presDoc: Document, list: Element, after: Element, doc: Document, source: Slide): { sldId: Element; path: string } {
  const slidePath = nextFreePath(pkg, (n) => `ppt/slides/slide${n}.xml`);
  pkg.putXml(slidePath, doc);
  pkg.addContentType(slidePath, `${CT}.slide+xml`);
  const slash = source.path.lastIndexOf('/');
  const sourceRels = pkg.xml(`${source.path.slice(0, slash)}/_rels/${source.path.slice(slash + 1)}.rels`);
  if (sourceRels?.documentElement) {
    const rels = parseXml(serializeXml(sourceRels));
    for (const rel of kids(rels.documentElement!, NS.rel, 'Relationship')) if (NOT_COPIED.test(rel.getAttribute('Type') ?? '')) remove(rel);
    pkg.putXml(`ppt/slides/_rels/${slidePath.slice('ppt/slides/'.length)}.rels`, rels);
  }
  const rid = pkg.addRelationship('ppt/presentation.xml', `${REL}/slide`, relative('ppt', slidePath));
  const id = nextSlideId(list);
  const sldId = presDoc.createElementNS(NS.p, 'p:sldId');
  sldId.setAttribute('id', String(id));
  sldId.setAttributeNS(NS.r, 'r:id', rid);
  list.insertBefore(sldId, after.nextSibling);
  // Sections (PowerPoint 2010+) must list every slide, so the new slide
  // joins the section of the slide it continues.
  const previous = after.getAttribute('id');
  for (const entry of desc(presDoc, NS.p14, 'sldId')) {
    if (entry.getAttribute('id') !== previous) continue;
    const added = presDoc.createElementNS(NS.p14, 'p14:sldId');
    added.setAttribute('id', String(id));
    entry.parentNode!.insertBefore(added, entry.nextSibling);
  }
  pkg.touch('ppt/presentation.xml');
  return { sldId, path: slidePath };
}

/**
 * Renumbers the "Slide N of T" text EverySlide adds, after new slides were
 * inserted. `slidePaths` is every slide in its final order, without the
 * review slide; `shift` counts an overview slide that will go first.
 */
export function renumberAddedSlideNumbers(pkg: Package, slidePaths: string[], shift: number): void {
  const total = slidePaths.length + shift;
  slidePaths.forEach((slidePath, index) => {
    const doc = pkg.xml(slidePath);
    if (!doc) return;
    for (const shape of shapes(doc)) {
      if (shape.name !== ADDED_SLIDE_NUMBER) continue;
      const t = desc(shape.el, NS.a, 't')[0];
      if (!t || !/^Slide \d+ of \d+$/.test(t.textContent ?? '')) continue;
      t.textContent = `Slide ${index + 1 + shift} of ${total}`;
      pkg.touch(slidePath);
    }
  });
}

/**
 * Writes the text sizes and line spacing that PowerPoint's "shrink text on
 * overflow" would use into the text itself, and removes the stored scale, so
 * every viewer draws the text at the same size. `slide` gives the layout,
 * master and theme the sizes are inherited from; `doc` may be a copy of it.
 */
export function writeOutAutofit(slide: Slide, doc: Document, presentation: Document | null): boolean {
  let changed = false;
  const view: Slide = { ...slide, doc };
  for (const { body, shape } of textBodies(doc)) {
    const sizes = writeOutSizes(body, shape, view, presentation);
    const spacing = writeOutSpacing(body, shape, view, presentation);
    changed ||= sizes || spacing;
  }
  return changed;
}

/** Everything in a paragraph with a text size: its runs, fields, line breaks and the mark at its end. */
export function sizedParts(paragraph: Element): Element[] {
  return kids(paragraph, NS.a).filter((k) => ['r', 'fld', 'br', 'endParaRPr'].includes(k.localName ?? ''));
}

/** The element that holds the text size of one of the `sizedParts`. */
export const sizeHolder = (part: Element): Element | null => (part.localName === 'endParaRPr' ? part : kid(part, NS.a, 'rPr'));

/** Writes the scaled text sizes of one text box into its text, and removes the scale. */
export function writeOutSizes(body: Element, shape: ShapeInfo, slide: Slide, presentation: Document | null): boolean {
  const autofit = path(body, NS.a, 'bodyPr', 'normAutofit');
  const scale = autofit?.getAttribute('fontScale');
  if (!autofit || !scale) return false;
  for (const paragraph of kids(body, NS.a, 'p')) {
    for (const part of sizedParts(paragraph)) {
      // runStyle applies the scale; with no size anywhere, PowerPoint uses 18 pt.
      const size = runStyle(part, paragraph, shape, slide, presentation).sizeHundredths ?? Math.round((1800 * Number(scale)) / 100000);
      (sizeHolder(part) ?? ensureRunProps(part)).setAttribute('sz', String(Math.max(100, size)));
    }
  }
  autofit.removeAttribute('fontScale');
  return true;
}

/** Writes the reduced line spacing of one text box into its paragraphs, and removes the reduction. */
export function writeOutSpacing(body: Element, shape: ShapeInfo, slide: Slide, presentation: Document | null): boolean {
  const autofit = path(body, NS.a, 'bodyPr', 'normAutofit');
  const reduction = Number(autofit?.getAttribute('lnSpcReduction') ?? 0);
  if (!autofit || !reduction) return false;
  for (const paragraph of kids(body, NS.a, 'p')) {
    const inherited = path(paragraph, NS.a, 'pPr', 'lnSpc') ?? inheritedSpacing(shape, slide, presentation, paragraph);
    if (inherited && kid(inherited, NS.a, 'spcPts')) continue; // exact spacing is not reduced
    const pct = Number(inherited ? (kid(inherited, NS.a, 'spcPct')?.getAttribute('val') ?? 100000) : 100000);
    setLineSpacing(ensureParagraphProps(paragraph), Math.max(50, Math.round((pct - reduction) / 1000)));
  }
  autofit.removeAttribute('lnSpcReduction');
  return true;
}

function inheritedSpacing(shape: ShapeInfo, slide: Slide, presentation: Document | null, paragraph: Element): Element | null {
  const lvl = level(paragraph);
  for (const { el } of levelChain(shape, slide, presentation, lvl)) {
    const lnSpc = kid(el, NS.a, 'lnSpc');
    if (lnSpc) return lnSpc;
  }
  return null;
}
