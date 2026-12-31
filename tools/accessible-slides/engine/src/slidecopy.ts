// SPDX-License-Identifier: GPL-3.0-or-later
// A quick one-slide copy of a deck, for the preview panes. The
// selected slide resolves inherited fonts for Quick Look. Unused
// parts that only the other slides used (their pictures, notes, charts) are
// left out so the copy stays small and is fast to write.

import { NS, kids, parseXmlBytes, path, remove, xmlBytes } from './xml.ts';
import type { Document } from './xml.ts';
import { Zip } from './zip.ts';
import { levelChain } from './style.ts';
import { ensureRunProps, setLatinFont } from './edit.ts';
import { kid, desc } from './xml.ts';
import { runs, textBodies, type Slide, resolvePath } from './pptx.ts';

const relsPathOf = (part: string) => {
  const slash = part.lastIndexOf('/');
  return `${part.slice(0, slash + 1)}_rels/${part.slice(slash + 1)}.rels`;
};
const dirOf = (part: string) => part.slice(0, Math.max(0, part.lastIndexOf('/')));

interface Link { id: string; type: string; target: string; external: boolean }

function readLinks(part: string, rels: Uint8Array | undefined): Link[] {
  if (!rels) return [];
  return kids(parseXmlBytes(rels).documentElement!).map((el) => {
    const external = el.getAttribute('TargetMode') === 'External';
    const target = el.getAttribute('Target') ?? '';
    return { type: el.getAttribute('Type') ?? '', id: el.getAttribute('Id') ?? '', target: external ? target : resolvePath(dirOf(part), target), external };
  });
}

/** Parts of the copy that differ from the deck's own. */
type Changes = Map<string, Uint8Array>;

/**
 * Leaves video and sound out of the preview copy. The preview is a still
 * slide, and one lecture video can be larger than all its slides together.
 * A video keeps its poster picture, so the slide looks the same.
 */
function dropPlayableMedia(deck: Zip, changes: Changes, part: string, slide: Slide): void {
  const ids = new Set(slide.rels.filter((r) => /\/(video|audio|media)$/.test(r.type)).map((r) => r.id));
  if (!ids.size) return;
  const root = slide.doc.documentElement!;
  for (const name of ['videoFile', 'audioFile', 'quickTimeFile', 'wavAudioFile']) desc(slide.doc, NS.a, name).forEach(remove);
  // The newer link to the same video (p14:media) sits in an extension.
  for (const ext of desc(slide.doc, NS.p, 'ext')) if (kids(ext).some((el) => el.localName === 'media')) remove(ext);
  // Animations and transitions may name the media; a still slide needs neither.
  for (const el of kids(root)) {
    const inside = el.localName === 'AlternateContent' ? desc(el, NS.p, 'transition').concat(desc(el, NS.p, 'timing')) : [];
    if (el.localName === 'timing' || el.localName === 'transition' || inside.length) remove(el);
  }
  const relsPath = relsPathOf(part);
  const relsDoc = parseXmlBytes(deck.get(relsPath)!);
  for (const el of kids(relsDoc.documentElement!)) if (ids.has(el.getAttribute('Id') ?? '')) remove(el);
  changes.set(relsPath, xmlBytes(relsDoc));
}

/**
 * A deck that one-slide copies are made from. Moving between slides makes
 * many copies of the same deck, so what they share is read once and kept:
 * the relationships, and the layouts, masters and themes, which a copy never
 * changes.
 */
export class SlideCopier {
  private readonly deck: Zip;
  private readonly links = new Map<string, Link[]>();
  private readonly templates = new Map<string, Document>();

  constructor(private readonly bytes: Uint8Array) {
    this.deck = new Zip(bytes);
  }

  private linksOf(part: string): Link[] {
    let links = this.links.get(part);
    if (!links) this.links.set(part, (links = readLinks(part, this.deck.get(relsPathOf(part)))));
    return links;
  }

  private template(part: string | null): Document | null {
    if (!part) return null;
    const kept = this.templates.get(part);
    if (kept) return kept;
    const raw = this.deck.get(part);
    if (!raw) return null;
    const doc = parseXmlBytes(raw);
    this.templates.set(part, doc);
    return doc;
  }

  /** A copy that holds only slide `number` (1-based). */
  copy(number: number): Uint8Array {
    const { deck } = this;
    const changes: Changes = new Map();
    /** A part as it is in the copy so far. */
    const current = (part: string) => changes.get(part) ?? deck.get(part);
    const relationships = (part: string) => {
      const changed = changes.get(relsPathOf(part));
      return changed ? readLinks(part, changed) : this.linksOf(part);
    };
    const presPath = 'ppt/presentation.xml';
    const presBytes = deck.get(presPath);
    if (!presBytes) throw new Error('This file is not a PowerPoint (.pptx) presentation.');
    const pres = parseXmlBytes(presBytes);
    const root = pres.documentElement!;
    const list = path(root, NS.p, 'sldIdLst');
    if (!list) return this.bytes;
    const presRels = relationships(presPath);
    // A listed slide whose part is missing is skipped, as the engine (and
    // PowerPoint) does, so slide N here is the same slide as everywhere else.
    const ids = kids(list, NS.p, 'sldId').filter((el) => {
      const rel = presRels.find((r) => !r.external && r.id === el.getAttributeNS(NS.r, 'id'));
      return !!rel && deck.has(rel.target);
    });
    if (number < 1 || number > ids.length) throw new Error(`This presentation has no slide ${number}.`);
    // Quick Look can fall back to a serif face for implicit PowerPoint fonts.
    // Materialise fonts only in the disposable preview, never the exported deck.
    const selected = presRels.find(r => !r.external && r.id === ids[number - 1]!.getAttributeNS(NS.r, 'id'));
    if (selected && deck.has(selected.target)) {
      const related = (part: string | null, type: string) => part ?
        relationships(part).find(r => !r.external && r.type.endsWith('/' + type))?.target ?? null : null;
      const layoutPath = related(selected.target, 'slideLayout');
      const masterPath = related(layoutPath, 'slideMaster');
      const slide: Slide = { number, path: selected.target, doc: parseXmlBytes(deck.get(selected.target)!), rels: relationships(selected.target),
        layoutPath, masterPath, layout: this.template(layoutPath), master: this.template(masterPath), theme: this.template(related(masterPath, 'theme')), tableStyles: null };
      const themed = (which: string) => slide.theme && kid(desc(slide.theme, NS.a, which + 'Font')[0], NS.a, 'latin')?.getAttribute('typeface');
      const major = themed('major'), minor = themed('minor');
      for (const { body, shape } of textBodies(slide.doc)) {
        for (const paragraph of kids(body, NS.a, 'p')) {
          const pPr = kid(paragraph, NS.a, 'pPr');
          const styles = levelChain(shape, slide, pres, Number(pPr?.getAttribute('lvl') ?? 0));
          const inherited = [pPr, ...styles.map(s => s.el)].map(el => path(el, NS.a, 'defRPr', 'latin')?.getAttribute('typeface')).find(Boolean);
          const ref = path(shape.el, NS.p, 'style', 'fontRef')?.getAttribute('idx');
          for (const run of runs(paragraph)) {
            const own = path(run, NS.a, 'rPr', 'latin')?.getAttribute('typeface');
            if (own && !own.startsWith('+')) continue;
            const face = own || inherited || (ref === 'major' || (!ref && shape.role === 'title') ? '+mj-lt' : '+mn-lt');
            const resolved = face === '+mj-lt' ? major : face === '+mn-lt' ? minor : face;
            if (resolved && !resolved.startsWith('+')) setLatinFont(ensureRunProps(run), resolved);
          }
        }
      }
      dropPlayableMedia(deck, changes, selected.target, slide);
      changes.set(selected.target, xmlBytes(slide.doc));
    }

    const dropped = new Set<string>(); // relationship ids of the other slides
    const chosen = ids[number - 1]!;
    for (const el of kids(list, NS.p, 'sldId')) {
      if (el === chosen) continue;
      dropped.add(el.getAttributeNS(NS.r, 'id') ?? '');
      list.removeChild(el);
    }
    // Number the copy's one slide as it is numbered in the full deck, which
    // may start from a number other than 1.
    const first = Number(root.getAttribute('firstSlideNum') ?? 1);
    root.setAttribute('firstSlideNum', String((Number.isFinite(first) ? first : 1) + number - 1));
    // Custom shows point at the removed slides; they are not needed for a preview.
    const shows = path(root, NS.p, 'custShowLst');
    if (shows) remove(shows);
    changes.set(presPath, xmlBytes(pres));

    // Drop the other slides' relationships from the presentation.
    const presRelsPath = relsPathOf(presPath);
    const relsDoc = parseXmlBytes(deck.get(presRelsPath)!);
    for (const el of kids(relsDoc.documentElement!)) {
      if (dropped.has(el.getAttribute('Id') ?? '')) relsDoc.documentElement!.removeChild(el);
    }
    changes.set(presRelsPath, xmlBytes(relsDoc));
    const droppedTargets = new Set(presRels.filter((r) => dropped.has(r.id)).map((r) => r.target));

    // Keep every part still reachable from the package root.
    const keep = new Set<string>(['[Content_Types].xml', '_rels/.rels']);
    const queue = relationships('').filter((r) => !r.external).map((r) => r.target);
    while (queue.length) {
      const part = queue.pop()!;
      if (keep.has(part) || droppedTargets.has(part) || !deck.has(part)) continue;
      keep.add(part);
      if (deck.has(relsPathOf(part))) keep.add(relsPathOf(part));
      for (const rel of relationships(part)) {
        if (!rel.external && !keep.has(rel.target)) queue.push(rel.target);
      }
    }

    // Links from the slide that is kept (and its notes) to slides that are
    // left out would point at missing parts; the links are dropped instead.
    for (const part of keep) {
      const relsPath = relsPathOf(part);
      if (!keep.has(relsPath) || !/\.xml$/.test(part)) continue;
      const links = relationships(part).filter((r) => !r.external && droppedTargets.has(r.target)).map((r) => r.id);
      if (!links.length) continue;
      const relsXml = parseXmlBytes(current(relsPath)!);
      for (const el of kids(relsXml.documentElement!)) {
        if (links.includes(el.getAttribute('Id') ?? '')) relsXml.documentElement!.removeChild(el);
      }
      changes.set(relsPath, xmlBytes(relsXml));
      const doc = parseXmlBytes(current(part)!);
      for (const el of desc(doc, NS.a, 'hlinkClick').concat(desc(doc, NS.a, 'hlinkMouseOver'))) {
        if (links.includes(el.getAttributeNS(NS.r, 'id') ?? '')) el.setAttributeNS(NS.r, 'r:id', ''); // empty is allowed, missing is not
      }
      changes.set(part, xmlBytes(doc));
    }

    // Remove content-type overrides for parts that are gone.
    const typesDoc = parseXmlBytes(deck.get('[Content_Types].xml')!);
    for (const el of kids(typesDoc.documentElement!)) {
      const partName = el.getAttribute('PartName');
      if (el.localName === 'Override' && partName && !keep.has(partName.replace(/^\//, ''))) typesDoc.documentElement!.removeChild(el);
    }
    changes.set('[Content_Types].xml', xmlBytes(typesDoc));

    // The copy is read once and deleted, so nothing is packed.
    return deck.write(() => true, deck.names().filter((name) => keep.has(name)), changes);
  }
}
