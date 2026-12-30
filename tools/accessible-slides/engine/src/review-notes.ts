// SPDX-License-Identifier: GPL-3.0-or-later
// Notes left for the person when a change could not be made safely: a comment
// on the slide itself, and a "Slides to review" slide at the start of the deck
// that lists every slide with such a comment.

import { NS, desc, insertOrdered, kid, kids, make, parseXml, path, remove } from './xml.ts';
import type { Document, Element } from './xml.ts';
import type { Package, Slide } from './pptx.ts';
import { lineHeight, wantedSpacing } from './geometry.ts';
import { DARK_TEXT, SOFT_BACKGROUND } from './style.ts';
import type { RGB } from './style.ts';
import { ENGINE_TEXT_LANGUAGE } from './catalogue.ts';
import { ADDED_SLIDE_NUMBER, nextSlideId } from './pptx.ts';

const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const CT = 'application/vnd.openxmlformats-officedocument.presentationml';
const AUTHOR = 'EverySlide';
/** The author name used before the app was called EverySlide. */
const OLD_AUTHOR = 'Accessible Slides';

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const hex = (rgb: RGB) => rgb.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
export const relative = (fromDir: string, target: string) => {
  const from = fromDir.split('/');
  const to = target.split('/');
  while (from.length && to.length && from[0] === to[0]) { from.shift(); to.shift(); }
  return [...from.map(() => '..'), ...to].join('/');
};

export function nextFreePath(pkg: Package, pattern: (n: number) => string): string {
  let n = 1;
  while (pkg.has(pattern(n))) n++;
  return pattern(n);
}

/** The comment author id for EverySlide, adding the author if needed. */
function authorId(pkg: Package): string {
  const presRels = pkg.rels('ppt/presentation.xml');
  let authorsPath = presRels.find((r) => r.type.endsWith('/commentAuthors'))?.target;
  let doc = authorsPath ? pkg.xml(authorsPath) : null;
  if (!authorsPath || !doc) {
    authorsPath = 'ppt/commentAuthors.xml';
    doc = parseXml(`<p:cmAuthorLst xmlns:a="${NS.a}" xmlns:r="${NS.r}" xmlns:p="${NS.p}"/>`);
    pkg.putXml(authorsPath, doc);
    pkg.addRelationship('ppt/presentation.xml', `${REL}/commentAuthors`, 'commentAuthors.xml');
    pkg.addContentType(authorsPath, `${CT}.commentAuthors+xml`);
  }
  const root = doc.documentElement!;
  const authors = kids(root, NS.p, 'cmAuthor');
  const ours = authors.find((a) => a.getAttribute('name') === AUTHOR)
    ?? authors.find((a) => a.getAttribute('name') === OLD_AUTHOR);
  if (ours) {
    ours.setAttribute('name', AUTHOR);
    ours.setAttribute('initials', 'ES');
    return ours.getAttribute('id') ?? '0';
  }
  const id = String(authors.reduce((max, a) => Math.max(max, Number(a.getAttribute('id') ?? 0) + 1), 0));
  const el = doc.createElementNS(NS.p, 'p:cmAuthor');
  el.setAttribute('id', id);
  el.setAttribute('name', AUTHOR);
  el.setAttribute('initials', 'ES');
  el.setAttribute('lastIdx', '0');
  el.setAttribute('clrIdx', String(authors.length));
  root.appendChild(el);
  pkg.touch(authorsPath);
  return id;
}

// --- Comments in the format PowerPoint has used since 2021 ------------------
// A deck uses one format or the other. The newer one has its own authors and
// comments parts, and the slide names its comments part in an extension.

const MODERN = 'http://schemas.microsoft.com/office/2018/10/relationships';
const MODERN_COMMENTS = `${MODERN}/comments`;
const MODERN_AUTHORS = `${MODERN}/authors`;
const MODERN_CT = 'application/vnd.ms-powerpoint';
const P188 = 'http://schemas.microsoft.com/office/powerpoint/2018/8/main';
const PC = 'http://schemas.microsoft.com/office/powerpoint/2013/main/command';
const COMMENT_LINK_URI = '{6950BFC3-D8DA-4A85-94F7-54DA5524770B}';
const MODERN_AUTHOR_ID = '{E5E27511-DE00-4C0A-9A51-0E7E5C0A11E5}';

/** An id worked out from a seed, such as a comment's slide and words, so the same deck always gives the same file. */
export function commentId(seed: string): string {
  let out = '';
  for (let block = 0; block < 4; block++) {
    let hash = 0x811c9dc5 ^ (block * 0x9e3779b1);
    for (let i = 0; i < seed.length; i++) hash = Math.imul(hash ^ seed.charCodeAt(i), 0x01000193);
    out += (hash >>> 0).toString(16).padStart(8, '0');
  }
  const h = out.toUpperCase();
  return `{${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}}`;
}

function modernAuthorId(pkg: Package): string {
  let authorsPath = pkg.rels('ppt/presentation.xml').find((r) => r.type === MODERN_AUTHORS)?.target;
  let doc = authorsPath ? pkg.xml(authorsPath) : null;
  if (!authorsPath || !doc) {
    authorsPath = nextFreePath(pkg, (n) => `ppt/authors${n === 1 ? '' : n}.xml`);
    doc = parseXml(`<p188:authorLst xmlns:p188="${P188}"/>`);
    pkg.putXml(authorsPath, doc);
    pkg.addRelationship('ppt/presentation.xml', MODERN_AUTHORS, relative('ppt', authorsPath));
    pkg.addContentType(authorsPath, `${MODERN_CT}.authors+xml`);
  }
  const root = doc.documentElement!;
  const ours = kids(root, P188, 'author').find((a) => a.getAttribute('name') === AUTHOR || a.getAttribute('name') === OLD_AUTHOR);
  if (ours) return ours.getAttribute('id') ?? MODERN_AUTHOR_ID;
  root.appendChild(make(doc, P188, 'p188:author', { id: MODERN_AUTHOR_ID, name: AUTHOR, initials: 'ES', userId: AUTHOR, providerId: 'None' }));
  pkg.touch(authorsPath);
  return MODERN_AUTHOR_ID;
}

function addModernComment(pkg: Package, slide: Slide, text: string, date: string, existing?: string): void {
  const author = modernAuthorId(pkg);
  let commentsPath = existing;
  let doc = commentsPath ? pkg.xml(commentsPath) : null;
  const words = (cm: Element) => desc(cm, NS.a, 't').map((t) => t.textContent ?? '').join('');
  if (doc && kids(doc.documentElement!, P188, 'cm').some((cm) => cm.getAttribute('authorId') === author && words(cm) === text)) return;
  if (!commentsPath || !doc) {
    commentsPath = nextFreePath(pkg, (n) => `ppt/comments/modernComment_${n}.xml`);
    doc = parseXml(`<p188:cmLst xmlns:a="${NS.a}" xmlns:r="${NS.r}" xmlns:p188="${P188}"/>`);
    pkg.putXml(commentsPath, doc);
    const id = pkg.addRelationship(slide.path, MODERN_COMMENTS, relative('ppt/slides', commentsPath));
    pkg.addContentType(commentsPath, `${MODERN_CT}.comments+xml`);
    removeCommentLink(slide.doc);
    const root = slide.doc.documentElement!;
    const extLst = kid(root, NS.p, 'extLst') ?? insertOrdered(root, make(slide.doc, NS.p, 'p:extLst'), ['cSld', 'clrMapOvr', 'transition', 'timing', 'extLst']);
    const ext = make(slide.doc, NS.p, 'p:ext', { uri: COMMENT_LINK_URI });
    const link = make(slide.doc, P188, 'p188:commentRel');
    link.setAttributeNS(NS.r, 'r:id', id);
    ext.appendChild(link);
    extLst.appendChild(ext);
    pkg.touch(slide.path);
  }
  // The slide is named by its place in the deck's slide list and its creation id.
  const list = path(pkg.xml('ppt/presentation.xml')?.documentElement, NS.p, 'sldIdLst');
  const rel = pkg.rels('ppt/presentation.xml').find((r) => r.target === slide.path)?.id;
  const sldId = (list ? kids(list, NS.p, 'sldId') : []).find((el) => el.getAttributeNS(NS.r, 'id') === rel)?.getAttribute('id') ?? '0';
  const cSld = path(slide.doc.documentElement, NS.p, 'cSld');
  const cId = (cSld ? desc(cSld, NS.p14, 'creationId') : [])[0]?.getAttribute('val') ?? '0';
  const count = kids(doc.documentElement!, P188, 'cm').length;
  const cm = parseXml(`<p188:cm xmlns:p188="${P188}" xmlns:a="${NS.a}" id="${commentId(`${slide.path} ${count} ${text}`)}" authorId="${author}" created="${escape(date)}">`
    + `<pc:sldMkLst xmlns:pc="${PC}"><pc:docMk/><pc:sldMk cId="${escape(cId)}" sldId="${escape(sldId)}"/></pc:sldMkLst>`
    + `<p188:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="${ENGINE_TEXT_LANGUAGE}"/><a:t>${escape(text)}</a:t></a:r></a:p></p188:txBody></p188:cm>`).documentElement!;
  doc.documentElement!.appendChild(doc.importNode(cm, true));
  pkg.touch(commentsPath);
}

/** Takes out a slide's link to its comments part, for a copy that has none. */
export function removeCommentLink(doc: Document): void {
  const extLst = kid(doc.documentElement!, NS.p, 'extLst');
  if (!extLst) return;
  for (const ext of kids(extLst, NS.p, 'ext')) if (ext.getAttribute('uri') === COMMENT_LINK_URI) remove(ext);
  if (!kids(extLst).length) remove(extLst);
}

/** Adds a comment to a slide, visible in PowerPoint's and Keynote's comment panes. */
export function addSlideComment(pkg: Package, slide: Slide, text: string, date: string): void {
  const existing = pkg.rels(slide.path).find((r) => r.type.endsWith('/comments'));
  if (existing ? existing.type === MODERN_COMMENTS : pkg.rels('ppt/presentation.xml').some((r) => r.type === MODERN_AUTHORS)) {
    addModernComment(pkg, slide, text, date, existing?.target);
    return;
  }
  // The same note from this tool is never added twice, so running the
  // engine again on its own output leaves the comments as they were.
  const existingPath = pkg.rels(slide.path).find((r) => r.type.endsWith('/comments'))?.target;
  const existingDoc = existingPath ? pkg.xml(existingPath) : null;
  if (existingDoc?.documentElement) {
    const authorsAt = pkg.rels('ppt/presentation.xml').find((r) => r.type.endsWith('/commentAuthors'))?.target;
    const ours = authorsAt ? kids(pkg.xml(authorsAt)?.documentElement ?? existingDoc.documentElement, NS.p, 'cmAuthor').find((a) => a.getAttribute('name') === AUTHOR)?.getAttribute('id') : undefined;
    if (ours !== undefined && kids(existingDoc.documentElement, NS.p, 'cm').some((cm) => cm.getAttribute('authorId') === ours && kid(cm, NS.p, 'text')?.textContent === text)) return;
  }
  const author = authorId(pkg);
  const authorsPath = pkg.rels('ppt/presentation.xml').find((r) => r.type.endsWith('/commentAuthors'))!.target;
  const authorsDoc = pkg.xml(authorsPath)!;
  const authorEl = kids(authorsDoc.documentElement!, NS.p, 'cmAuthor').find((a) => a.getAttribute('id') === author)!;
  const idx = Number(authorEl.getAttribute('lastIdx') ?? 0) + 1;
  authorEl.setAttribute('lastIdx', String(idx));
  pkg.touch(authorsPath);

  let commentsPath = pkg.rels(slide.path).find((r) => r.type.endsWith('/comments'))?.target;
  let doc = commentsPath ? pkg.xml(commentsPath) : null;
  if (!commentsPath || !doc) {
    commentsPath = nextFreePath(pkg, (n) => `ppt/comments/comment${n}.xml`);
    doc = parseXml(`<p:cmLst xmlns:a="${NS.a}" xmlns:r="${NS.r}" xmlns:p="${NS.p}"/>`);
    pkg.putXml(commentsPath, doc);
    pkg.addRelationship(slide.path, `${REL}/comments`, relative('ppt/slides', commentsPath));
    pkg.addContentType(commentsPath, `${CT}.comments+xml`);
  }
  const cm = doc.createElementNS(NS.p, 'p:cm');
  cm.setAttribute('authorId', author);
  cm.setAttribute('dt', date);
  cm.setAttribute('idx', String(idx));
  const pos = doc.createElementNS(NS.p, 'p:pos');
  pos.setAttribute('x', '10');
  pos.setAttribute('y', '10');
  const body = doc.createElementNS(NS.p, 'p:text');
  body.appendChild(doc.createTextNode(text));
  cm.appendChild(pos);
  cm.appendChild(body);
  doc.documentElement!.appendChild(cm);
  pkg.touch(commentsPath);
}

function listNumbers(numbers: number[]): string {
  if (numbers.length === 1) return String(numbers[0]);
  return `${numbers.slice(0, -1).join(', ')} and ${numbers[numbers.length - 1]}`;
}

/** The layout for the review slide: Title and Content if the deck has one. */
export function reviewLayout(pkg: Package): string | null {
  const first = pkg.slides[0];
  if (!first?.masterPath) return first?.layoutPath ?? null;
  for (const rel of pkg.rels(first.masterPath)) {
    if (!rel.type.endsWith('/slideLayout')) continue;
    const doc: Document | null = pkg.xml(rel.target);
    if (doc?.documentElement?.getAttribute('type') === 'obj') return rel.target;
  }
  return first.layoutPath;
}

const REVIEW_SLIDE_NAME = 'Slides to review';

/** A "Slides to review" slide this tool added on an earlier run, if the deck still has one. */
function existingReviewSlide(pkg: Package): Slide | undefined {
  return pkg.slides.find(isReviewSlide);
}

/** True for a "Slides to review" slide this tool added on an earlier run. */
export function isReviewSlide(slide: Slide): boolean {
  const cSld = path(slide.doc.documentElement, NS.p, 'cSld');
  if (cSld?.getAttribute('name') !== REVIEW_SLIDE_NAME) return false;
  const text = slide.doc.documentElement?.textContent ?? '';
  return (text.includes('a comment from EverySlide') || text.includes('a comment from Accessible Slides'));
}

/** Name of the overview slide this tool adds (p:cSld name). */
export const OVERVIEW_SLIDE_NAME = 'In this presentation (EverySlide)';

/** True for an overview slide this tool added on an earlier run. */
export function isOverviewSlide(slide: Slide): boolean {
  return path(slide.doc.documentElement, NS.p, 'cSld')?.getAttribute('name') === OVERVIEW_SLIDE_NAME;
}

/** True for a slide the tool itself wrote (review or overview), which checks leave alone. */
export function isAddedSlide(slide: Slide): boolean {
  return isReviewSlide(slide) || isOverviewSlide(slide);
}

/**
 * Inserts a "Slides to review" slide at the start of the deck and returns 1,
 * or 0 when no slide was added. `slides` are numbers in the original deck;
 * the slide shows their new numbers, one higher. If the deck already has a
 * review slide from an earlier run, that slide is updated instead, so running
 * the engine on its own output never adds a second one; the numbers are then
 * already right. The slide has its own plain background and dark text, so it
 * always meets contrast whatever the template looks like.
 */
export function addReviewSlide(pkg: Package, slides: number[], settings: { font: string; minimumPointSize: number }, addedBefore = 0): 0 | 1 {
  const layoutPath = reviewLayout(pkg);
  const presDoc = pkg.xml('ppt/presentation.xml');
  const list = path(presDoc?.documentElement, NS.p, 'sldIdLst');
  if (!layoutPath || !presDoc || !list) return 0;
  const reuse = existingReviewSlide(pkg);

  const width = pkg.slideWidth;
  const height = pkg.slideHeight;
  const points = (pt: number) => Math.round(pt * 100 * pkg.scale);
  const size = points(Math.max(24, settings.minimumPointSize));
  const run = (text: string, sz: number, bold = false) =>
    `<a:r><a:rPr lang="${ENGINE_TEXT_LANGUAGE}" sz="${sz}"${bold ? ' b="1"' : ''} dirty="0"><a:solidFill><a:srgbClr val="${hex(DARK_TEXT)}"/></a:solidFill><a:latin typeface="${escape(settings.font)}"/></a:rPr><a:t>${escape(text)}</a:t></a:r>`;
  const para = (text: string, sz: number, bold = false) =>
    `<a:p><a:pPr marL="0" indent="0" algn="l"><a:lnSpc><a:spcPct val="${wantedSpacing(lineHeight(settings.font)) * 1000}"/></a:lnSpc><a:spcBef><a:spcPts val="${points(6)}"/></a:spcBef><a:buNone/></a:pPr>${run(text, sz, bold)}</a:p>`;
  const box = (x: number, y: number, cx: number, cy: number) =>
    `<a:xfrm><a:off x="${Math.round(x)}" y="${Math.round(y)}"/><a:ext cx="${Math.round(cx)}" cy="${Math.round(cy)}"/></a:xfrm>`;
  // `addedBefore` counts slides added at the start on this run (the overview).
  const newNumbers = slides.map((n) => n + (reuse ? 0 : 1) + addedBefore);
  const label = newNumbers.length === 1 ? 'Slide' : 'Slides';
  const xml = `<p:sld xmlns:a="${NS.a}" xmlns:r="${NS.r}" xmlns:p="${NS.p}" showMasterSp="0"><p:cSld name="${REVIEW_SLIDE_NAME}"><p:bg><p:bgPr><a:solidFill><a:srgbClr val="${hex(SOFT_BACKGROUND)}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>`
    + `<p:sp><p:nvSpPr><p:cNvPr id="2" name="Title 1"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr>${box(width * 0.06, height * 0.05, width * 0.88, height * 0.16)}</p:spPr><p:txBody><a:bodyPr anchor="b"><a:normAutofit/></a:bodyPr><a:lstStyle/>${para('Slides to review', points(40), true)}</p:txBody></p:sp>`
    + `<p:sp><p:nvSpPr><p:cNvPr id="3" name="Content 2"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph idx="1"/></p:nvPr></p:nvSpPr><p:spPr>${box(width * 0.06, height * 0.24, width * 0.88, height * 0.72)}</p:spPr><p:txBody><a:bodyPr anchor="t"/><a:lstStyle/>`
    + para(`${label} ${listNumbers(newNumbers)} ${newNumbers.length === 1 ? 'has' : 'have'} a comment from EverySlide.`, size, true)
    + para('Larger text or 1.5 line spacing would not fit, so that text was left as it was.', size)
    + para('Read each comment and decide whether to split the content over more slides.', size)
    + para('Delete this slide when you have finished.', size)
    + `</p:txBody></p:sp></p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;

  if (reuse) {
    pkg.putXml(reuse.path, parseXml(xml));
    return 0;
  }
  return insertSlideAtStart(pkg, xml, layoutPath) ? 1 : 0;
}

/** Adds a new slide (its XML as a string) as the first slide of the deck. */
export function insertSlideAtStart(pkg: Package, xml: string, layoutPath: string): boolean {
  const presDoc = pkg.xml('ppt/presentation.xml');
  const list = path(presDoc?.documentElement, NS.p, 'sldIdLst');
  if (!presDoc || !list) return false;
  const slidePath = nextFreePath(pkg, (n) => `ppt/slides/slide${n}.xml`);
  pkg.putXml(slidePath, parseXml(xml));
  pkg.addRelationship(slidePath, `${REL}/slideLayout`, relative('ppt/slides', layoutPath));
  pkg.addContentType(slidePath, `${CT}.slide+xml`);
  const rid = pkg.addRelationship('ppt/presentation.xml', `${REL}/slide`, relative('ppt', slidePath));

  const id = nextSlideId(list);
  const sldId = presDoc.createElementNS(NS.p, 'p:sldId');
  sldId.setAttribute('id', String(id));
  sldId.setAttributeNS(NS.r, 'r:id', rid);
  list.insertBefore(sldId, list.firstChild);
  // Sections (PowerPoint 2010+) must list every slide.
  const section = desc(presDoc, NS.p14, 'section')[0];
  const sectionIds = section ? kid(section, NS.p14, 'sldIdLst') : null;
  if (sectionIds) {
    const entry = presDoc.createElementNS(NS.p14, 'p14:sldId');
    entry.setAttribute('id', String(id));
    sectionIds.insertBefore(entry, sectionIds.firstChild);
  }
  pkg.touch('ppt/presentation.xml');
  return true;
}


/**
 * Inserts an "In this presentation" slide at the start listing `entries`
 * (section names or titles, in the deck's own words and language). Returns 1
 * when added. `numbered` adds "Slide 1 of N" in the same style as the other
 * slide numbers. Like the review slide, it has its own plain background and
 * dark text, so it meets contrast whatever the template.
 */
export function addOverviewSlide(pkg: Package, entries: string[], settings: { font: string; minimumPointSize: number }, lang: string, numbered: { total: number } | null): 0 | 1 {
  const layoutPath = reviewLayout(pkg);
  if (!layoutPath) return 0;
  const width = pkg.slideWidth;
  const height = pkg.slideHeight;
  const points = (pt: number) => Math.round(pt * 100 * pkg.scale);
  const size = points(Math.max(24, settings.minimumPointSize));
  const inch = 914400 * pkg.scale;
  const rPr = (sz: number, language: string, bold = false) =>
    `<a:rPr lang="${escape(language)}" sz="${sz}"${bold ? ' b="1"' : ''} dirty="0"><a:solidFill><a:srgbClr val="${hex(DARK_TEXT)}"/></a:solidFill><a:latin typeface="${escape(settings.font)}"/></a:rPr>`;
  const box = (x: number, y: number, cx: number, cy: number) =>
    `<a:xfrm><a:off x="${Math.round(x)}" y="${Math.round(y)}"/><a:ext cx="${Math.round(cx)}" cy="${Math.round(cy)}"/></a:xfrm>`;
  const item = (text: string) =>
    `<a:p><a:pPr marL="${points(36) * 127}" indent="-${points(36) * 127}" algn="l"><a:lnSpc><a:spcPct val="${wantedSpacing(lineHeight(settings.font)) * 1000}"/></a:lnSpc><a:spcBef><a:spcPts val="${points(6)}"/></a:spcBef><a:buFont typeface="Arial"/><a:buChar char="•"/></a:pPr><a:r>${rPr(size, lang)}<a:t>${escape([...text].length > 70 ? `${[...text].slice(0, 70).join('').trimEnd()}…` : text)}</a:t></a:r></a:p>`;
  const number = numbered
    ? `<p:sp><p:nvSpPr><p:cNvPr id="4" name="${ADDED_SLIDE_NUMBER}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>${box(width - 2.8 * inch, height - 0.6 * inch, 2.6 * inch, 0.5 * inch)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr wrap="none" anchor="b"/><a:lstStyle/><a:p><a:pPr algn="r"/><a:r>${rPr(points(18), ENGINE_TEXT_LANGUAGE)}<a:t>Slide 1 of ${numbered.total}</a:t></a:r></a:p></p:txBody></p:sp>`
    : '';
  const xml = `<p:sld xmlns:a="${NS.a}" xmlns:r="${NS.r}" xmlns:p="${NS.p}" showMasterSp="0"><p:cSld name="${escape(OVERVIEW_SLIDE_NAME)}"><p:bg><p:bgPr><a:solidFill><a:srgbClr val="${hex(SOFT_BACKGROUND)}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>`
    + `<p:sp><p:nvSpPr><p:cNvPr id="2" name="Title 1"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr>${box(width * 0.06, height * 0.05, width * 0.88, height * 0.16)}</p:spPr><p:txBody><a:bodyPr anchor="b"><a:normAutofit/></a:bodyPr><a:lstStyle/><a:p><a:pPr marL="0" indent="0" algn="l"><a:buNone/></a:pPr><a:r>${rPr(points(40), ENGINE_TEXT_LANGUAGE, true)}<a:t>In this presentation</a:t></a:r></a:p></p:txBody></p:sp>`
    + `<p:sp><p:nvSpPr><p:cNvPr id="3" name="Content 2"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph idx="1"/></p:nvPr></p:nvSpPr><p:spPr>${box(width * 0.06, height * 0.24, width * 0.88, height * 0.66)}</p:spPr><p:txBody><a:bodyPr anchor="t"><a:normAutofit/></a:bodyPr><a:lstStyle/>`
    + entries.map(item).join('')
    + `</p:txBody></p:sp>${number}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
  return insertSlideAtStart(pkg, xml, layoutPath) ? 1 : 0;
}
