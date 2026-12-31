// SPDX-License-Identifier: GPL-3.0-or-later
// Speaking prompts: lines at the top of a slide's speaker notes that remind
// the presenter to say aloud what each picture, chart, table or video shows.
// Alt text helps people who read the file. This is for people who listen in
// the room and cannot see the slide.

import { NS, desc, escapeXml, insertOrdered, kid, kids, make, parseXml, serializeXml } from './xml.ts';
import type { Document, Element } from './xml.ts';
import { maxShapeId, paragraphText, shapeText, shapes, spTree } from './pptx.ts';
import type { Package, Slide } from './pptx.ts';
import { isContinued, isPoorAlt, slideImages, squash, undescribedDiagrams } from './checks-slide.ts';
import type { ImageInfo } from './checks-slide.ts';
import { isDecorative } from './edit.ts';
import type { Context } from './context.ts';
import { plural } from './context.ts';
import { isAddedSlide, nextFreePath, relative } from './review-notes.ts';

/** The first line of the prompts. It is how a later run knows them, so it never changes. */
export const PROMPTS_HEADING = 'Speaking prompts (EverySlide)';

const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const CT = 'application/vnd.openxmlformats-officedocument';

// --- The speaker notes ----------------------------------------------------------

const notesPath = (slide: Slide, pkg: Package) => pkg.rels(slide.path).find((r) => r.type.endsWith('/notesSlide'))?.target;

const paragraphsIn = (el: Element) => kids(kid(el, NS.p, 'txBody') ?? el, NS.a, 'p').map((p) => paragraphText(p).trim());

/** The presenter's own words in a slide's notes, without the prompts, and whether prompts are there. */
export function readNotes(pkg: Package, slide: Slide): { own: string; prompted: boolean } {
  const part = notesPath(slide, pkg);
  const doc = part ? pkg.xml(part) : null;
  let prompted = false;
  const own = (doc ? shapes(doc) : []).filter((s) => s.role !== 'footer' && shapeText(s.el)).flatMap(({ el }) => {
    const lines = paragraphsIn(el);
    const from = lines.indexOf(PROMPTS_HEADING);
    if (from < 0) return lines;
    prompted = true;
    // An empty line ends the prompts.
    const to = lines.indexOf('', from);
    return [...lines.slice(0, from), ...(to < 0 ? [] : lines.slice(to))];
  });
  return { own: own.join('\n').trim(), prompted };
}

const NOTES_ROOT = `xmlns:a="${NS.a}" xmlns:r="${NS.r}" xmlns:p="${NS.p}"`;
const TREE_START = '<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>';
const slidePicture = (place = '') => `<p:sp><p:nvSpPr><p:cNvPr id="2" name="Slide Image Placeholder 1"/><p:cNvSpPr><a:spLocks noGrp="1" noRot="1" noChangeAspect="1"/></p:cNvSpPr><p:nvPr><p:ph type="sldImg"${place && ' idx="2"'}/></p:nvPr></p:nvSpPr><p:spPr>${place}</p:spPr></p:sp>`;
const notesBox = (id: number, place = '') => `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Notes Placeholder ${id - 1}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body"${place && ' sz="quarter"'} idx="${place ? 3 : 1}"/></p:nvPr></p:nvSpPr><p:spPr>${place}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p/></p:txBody></p:sp>`;

/** The presentation's notes master, added if there is none, as every notes page needs one. Null when there is no theme to give it. */
function notesMaster(pkg: Package): string | null {
  const pres = 'ppt/presentation.xml';
  const known = pkg.rels(pres).find((r) => r.type.endsWith('/notesMaster'))?.target;
  if (known) return known;
  const theme = pkg.templateParts().find((p) => p.kind === 'theme');
  const root = pkg.xml(pres)?.documentElement;
  if (!theme || !root) return null;

  // A theme belongs to one master, so this one gets its own copy.
  const themePath = nextFreePath(pkg, (n) => `ppt/theme/theme${n}.xml`);
  pkg.putXml(themePath, parseXml(serializeXml(theme.doc)));
  pkg.addContentType(themePath, `${CT}.theme+xml`);
  const links = (part: string) => part.replace(/([^/]+)$/, '_rels/$1.rels');
  const themeLinks = pkg.xml(links(theme.path));
  if (themeLinks) pkg.putXml(links(themePath), parseXml(serializeXml(themeLinks)));

  const size = kid(root, NS.p, 'notesSz');
  const [cx, cy] = [Number(size?.getAttribute('cx')) || 6858000, Number(size?.getAttribute('cy')) || 9144000];
  // The slide on the top half and the notes below, as PowerPoint places them.
  const at = (x: number, y: number, w: number, h: number) => `<a:xfrm><a:off x="${Math.round(x)}" y="${Math.round(y)}"/><a:ext cx="${Math.round(w)}" cy="${Math.round(h)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>`;
  const width = Math.min(cx * 0.8, (cy * 0.34 * pkg.slideWidth) / pkg.slideHeight);
  const height = (width * pkg.slideHeight) / pkg.slideWidth;
  const master = nextFreePath(pkg, (n) => `ppt/notesMasters/notesMaster${n}.xml`);
  pkg.putXml(master, parseXml(`<p:notesMaster ${NOTES_ROOT}><p:cSld><p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg>${TREE_START}`
    + slidePicture(at((cx - width) / 2, cy * 0.125, width, height)) + notesBox(3, at(cx * 0.1, cy * 0.48, cx * 0.8, cy * 0.4))
    + '</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>'
    + '<p:notesStyle><a:lvl1pPr marL="0" algn="l"><a:defRPr sz="1200"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="+mn-lt"/><a:ea typeface="+mn-ea"/><a:cs typeface="+mn-cs"/></a:defRPr></a:lvl1pPr></p:notesStyle></p:notesMaster>'));
  pkg.addContentType(master, `${CT}.presentationml.notesMaster+xml`);
  pkg.addRelationship(master, `${REL}/theme`, relative('ppt/notesMasters', themePath));
  const list = make(root.ownerDocument!, NS.p, 'p:notesMasterIdLst');
  const entry = make(root.ownerDocument!, NS.p, 'p:notesMasterId');
  entry.setAttributeNS(NS.r, 'r:id', pkg.addRelationship(pres, `${REL}/notesMaster`, relative('ppt', master)));
  list.appendChild(entry);
  insertOrdered(root, list, ['sldMasterIdLst', 'notesMasterIdLst', 'handoutMasterIdLst', 'sldIdLst', 'sldSz', 'notesSz']);
  pkg.touch(pres);
  return master;
}

/** The slide's notes page, added if there is none. */
function notesPage(pkg: Package, slide: Slide): { part: string; doc: Document } | null {
  const known = notesPath(slide, pkg);
  const doc = known ? pkg.xml(known) : null;
  if (known) return doc && { part: known, doc };
  const master = notesMaster(pkg);
  if (!master) return null;
  const part = nextFreePath(pkg, (n) => `ppt/notesSlides/notesSlide${n}.xml`);
  const page = parseXml(`<p:notes ${NOTES_ROOT}><p:cSld>${TREE_START}${slidePicture()}${notesBox(3)}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:notes>`);
  pkg.putXml(part, page);
  pkg.addContentType(part, `${CT}.presentationml.notesSlide+xml`);
  pkg.addRelationship(part, `${REL}/notesMaster`, relative('ppt/notesSlides', master));
  pkg.addRelationship(part, `${REL}/slide`, relative('ppt/notesSlides', slide.path));
  pkg.addRelationship(slide.path, `${REL}/notesSlide`, relative(slide.path.slice(0, slide.path.lastIndexOf('/')), part));
  return { part, doc: page };
}

/** Puts the prompts above the presenter's own notes, which are not changed. False when the notes cannot be written. */
function writePrompts(pkg: Package, slide: Slide, lines: string[]): boolean {
  const page = notesPage(pkg, slide);
  const tree = page && spTree(page.doc);
  if (!page || !tree) return false;
  const notes = () => shapes(page.doc).find((s) => s.placeholder?.type === 'body' && kid(s.el, NS.p, 'txBody'));
  if (!notes()) tree.appendChild(page.doc.importNode(parseXml(notesBox(maxShapeId(page.doc) + 1).replace('<p:sp>', `<p:sp ${NOTES_ROOT}>`)).documentElement!, true));
  const body = kid(notes()!.el, NS.p, 'txBody')!;
  const first = kid(body, NS.a, 'p');
  // shortcut: the prompts have no language of their own, as their first words are English and the alt text may not be. Translate them if people who present in other languages ask.
  const paragraph = (text: string, bold = false) => `<a:p>${text && `<a:r>${bold ? '<a:rPr b="1"/>' : ''}<a:t>${escapeXml(text)}</a:t></a:r>`}</a:p>`;
  const own = paragraphsIn(notes()!.el).some(Boolean);
  const added = parseXml(`<a:x xmlns:a="${NS.a}">${paragraph(PROMPTS_HEADING, true)}${lines.map((line) => paragraph(line)).join('')}${own ? paragraph('') : ''}</a:x>`);
  for (const p of kids(added.documentElement!)) body.insertBefore(page.doc.importNode(p, true), first);
  if (!own && first) body.removeChild(first);
  pkg.touch(page.part);
  return true;
}

// --- The prompts ------------------------------------------------------------------

type Kind = ImageInfo['kind'] | 'table';

/** What to say when the alt text has been checked by a person. */
const DESCRIBE: Record<Kind, string> = {
  picture: 'Describe the picture',
  chart: 'Describe the chart',
  diagram: 'Describe the diagram',
  table: 'Describe the table',
  equation: 'Read the equation aloud',
  video: 'Before you play the video, describe it',
};

/** What to say when it has not, for one or for several. An unchecked guess is never given to someone to read out. */
const REMIND: Record<Kind, [string, (n: number) => string]> = {
  picture: ['Say what the picture shows and why it is here.', (n) => `Say what the ${n} pictures show and why they are here.`],
  chart: ['Say what the chart shows and its main point.', (n) => `Say what the ${n} charts show and their main points.`],
  diagram: ['Say what the diagram shows and its main point.', (n) => `Say what the ${n} diagrams show and their main points.`],
  table: ['Say what the table compares and its main point.', (n) => `Say what the ${n} tables compare and their main points.`],
  equation: ['Read the equation aloud.', (n) => `Read the ${n} equations aloud.`],
  video: ['Say what happens on screen before you play the video.', (n) => `Say what happens on screen before you play each of the ${n} videos.`],
};

/** What a listener would miss on a slide, in reading order, with its alt text ('' when nobody has checked it). */
function visuals(ctx: Context, slide: Slide): { el: Element; kind: Kind; alt: string }[] {
  const images = new Map(slideImages(ctx, slide).map(({ info, shape }) => [shape.el, info]));
  const diagrams = undescribedDiagrams(slide);
  const described = new Set<Element>();
  const out: { el: Element; kind: Kind; alt: string }[] = [];
  for (const { el, kind, cNvPr } of shapes(slide.doc)) {
    // A described or decorative group speaks for everything in it.
    if (described.has(el.parentNode as Element)) {
      described.add(el);
      continue;
    }
    const info = images.get(el);
    if (info) {
      const draft = ctx.options.altText?.[info.key];
      if (!info.decorative) out.push({ el, kind: info.kind, alt: info.needsAltText || (draft && !draft.reviewed) ? '' : info.altText });
      continue;
    }
    const isTable = kind === 'graphicFrame' && desc(el, NS.a, 'tbl').length > 0;
    if (!cNvPr || (!isTable && kind !== 'grpSp')) continue;
    const text = (cNvPr.getAttribute('descr') ?? '').trim();
    const decorative = isDecorative(cNvPr);
    const alt = isPoorAlt(text) ? '' : text;
    if (kind === 'grpSp' && (alt || decorative)) described.add(el);
    if (!decorative && (alt || isTable || diagrams.has(el))) out.push({ el, kind: isTable ? 'table' : 'diagram', alt });
  }
  return out;
}

function promptLines(found: { kind: Kind; alt: string }[]): string[] {
  const unchecked = found.filter((v) => !v.alt).map((v) => v.kind);
  const lines = found.map(({ kind, alt }) => {
    const [one, several] = REMIND[kind];
    const n = unchecked.filter((k) => k === kind).length;
    return alt ? `${DESCRIBE[kind]}: ${alt.replace(/\s+/g, ' ')}` : n > 1 ? several(n) : one;
  });
  return [...new Set(lines)];
}

export function checkSpeakingPrompts(ctx: Context): void {
  for (const slide of ctx.slides()) {
    if (isAddedSlide(slide) || isContinued(slide)) continue;
    const { own, prompted } = readNotes(ctx.pkg, slide);
    // Prompts from an earlier copy stay as they are: the presenter may have changed them.
    if (prompted) continue;
    const said = squash(own);
    const found = visuals(ctx, slide).filter(({ alt }) => {
      const words = squash(alt);
      return !(words.split(' ').length >= 3 && said.includes(words));
    });
    if (!found.length) continue;
    const written = (ctx.options.speakingPrompts?.[slide.number] ?? '').split('\n').map((line) => line.trim()).filter(Boolean);
    const lines = written.length ? written : promptLines(found);
    ctx.mark(`speaking-prompts:${slide.number}`, slide, found.map((v) => v.el));
    const write = ctx.report('speaking-prompts', slide.number, {
      count: lines.length,
      severity: 'suggestion',
      suggestion: lines.join('\n'),
      detail: `${plural(found.length, 'visual')} to describe aloud for people who cannot see ${found.length === 1 ? 'it' : 'them'}. The prompts go at the top of the speaker notes.`,
    });
    if (write && !writePrompts(ctx.pkg, slide, lines)) {
      const item = ctx.items.at(-1)!;
      item.changed = 0;
      ctx.flag(item);
    }
  }
}
