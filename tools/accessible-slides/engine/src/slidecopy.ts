// SPDX-License-Identifier: GPL-3.0-or-later
// A quick one-slide copy of a deck, for the preview panes. Only the
// presentation part is parsed; every other part is copied byte for byte, and
// parts that only the other slides used (their pictures, notes, charts) are
// left out so the copy stays small and is fast to write.

import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import type { Zippable } from 'fflate';
import { NS, kids, parseXml, path, remove, serializeXml } from './xml.ts';
import { resolvePath } from './pptx.ts';

const relsPathOf = (part: string) => {
  const slash = part.lastIndexOf('/');
  return `${part.slice(0, slash + 1)}_rels/${part.slice(slash + 1)}.rels`;
};
const dirOf = (part: string) => part.slice(0, Math.max(0, part.lastIndexOf('/')));

function relationships(files: Record<string, Uint8Array>, part: string): { id: string; target: string; external: boolean }[] {
  const rels = files[relsPathOf(part)];
  if (!rels) return [];
  const doc = parseXml(strFromU8(rels));
  return kids(doc.documentElement!).map((el) => {
    const external = el.getAttribute('TargetMode') === 'External';
    const target = el.getAttribute('Target') ?? '';
    return { id: el.getAttribute('Id') ?? '', target: external ? target : resolvePath(dirOf(part), target), external };
  });
}

export function quickSingleSlide(bytes: Uint8Array, number: number): Uint8Array {
  const files = unzipSync(bytes);
  const presPath = 'ppt/presentation.xml';
  const presBytes = files[presPath];
  if (!presBytes) throw new Error('This file is not a PowerPoint (.pptx) presentation.');
  const pres = parseXml(strFromU8(presBytes));
  const root = pres.documentElement!;
  const list = path(root, NS.p, 'sldIdLst');
  if (!list) return bytes;
  const ids = kids(list, NS.p, 'sldId');
  if (number < 1 || number > ids.length) throw new Error(`This deck has no slide ${number}.`);

  const presRels = relationships(files, presPath);
  const dropped = new Set<string>(); // relationship ids of the other slides
  ids.forEach((el, i) => {
    if (i === number - 1) return;
    dropped.add(el.getAttributeNS(NS.r, 'id') ?? '');
    list.removeChild(el);
  });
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
  const relsDoc = parseXml(strFromU8(files[presRelsPath]!));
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

  // Remove content-type overrides for parts that are gone.
  const typesDoc = parseXml(strFromU8(files['[Content_Types].xml']!));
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
