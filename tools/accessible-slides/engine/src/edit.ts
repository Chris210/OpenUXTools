// SPDX-License-Identifier: GPL-3.0-or-later
// Editing helpers that keep DrawingML valid.

import { NS, FILL, PPR_ORDER, RPR_ORDER, insertOrdered, kid, kids, make, remove } from './xml.ts';
import type { Document, Element } from './xml.ts';
import { rgbToHex } from './style.ts';
import type { RGB } from './style.ts';

/** a:rPr must be the first child of a:r, a:fld and a:br. */
export function ensureRunProps(run: Element): Element {
  const existing = kid(run, NS.a, 'rPr');
  if (existing) return existing;
  const rPr = make(run.ownerDocument!, NS.a, 'a:rPr');
  run.insertBefore(rPr, run.firstChild);
  return rPr;
}

/** a:pPr must be the first child of a:p. */
export function ensureParagraphProps(p: Element): Element {
  const existing = kid(p, NS.a, 'pPr');
  if (existing) return existing;
  const pPr = make(p.ownerDocument!, NS.a, 'a:pPr');
  p.insertBefore(pPr, p.firstChild);
  return pPr;
}

export function solidFill(doc: Document, rgb: RGB): Element {
  const fill = make(doc, NS.a, 'a:solidFill');
  fill.appendChild(make(doc, NS.a, 'a:srgbClr', { val: rgbToHex(rgb) }));
  return fill;
}

/** Replaces whatever fill an a:rPr, p:spPr or a:ln has with a solid colour. */
export function setFill(parent: Element, rgb: RGB, order: (string | string[])[]): void {
  for (const child of kids(parent, NS.a)) if (FILL.includes(child.localName ?? '')) remove(child);
  insertOrdered(parent, solidFill(parent.ownerDocument!, rgb), order);
}

const LINK_COLOUR_URI = '{A12FA001-AC4F-418D-AE19-62706E023703}';

/**
 * True when a link is drawn in its text's own colour. PowerPoint draws links
 * in the theme's link colour, whatever colour the text has, unless the link
 * has this setting (PowerPoint 2019 and later).
 */
export function linkUsesTextColour(link: Element): boolean {
  const exts = kids(kid(link, NS.a, 'extLst') ?? link, NS.a, 'ext');
  return exts.some((ext) => kids(ext, NS.ahyp, 'hlinkClr').some((c) => c.getAttribute('val') === 'tx'));
}

function useTextColour(link: Element): void {
  if (linkUsesTextColour(link)) return;
  const doc = link.ownerDocument!;
  // a:extLst is the last child of a:hlinkClick.
  let extLst = kid(link, NS.a, 'extLst');
  if (!extLst) {
    extLst = make(doc, NS.a, 'a:extLst');
    link.appendChild(extLst);
  }
  for (const old of kids(extLst, NS.a, 'ext')) if (old.getAttribute('uri') === LINK_COLOUR_URI) remove(old);
  const ext = make(doc, NS.a, 'a:ext', { uri: LINK_COLOUR_URI });
  ext.appendChild(make(doc, NS.ahyp, 'ahyp:hlinkClr', { val: 'tx' }));
  extLst.appendChild(ext);
}

export function setRunColour(run: Element, rgb: RGB): void {
  const rPr = ensureRunProps(run);
  setFill(rPr, rgb, RPR_ORDER);
  const link = kid(rPr, NS.a, 'hlinkClick');
  if (link) useTextColour(link);
}

export function setLatinFont(rPr: Element, typeface: string): void {
  const latin = kid(rPr, NS.a, 'latin') ?? insertOrdered(rPr, make(rPr.ownerDocument!, NS.a, 'a:latin'), RPR_ORDER);
  latin.setAttribute('typeface', typeface);
  latin.removeAttribute('panose');
  latin.removeAttribute('pitchFamily');
  latin.removeAttribute('charset');
}

export function setLineSpacing(pPr: Element, percent: number): void {
  const old = kid(pPr, NS.a, 'lnSpc');
  if (old) remove(old);
  const doc = pPr.ownerDocument!;
  const lnSpc = make(doc, NS.a, 'a:lnSpc');
  lnSpc.appendChild(make(doc, NS.a, 'a:spcPct', { val: String(percent * 1000) }));
  insertOrdered(pPr, lnSpc, PPR_ORDER);
}

/** Hanging indent of a first-level bullet, as PowerPoint sets it (0.375 inch). */
export const BULLET_INDENT = 342900;

/**
 * Gives a paragraph a real bullet of its own, in place of any other bullet
 * settings (a second choice of either kind would make the file invalid).
 * Turning bullets off in PowerPoint leaves an indent of 0, which would draw
 * the bullet against the first letter, so an indent with no room is replaced.
 */
export function setBullet(pPr: Element, number?: { type: string; startAt: string }): void {
  const doc = pPr.ownerDocument!;
  for (const old of kids(pPr, NS.a)) if (['buNone', 'buAutoNum', 'buChar', 'buBlip', 'buFontTx'].includes(old.localName ?? '')) remove(old);
  const margin = Number(pPr.getAttribute('marL') ?? 0);
  const left = margin > 0 ? margin : BULLET_INDENT;
  if (left !== margin) pPr.setAttribute('marL', String(left));
  if (!(Number(pPr.getAttribute('indent') ?? 0) < 0)) pPr.setAttribute('indent', String(-Math.min(left, BULLET_INDENT)));
  if (number) {
    insertOrdered(pPr, make(doc, NS.a, 'a:buAutoNum', number), PPR_ORDER);
    return;
  }
  if (!kid(pPr, NS.a, 'buFont')) insertOrdered(pPr, make(doc, NS.a, 'a:buFont', { typeface: 'Arial' }), PPR_ORDER);
  insertOrdered(pPr, make(doc, NS.a, 'a:buChar', { char: '•' }), PPR_ORDER);
}

/** Replaces the slide, layout or master background with a solid colour. */
export function setBackground(doc: Document, rgb: RGB): void {
  const cSld = kid(doc.documentElement!, NS.p, 'cSld');
  if (!cSld) return;
  const old = kid(cSld, NS.p, 'bg');
  if (old) remove(old);
  const bg = make(doc, NS.p, 'p:bg');
  const bgPr = make(doc, NS.p, 'p:bgPr');
  bgPr.appendChild(solidFill(doc, rgb));
  bgPr.appendChild(make(doc, NS.a, 'a:effectLst'));
  bg.appendChild(bgPr);
  cSld.insertBefore(bg, cSld.firstChild);
}

const DECORATIVE_URI = '{C183D7F6-B498-43B3-948B-1728B52AA6E4}';

export function isDecorative(cNvPr: Element): boolean {
  const extLst = kid(cNvPr, NS.a, 'extLst');
  if (!extLst) return false;
  return kids(extLst, NS.a, 'ext').some((ext) => {
    if (ext.getAttribute('uri') !== DECORATIVE_URI) return false;
    const flag = kids(ext).find((k) => k.localName === 'decorative');
    return flag?.getAttribute('val') === '1';
  });
}

/** Marks an image as decorative the way PowerPoint 365 does. */
export function setDecorative(cNvPr: Element, decorative: boolean): void {
  const doc = cNvPr.ownerDocument!;
  let extLst = kid(cNvPr, NS.a, 'extLst');
  const existing = extLst ? kids(extLst, NS.a, 'ext').find((e) => e.getAttribute('uri') === DECORATIVE_URI) : undefined;
  if (existing) remove(existing);
  if (!decorative) {
    if (extLst && kids(extLst).length === 0) remove(extLst);
    return;
  }
  if (!extLst) {
    extLst = make(doc, NS.a, 'a:extLst');
    cNvPr.appendChild(extLst); // extLst is the last child of cNvPr
  }
  const ext = make(doc, NS.a, 'a:ext', { uri: DECORATIVE_URI });
  const flag = make(doc, NS.adec, 'adec:decorative', { val: '1' });
  ext.appendChild(flag);
  extLst.appendChild(ext);
}

/** Replaces the text of a text body with one paragraph. */
export function setBodyText(txBody: Element, text: string, lang: string): void {
  const doc = txBody.ownerDocument!;
  const existing = kids(txBody, NS.a, 'p');
  const keepPPr = existing[0] ? kid(existing[0], NS.a, 'pPr') : null;
  for (const p of existing) remove(p);
  const p = make(doc, NS.a, 'a:p');
  if (keepPPr) p.appendChild(keepPPr);
  const r = make(doc, NS.a, 'a:r');
  // An empty lang leaves the run to inherit, rather than marking it wrongly.
  r.appendChild(make(doc, NS.a, 'a:rPr', lang ? { lang, dirty: '0' } : { dirty: '0' }));
  const t = make(doc, NS.a, 'a:t');
  t.appendChild(doc.createTextNode(text));
  r.appendChild(t);
  p.appendChild(r);
  txBody.appendChild(p);
}
