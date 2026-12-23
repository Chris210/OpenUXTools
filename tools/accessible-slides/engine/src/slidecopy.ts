// SPDX-License-Identifier: GPL-3.0-or-later
// A quick one-slide copy of a deck, for the preview panes. The
// selected slide resolves inherited fonts for Quick Look. Unused
// parts that only the other slides used (their pictures, notes, charts) are
// left out so the copy stays small and is fast to write.

import { strToU8, unzipSync, zipSync } from 'fflate';
import type { Zippable } from 'fflate';
import { NS, kids, parseXml, path, remove, serializeXml, xmlText } from './xml.ts';
import { levelChain } from './style.ts';
import { ensureRunProps, setLatinFont } from './edit.ts';
import { kid, desc } from './xml.ts';
import { runs, textBodies, type Slide, resolvePath } from './pptx.ts';

const relsPathOf = (part: string) => {
  const slash = part.lastIndexOf('/');
  return `${part.slice(0, slash + 1)}_rels/${part.slice(slash + 1)}.rels`;
};
const dirOf = (part: string) => part.slice(0, Math.max(0, part.lastIndexOf('/')));

function relationships(files: Record<string, Uint8Array>, part: string): { id: string; type: string; target: string; external: boolean }[] {
  const rels = files[relsPathOf(part)];
  if (!rels) return [];
  const doc = parseXml(xmlText(rels));
  return kids(doc.documentElement!).map((el) => {
    const external = el.getAttribute('TargetMode') === 'External';
    const target = el.getAttribute('Target') ?? '';
    return { type: el.getAttribute('Type') ?? '', id: el.getAttribute('Id') ?? '', target: external ? target : resolvePath(dirOf(part), target), external };
  });
}

/**
 * Leaves video and sound out of the preview copy. The preview is a still
 * slide, and one lecture video can be larger than all its slides together.
 * A video keeps its poster picture, so the slide looks the same.
 */
function dropPlayableMedia(files: Record<string, Uint8Array>, part: string, slide: Slide): void {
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
  const relsDoc = parseXml(xmlText(files[relsPath]!));
  for (const el of kids(relsDoc.documentElement!)) if (ids.has(el.getAttribute('Id') ?? '')) remove(el);
  files[relsPath] = strToU8(serializeXml(relsDoc));
}

export function quickSingleSlide(bytes: Uint8Array, number: number): Uint8Array {
  const files = unzipSync(bytes);
  const presPath = 'ppt/presentation.xml';
  const presBytes = files[presPath];
  if (!presBytes) throw new Error('This file is not a PowerPoint (.pptx) presentation.');
  const pres = parseXml(xmlText(presBytes));
  const root = pres.documentElement!;
  const list = path(root, NS.p, 'sldIdLst');
  if (!list) return bytes;
  const presRels = relationships(files, presPath);
  // A listed slide whose part is missing is skipped, as the engine (and
  // PowerPoint) does, so slide N here is the same slide as everywhere else.
  const ids = kids(list, NS.p, 'sldId').filter((el) => {
    const rel = presRels.find((r) => !r.external && r.id === el.getAttributeNS(NS.r, 'id'));
    return !!rel && !!files[rel.target];
  });
  if (number < 1 || number > ids.length) throw new Error(`This deck has no slide ${number}.`);
  // Quick Look can fall back to a serif face for implicit PowerPoint fonts.
  // Materialise fonts only in the disposable preview, never the exported deck.
  const selected = presRels.find(r => !r.external && r.id === ids[number - 1]!.getAttributeNS(NS.r, 'id'));
  if (selected && files[selected.target]) {
    const related = (part: string | null, type: string) => part ?
      relationships(files, part).find(r => !r.external && r.type.endsWith('/' + type))?.target ?? null : null;
    const read = (part: string | null) => part && files[part] ? parseXml(xmlText(files[part]!)) : null;
    const layoutPath = related(selected.target, 'slideLayout');
    const masterPath = related(layoutPath, 'slideMaster');
    const slide: Slide = { number, path: selected.target, doc: read(selected.target)!, rels: relationships(files, selected.target),
      layoutPath, masterPath, layout: read(layoutPath), master: read(masterPath), theme: read(related(masterPath, 'theme')) };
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
    dropPlayableMedia(files, selected.target, slide);
    files[selected.target] = strToU8(serializeXml(slide.doc));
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
  files[presPath] = strToU8(serializeXml(pres));

  // Drop the other slides' relationships from the presentation.
  const presRelsPath = relsPathOf(presPath);
  const relsDoc = parseXml(xmlText(files[presRelsPath]!));
  for (const el of kids(relsDoc.documentElement!)) {
    if (dropped.has(el.getAttribute('Id') ?? '')) relsDoc.documentElement!.removeChild(el);
  }
  files[presRelsPath] = strToU8(serializeXml(relsDoc));
  const droppedTargets = new Set(presRels.filter((r) => dropped.has(r.id)).map((r) => r.target));

  // Keep every part still reachable from the package root.
  const keep = new Set<string>(['[Content_Types].xml', '_rels/.rels']);
  const queue = relationships(files, '').filter((r) => !r.external).map((r) => r.target);
  while (queue.length) {
    const part = queue.pop()!;
    if (keep.has(part) || droppedTargets.has(part) || !files[part]) continue;
    keep.add(part);
    if (files[relsPathOf(part)]) keep.add(relsPathOf(part));
    for (const rel of relationships(files, part)) {
      if (!rel.external && !keep.has(rel.target)) queue.push(rel.target);
    }
  }

  // Links from the slide that is kept (and its notes) to slides that are
  // left out would point at missing parts; the links are dropped instead.
  for (const part of keep) {
    const relsPath = relsPathOf(part);
    if (!keep.has(relsPath) || !/\.xml$/.test(part)) continue;
    const links = relationships(files, part).filter((r) => !r.external && droppedTargets.has(r.target)).map((r) => r.id);
    if (!links.length) continue;
    const relsXml = parseXml(xmlText(files[relsPath]!));
    for (const el of kids(relsXml.documentElement!)) {
      if (links.includes(el.getAttribute('Id') ?? '')) relsXml.documentElement!.removeChild(el);
    }
    files[relsPath] = strToU8(serializeXml(relsXml));
    const doc = parseXml(xmlText(files[part]!));
    for (const el of desc(doc, NS.a, 'hlinkClick').concat(desc(doc, NS.a, 'hlinkMouseOver'))) {
      if (links.includes(el.getAttributeNS(NS.r, 'id') ?? '')) el.setAttributeNS(NS.r, 'r:id', ''); // empty is allowed, missing is not
    }
    files[part] = strToU8(serializeXml(doc));
  }

  // Remove content-type overrides for parts that are gone.
  const typesDoc = parseXml(xmlText(files['[Content_Types].xml']!));
  for (const el of kids(typesDoc.documentElement!)) {
    const partName = el.getAttribute('PartName');
    if (el.localName === 'Override' && partName && !keep.has(partName.replace(/^\//, ''))) typesDoc.documentElement!.removeChild(el);
  }
  files['[Content_Types].xml'] = strToU8(serializeXml(typesDoc));

  const out: Zippable = {};
  for (const name of Object.keys(files)) {
    if (keep.has(name)) out[name] = [files[name]!, { level: 0 }];
  }
  return zipSync(out);
}
