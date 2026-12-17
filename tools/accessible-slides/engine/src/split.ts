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

import { NS, desc, kid, kids, parseXml, path, remove, serializeXml } from './xml.ts';
import type { Document, Element } from './xml.ts';
import { ADDED_SLIDE_NUMBER, paragraphText, shapes, textBodies } from './pptx.ts';
import type { Package, ShapeInfo, Slide } from './pptx.ts';
import { levelChain, runStyle } from './style.ts';
import { ensureRunProps, setLineSpacing } from './edit.ts';
import { setShapeBox } from './geometry.ts';
import type { Box } from './geometry.ts';
import { nextFreePath, relative } from './review-notes.ts';

const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const CT = 'application/vnd.openxmlformats-officedocument.presentationml';

/** Relationship types a copied slide can share with the slide it copies. */
const SHAREABLE = /\/(slideLayout|image|hyperlink|media|audio|video)$/;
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
  const pages: Element[][] = [];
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
    pages.push(trimmed(current.flat()));
    heights.push(currentHeight);
    current = [group];
    currentHeight = heightOf(bodyWith(body, trimmed(group)));
    if (currentHeight > limit) return null;
  }
  if (current.length) { pages.push(trimmed(current.flat())); heights.push(currentHeight); }
  return pages.length > 1 ? { pages, heights } : null;
}

/** True when the slide can be copied: it uses nothing that a copy could not share. */
export function canCopySlide(slide: Slide): boolean {
  return slide.rels.every((r) => r.external || SHAREABLE.test(r.type) || NOT_COPIED.test(r.type));
}

/** Keeps only the first page's paragraphs in the slide's own text box. */
export function applyFirstPage(plan: SplitPlan): void {
  const body = path(plan.shape.el, NS.p, 'txBody');
  if (!body) return;
  const keep = new Set(plan.pages[0]);
  for (const paragraph of kids(body, NS.a, 'p')) if (!keep.has(paragraph)) remove(paragraph);
  if (plan.heights[0]! > plan.box.cy) setShapeBox(plan.shape, { ...plan.box, cy: plan.heights[0]! });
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
      for (const paragraph of plan.pages[page]!) body.appendChild(doc.importNode(paragraph, true));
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
  t.textContent = total > 2 ? ` (continued, ${page} of ${total})` : ' (continued)';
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
  const ids = kids(list, NS.p, 'sldId');
  const id = ids.reduce((max, el) => Math.max(max, Number(el.getAttribute('id') ?? 255)), 255) + 1;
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
    const autofit = path(body, NS.a, 'bodyPr', 'normAutofit');
    if (!autofit) continue;
    const scale = autofit.getAttribute('fontScale');
    const reduction = Number(autofit.getAttribute('lnSpcReduction') ?? 0);
    if (!scale && !reduction) continue;
    for (const paragraph of kids(body, NS.a, 'p')) {
      if (scale) {
        const targets = [...kids(paragraph, NS.a).filter((k) => k.localName === 'r' || k.localName === 'fld'), ...kids(paragraph, NS.a, 'endParaRPr')];
        for (const run of targets) {
          // runStyle applies the scale; with no size anywhere, PowerPoint uses 18 pt.
          const size = runStyle(run, paragraph, shape, view, presentation).sizeHundredths ?? Math.round((1800 * Number(scale)) / 100000);
          const rPr = run.localName === 'endParaRPr' ? run : ensureRunProps(run);
          rPr.setAttribute('sz', String(Math.max(100, size)));
        }
      }
      if (reduction) {
        const own = path(paragraph, NS.a, 'pPr', 'lnSpc');
        const inherited = own ?? inheritedSpacing(shape, view, presentation, paragraph);
        if (inherited && kid(inherited, NS.a, 'spcPts')) continue; // exact spacing is not reduced
        const pct = Number(inherited ? (kid(inherited, NS.a, 'spcPct')?.getAttribute('val') ?? 100000) : 100000);
        const pPr = kid(paragraph, NS.a, 'pPr') ?? insertParagraphProps(paragraph);
        setLineSpacing(pPr, Math.max(50, Math.round((pct - reduction) / 1000)));
      }
    }
    autofit.removeAttribute('fontScale');
    autofit.removeAttribute('lnSpcReduction');
    changed = true;
  }
  return changed;
}

function insertParagraphProps(paragraph: Element): Element {
  const pPr = paragraph.ownerDocument!.createElementNS(NS.a, 'a:pPr');
  paragraph.insertBefore(pPr, paragraph.firstChild);
  return pPr;
}

function inheritedSpacing(shape: ShapeInfo, slide: Slide, presentation: Document | null, paragraph: Element): Element | null {
  const lvl = level(paragraph);
  for (const { el } of levelChain(shape, slide, presentation, lvl)) {
    const lnSpc = kid(el, NS.a, 'lnSpc');
    if (lnSpc) return lnSpc;
  }
  return null;
}
