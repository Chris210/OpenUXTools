// SPDX-License-Identifier: GPL-3.0-or-later
// Reads and writes the parts of a .pptx package (a ZIP of XML files).
// Only parts that a fix changes are re-serialised; everything else is copied
// byte for byte, so untouched content cannot be damaged.

import { NS, desc, kid, kids, parseXml, parseXmlBytes, path, textOf, xmlBytes } from './xml.ts';
import type { Document, Element } from './xml.ts';
import { Zip } from './zip.ts';

export interface Relationship {
  id: string;
  type: string;
  target: string; // resolved package path, or the raw URL for external targets
  external: boolean;
}

export interface Slide {
  number: number; // 1-based position in the deck
  path: string;
  doc: Document;
  rels: Relationship[];
  layout: Document | null;
  layoutPath: string | null;
  master: Document | null;
  masterPath: string | null;
  theme: Document | null;
  /** The table styles the file holds. PowerPoint often leaves out the ones a table uses. */
  tableStyles: Document | null;
}

export class OpenError extends Error {
  constructor(
    message: string,
    readonly code: 'not-zip' | 'not-pptx' | 'encrypted' | 'damaged',
  ) {
    super(message);
  }
}

const STRICT_PRESENTATION = 'http://purl.oclc.org/ooxml/presentationml/main';
const MAIN_TYPE = 'application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml';

const STORE_EXTENSIONS = /\.(png|jpe?g|gif|mp4|m4v|mov|mp3|m4a|wav|wmv|emf|wmf|tiff?|webp|svg)$/i;

export class Package {
  private readonly files: Zip;
  private readonly docs = new Map<string, Document>();
  private readonly dirty = new Set<string>();
  /** Relationships read so far, by the path of their own part. */
  private readonly links = new Map<string, Relationship[]>();
  readonly slides: Slide[] = [];
  readonly slideWidth: number;
  readonly slideHeight: number;

  /**
   * How many times larger than PowerPoint's standard slide (7.5 inches high)
   * these slides are. Every slide is shown at the size of the screen, so 24 pt
   * on a slide twice the size looks like 12 pt. Never below 1, so small slides
   * keep the plain point sizes, and 1 for portrait pages, which are mostly printed.
   * shortcut: a landscape poster is judged as if shown on a screen, add a setting if that gets in the way.
   */
  get scale(): number {
    return this.slideWidth < this.slideHeight ? 1 : Math.max(1, this.slideHeight / 6858000);
  }

  constructor(bytes: Uint8Array) {
    if (bytes.length > 8 && bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) {
      throw new OpenError('This file is password-protected or in the old .ppt format.', 'encrypted');
    }
    try {
      this.files = new Zip(bytes);
    } catch {
      throw new OpenError('This file is not a PowerPoint (.pptx) file.', 'not-zip');
    }
    if (!this.files.has('ppt/presentation.xml')) {
      throw new OpenError('This file is not a PowerPoint (.pptx) presentation.', 'not-pptx');
    }
    try {
      const pres = this.xml('ppt/presentation.xml')!;
      if (pres.documentElement?.namespaceURI === STRICT_PRESENTATION) {
        throw new OpenError('This presentation is saved as Strict Open XML, which EverySlide cannot read. In PowerPoint, choose File > Save As and pick PowerPoint Presentation (.pptx), then choose the new file.', 'not-pptx');
      }
      const size = desc(pres, NS.p, 'sldSz')[0];
      this.slideWidth = Number(size?.getAttribute('cx') ?? 12192000);
      this.slideHeight = Number(size?.getAttribute('cy') ?? 6858000);
      this.loadSlides(pres);
    } catch (error) {
      if (error instanceof OpenError) throw error;
      throw new OpenError(`This presentation looks damaged: ${(error as Error).message}`, 'damaged');
    }
  }

  has(partPath: string): boolean {
    return this.files.has(partPath);
  }

  bytes(partPath: string): Uint8Array | undefined {
    return this.files.get(partPath);
  }

  partPaths(): string[] {
    return this.files.names();
  }

  xml(partPath: string): Document | null {
    const cached = this.docs.get(partPath);
    if (cached) return cached;
    const raw = this.files.get(partPath);
    if (!raw) return null;
    const doc = parseXmlBytes(raw);
    this.docs.set(partPath, doc);
    return doc;
  }

  touch(partPath: string): void {
    this.links.delete(partPath);
    this.dirty.add(partPath);
  }

  /** Adds a new XML part, or replaces one, to be written on save. */
  putXml(partPath: string, doc: Document): void {
    if (!this.files.has(partPath)) this.files.set(partPath, new Uint8Array());
    this.docs.set(partPath, doc);
    this.touch(partPath);
  }

  /** Adds a new part that is not XML. */
  putFile(partPath: string, bytes: Uint8Array, contentType: string): void {
    this.files.set(partPath, bytes);
    this.addContentType(partPath, contentType);
  }

  /** Adds a relationship from one part to another and returns its id. */
  addRelationship(partPath: string, type: string, target: string): string {
    const slash = partPath.lastIndexOf('/');
    const relsPath = `${partPath.slice(0, slash)}/_rels/${partPath.slice(slash + 1)}.rels`;
    let doc = this.xml(relsPath);
    if (!doc?.documentElement) {
      doc = parseXml(`<Relationships xmlns="${NS.rel}"/>`);
      this.putXml(relsPath, doc);
    }
    const root = doc.documentElement!;
    const used = new Set(kids(root, NS.rel, 'Relationship').map((r) => r.getAttribute('Id')));
    let n = used.size + 1;
    while (used.has(`rId${n}`)) n++;
    const rel = doc.createElementNS(NS.rel, 'Relationship');
    rel.setAttribute('Id', `rId${n}`);
    rel.setAttribute('Type', type);
    rel.setAttribute('Target', target);
    root.appendChild(rel);
    this.touch(relsPath);
    return `rId${n}`;
  }

  /** Registers the content type of a new part. */
  addContentType(partPath: string, contentType: string): void {
    const doc = this.xml('[Content_Types].xml');
    const root = doc?.documentElement;
    if (!doc || !root) return;
    const ns = root.namespaceURI ?? 'http://schemas.openxmlformats.org/package/2006/content-types';
    const el = doc.createElementNS(ns, 'Override');
    el.setAttribute('PartName', `/${partPath}`);
    el.setAttribute('ContentType', contentType);
    root.appendChild(el);
    this.touch('[Content_Types].xml');
  }

  rels(partPath: string): Relationship[] {
    const slash = partPath.lastIndexOf('/');
    const dir = partPath.slice(0, slash);
    const relsPath = `${dir}/_rels/${partPath.slice(slash + 1)}.rels`;
    const known = this.links.get(relsPath);
    if (known) return known;
    const doc = this.xml(relsPath);
    if (!doc?.documentElement) return [];
    const links = kids(doc.documentElement, NS.rel, 'Relationship').map((rel) => {
      const external = rel.getAttribute('TargetMode') === 'External';
      const target = rel.getAttribute('Target') ?? '';
      return {
        id: rel.getAttribute('Id') ?? '',
        type: rel.getAttribute('Type') ?? '',
        target: external ? target : resolvePath(dir, target),
        external,
      };
    });
    this.links.set(relsPath, links);
    return links;
  }

  private loadSlides(pres: Document): void {
    const presRels = this.rels('ppt/presentation.xml');
    const stylesPath = presRels.find((r) => r.type.endsWith('/tableStyles'))?.target;
    const tableStyles = stylesPath ? this.xml(stylesPath) : null;
    const list = path(pres.documentElement, NS.p, 'sldIdLst');
    const ids = list ? kids(list, NS.p, 'sldId') : [];
    ids.forEach((sldId) => {
      const rid = sldId.getAttributeNS(NS.r, 'id');
      const rel = presRels.find((r) => r.id === rid);
      // A listed slide whose part is missing is skipped, as PowerPoint does,
      // so slide numbers count only the slides that are really there.
      if (!rel || !this.files.has(rel.target)) return;
      const rels = this.rels(rel.target);
      const layoutPath = rels.find((r) => r.type.endsWith('/slideLayout'))?.target ?? null;
      const masterPath = layoutPath ? (this.rels(layoutPath).find((r) => r.type.endsWith('/slideMaster'))?.target ?? null) : null;
      const themePath = masterPath ? (this.rels(masterPath).find((r) => r.type.endsWith('/theme'))?.target ?? null) : null;
      this.slides.push({
        number: this.slides.length + 1,
        path: rel.target,
        doc: this.xml(rel.target)!,
        rels,
        layout: layoutPath ? this.xml(layoutPath) : null,
        layoutPath,
        master: masterPath ? this.xml(masterPath) : null,
        masterPath,
        theme: themePath ? this.xml(themePath) : null,
        tableStyles,
      });
    });
  }

  /** Every distinct layout, master and theme used by the deck. */
  templateParts(): { path: string; doc: Document; kind: 'layout' | 'master' | 'theme' }[] {
    const seen = new Map<string, { path: string; doc: Document; kind: 'layout' | 'master' | 'theme' }>();
    for (const slide of this.slides) {
      if (slide.layoutPath && slide.layout) seen.set(slide.layoutPath, { path: slide.layoutPath, doc: slide.layout, kind: 'layout' });
      if (slide.masterPath && slide.master) seen.set(slide.masterPath, { path: slide.masterPath, doc: slide.master, kind: 'master' });
    }
    for (const part of [...seen.values()]) {
      if (part.kind !== 'master') continue;
      const theme = this.rels(part.path).find((r) => r.type.endsWith('/theme'));
      const doc = theme ? this.xml(theme.target) : null;
      if (theme && doc) seen.set(theme.target, { path: theme.target, doc, kind: 'theme' });
    }
    return [...seen.values()];
  }

  /**
   * A PowerPoint show (.ppsx) or template (.potx) is the same package as a
   * presentation, apart from the content type of its main part. The copy is
   * saved as an ordinary presentation (.pptx), so that type is changed to
   * match; otherwise PowerPoint refuses to open the .pptx.
   */
  saveAsPresentation(): void {
    const doc = this.xml('[Content_Types].xml');
    const root = doc?.documentElement;
    if (!root) return;
    for (const el of kids(root)) {
      if (el.localName !== 'Override' || el.getAttribute('PartName') !== '/ppt/presentation.xml') continue;
      const type = el.getAttribute('ContentType') ?? '';
      if (/presentationml\.(slideshow|template)\.main\+xml$/.test(type)) {
        el.setAttribute('ContentType', MAIN_TYPE);
        this.touch('[Content_Types].xml');
      }
    }
  }

  save(): Uint8Array {
    for (const name of this.dirty) {
      const doc = this.docs.get(name);
      if (doc) this.files.set(name, xmlBytes(doc));
    }
    return this.files.write((name) => STORE_EXTENSIONS.test(name));
  }
}

/** Relationship targets are URIs: a space in a file name is written %20. */
function decodeTarget(target: string): string {
  try {
    return decodeURIComponent(target);
  } catch {
    return target;
  }
}

export function resolvePath(baseDir: string, rawTarget: string): string {
  const target = decodeTarget(rawTarget);
  if (target.startsWith('/')) return target.slice(1);
  const parts = baseDir ? baseDir.split('/') : [];
  for (const piece of target.split('/')) {
    if (piece === '..') parts.pop();
    else if (piece !== '.' && piece !== '') parts.push(piece);
  }
  return parts.join('/');
}

// ---------------------------------------------------------------------------
// Shapes and text

export const ADDED_SLIDE_NUMBER = 'Slide number (EverySlide)';
/** Name the app used before it was called EverySlide; still recognised so decks made then are not numbered twice. */
const OLD_SLIDE_NUMBER = 'Slide number (Accessible Slides)';
/** True for a slide number this app added, under its current or old name. */
export const isAddedSlideNumber = (name: string | null | undefined): boolean => name === ADDED_SLIDE_NUMBER || name === OLD_SLIDE_NUMBER;

/** What is added to the title of a slide that carries on from the one before. */
export const continuedLabel = (page: number, total: number): string => (total > 2 ? ` (continued, ${page} of ${total})` : ' (continued)');
/** True for a run holding only that label, which is English whatever the deck. */
export const isContinuedLabel = (run: Element): boolean => /^ \(continued(, \d+ of \d+)?\)$/.test(kid(run, NS.a, 't')?.textContent ?? '');

export type ShapeRole = 'title' | 'subtitle' | 'body' | 'footer' | 'other';

export interface ShapeInfo {
  el: Element; // p:sp, p:pic, p:graphicFrame, p:cxnSp or p:grpSp
  kind: 'sp' | 'pic' | 'graphicFrame' | 'cxnSp' | 'grpSp';
  id: number;
  name: string;
  cNvPr: Element | null;
  placeholder: { type: string; idx: string } | null;
  role: ShapeRole;
}

const SHAPE_KINDS = ['sp', 'pic', 'graphicFrame', 'cxnSp', 'grpSp'] as const;

export function spTree(doc: Document): Element | null {
  return path(doc.documentElement, NS.p, 'cSld', 'spTree');
}

function nvProps(el: Element): Element | null {
  return kids(el).find((k) => k.localName?.startsWith('nv') && k.localName.endsWith('Pr')) ?? null;
}

export function shapeInfo(el: Element): ShapeInfo {
  const kind = el.localName as ShapeInfo['kind'];
  const nv = nvProps(el);
  const cNvPr = nv ? kid(nv, NS.p, 'cNvPr') : null;
  const ph = nv ? path(nv, NS.p, 'nvPr', 'ph') : null;
  const placeholder = ph ? { type: ph.getAttribute('type') || 'obj', idx: ph.getAttribute('idx') || '0' } : null;
  let role: ShapeRole = 'other';
  if (placeholder) {
    if (placeholder.type === 'title' || placeholder.type === 'ctrTitle') role = 'title';
    else if (placeholder.type === 'subTitle') role = 'subtitle';
    else if (['ftr', 'sldNum', 'dt', 'hdr'].includes(placeholder.type)) role = 'footer';
    else role = 'body';
  } else if (kind === 'sp' && kid(el, NS.p, 'txBody')) {
    // The slide number this tool adds behaves like a footer.
    role = isAddedSlideNumber(cNvPr?.getAttribute('name')) ? 'footer' : 'body';
  }
  return {
    el,
    kind,
    id: Number(cNvPr?.getAttribute('id') ?? 0),
    name: cNvPr?.getAttribute('name') ?? '',
    cNvPr,
    placeholder,
    role,
  };
}

/** Shapes in reading order (document order), descending into groups. */
export function shapes(doc: Document, options: { intoGroups?: boolean } = {}): ShapeInfo[] {
  const tree = spTree(doc);
  if (!tree) return [];
  const out: ShapeInfo[] = [];
  const walk = (parent: Element) => {
    for (const child of kids(parent, NS.p)) {
      if (!SHAPE_KINDS.includes(child.localName as (typeof SHAPE_KINDS)[number])) {
        // mc:AlternateContent wraps some shapes; look inside its Choice.
        continue;
      }
      out.push(shapeInfo(child));
      if (child.localName === 'grpSp' && options.intoGroups !== false) walk(child);
    }
    for (const alt of kids(parent, NS.mc, 'AlternateContent')) {
      const choice = kid(alt, NS.mc, 'Choice') ?? kid(alt, NS.mc, 'Fallback');
      if (choice) walk(choice);
    }
  };
  walk(tree);
  return out;
}

/**
 * The placeholders of a layout or master, kept once read: every run of text
 * asks for them, and no check adds, removes or renames one on a template.
 */
const templatePlaceholders = new WeakMap<Document, ShapeInfo[]>();

function placeholdersOf(template: Document): ShapeInfo[] {
  let all = templatePlaceholders.get(template);
  if (!all) templatePlaceholders.set(template, (all = shapes(template).filter((s) => s.placeholder)));
  return all;
}

/** The layout's or master's own version of a slide's placeholder. */
export function findPlaceholder(doc: Document | null, ph: { type: string; idx: string }): ShapeInfo | null {
  if (!doc) return null;
  const all = placeholdersOf(doc);
  return (
    all.find((s) => s.placeholder!.idx === ph.idx && ph.idx !== '0') ??
    all.find((s) => s.placeholder!.type === ph.type) ??
    (ph.type === 'ctrTitle' ? all.find((s) => s.placeholder!.type === 'title') : undefined) ??
    (ph.type === 'title' ? all.find((s) => s.placeholder!.type === 'ctrTitle') : undefined) ??
    null
  );
}

/**
 * The master placeholder that a slide or layout placeholder takes its look
 * from. A master has one of each kind (title, body, date, footer, number) and
 * its idx values mean nothing outside it: idx 2 is its date, but the second
 * column on a Two Content slide. So the kind decides, never the idx.
 */
export function findMasterPlaceholder(master: Document | null, ph: { type: string; idx: string }): ShapeInfo | null {
  if (!master) return null;
  const type = ph.type === 'ctrTitle' ? 'title' : ['title', 'dt', 'ftr', 'sldNum', 'hdr'].includes(ph.type) ? ph.type : 'body';
  return placeholdersOf(master).find((s) => s.placeholder!.type === type) ?? null;
}

export function paragraphs(txBody: Element): Element[] {
  return kids(txBody, NS.a, 'p');
}

export function paragraphText(p: Element): string {
  let text = '';
  for (const child of kids(p, NS.a)) {
    if (child.localName === 'r' || child.localName === 'fld') text += textOf(kid(child, NS.a, 't'));
    else if (child.localName === 'br') text += '\n';
  }
  return text;
}

export function shapeText(el: Element): string {
  const body = kid(el, NS.p, 'txBody');
  if (!body) return '';
  return paragraphs(body)
    .map(paragraphText)
    .filter((t) => t.trim())
    .join('\n');
}

export function wordCount(text: string): number {
  return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

/** Every text body on a slide, including table cells, with the owning shape. */
export function textBodies(doc: Document): { body: Element; shape: ShapeInfo }[] {
  const out: { body: Element; shape: ShapeInfo }[] = [];
  for (const shape of shapes(doc)) {
    if (shape.kind === 'sp') {
      const body = kid(shape.el, NS.p, 'txBody');
      if (body) out.push({ body, shape });
    } else if (shape.kind === 'graphicFrame') {
      for (const cell of desc(shape.el, NS.a, 'tc')) {
        const body = kid(cell, NS.a, 'txBody');
        if (body) out.push({ body, shape: { ...shape, role: 'body' } });
      }
    }
  }
  return out;
}

export function runs(p: Element): Element[] {
  return kids(p, NS.a).filter((k) => k.localName === 'r' || k.localName === 'fld');
}

export function maxShapeId(doc: Document): number {
  let max = 0;
  for (const el of desc(doc, NS.p, 'cNvPr')) max = Math.max(max, Number(el.getAttribute('id') ?? 0));
  return max;
}

/** An id for a new slide: one more than the highest in the deck's slide list, or the lowest free one when that would pass PowerPoint's limit. */
export function nextSlideId(list: Element): number {
  const used = new Set(kids(list, NS.p, 'sldId').map((el) => Number(el.getAttribute('id') ?? 0)));
  let id = Math.max(255, ...used) + 1;
  if (id >= 2147483648) for (id = 256; used.has(id); ) id++;
  return id;
}
