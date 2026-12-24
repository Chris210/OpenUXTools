// SPDX-License-Identifier: GPL-3.0-or-later
// Small helpers over @xmldom/xmldom. Office Open XML is strict about element
// order, so every insertion goes through insertOrdered().

import { DOMParser, XMLSerializer } from '@xmldom/xmldom';
import { strFromU8, strToU8 } from 'fflate';
import type { Document, Element, Node } from '@xmldom/xmldom';

export type { Document, Element };

export const NS = {
  a: 'http://schemas.openxmlformats.org/drawingml/2006/main',
  p: 'http://schemas.openxmlformats.org/presentationml/2006/main',
  r: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
  rel: 'http://schemas.openxmlformats.org/package/2006/relationships',
  c: 'http://schemas.openxmlformats.org/drawingml/2006/chart',
  mc: 'http://schemas.openxmlformats.org/markup-compatibility/2006',
  p14: 'http://schemas.microsoft.com/office/powerpoint/2010/main',
  ahyp: 'http://schemas.microsoft.com/office/drawing/2018/hyperlinkcolor',
  adec: 'http://schemas.microsoft.com/office/drawing/2017/decorative',
} as const;

const ELEMENT_NODE = 1;
const TEXT_NODE = 3;

export function parseXml(text: string): Document {
  const parser = new DOMParser({
    // Line and column numbers for every node are never used, and slow to keep.
    locator: false,
    onError: (level, message) => {
      if (level === 'fatalError') throw new Error(`Invalid XML: ${message}`);
    },
  });
  return parser.parseFromString(text, 'text/xml');
}

declare const escape: (text: string) => string;

/**
 * Reads UTF-8 bytes as text. JavaScriptCore has no TextDecoder, and decoding
 * a character at a time is slow, so the work goes to built-in functions.
 */
function decodeUtf8(bytes: Uint8Array): string {
  const latin1 = strFromU8(bytes, true);
  if (!/[\x80-\xff]/.test(latin1)) return latin1;
  try {
    return decodeURIComponent(escape(latin1));
  } catch {
    return strFromU8(bytes); // not valid UTF-8: read what can be read
  }
}

/**
 * The text of an XML part. Parts are UTF-8, sometimes with a byte order mark
 * at the start (which is not part of the text), or UTF-16, which always has
 * one. JavaScriptCore on the Mac has no TextDecoder to deal with either.
 */
export function xmlText(bytes: Uint8Array): string {
  const big = bytes[0] === 0xfe && bytes[1] === 0xff;
  if (big || (bytes[0] === 0xff && bytes[1] === 0xfe)) {
    const out: string[] = [];
    for (let i = 2; i + 1 < bytes.length; i += 2) out.push(String.fromCharCode(big ? (bytes[i]! << 8) | bytes[i + 1]! : bytes[i]! | (bytes[i + 1]! << 8)));
    return out.join('');
  }
  const marked = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
  return decodeUtf8(marked ? bytes.subarray(3) : bytes);
}

/** Parses a part's bytes, as they are in the package. */
export const parseXmlBytes = (bytes: Uint8Array): Document => parseXml(xmlText(bytes));

/** A document as the bytes of a part. */
export const xmlBytes = (doc: Document): Uint8Array => strToU8(serializeXml(doc));

/**
 * Text from outside the deck (typed, pasted or suggested), without the
 * characters XML cannot hold. One of them, such as the vertical tab Word uses
 * for a line break, would make the whole file unreadable.
 */
export function plainText(text: string): string {
  return text
    .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '')
    .replace(/[ ]*[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]+[ ]*/g, ' ');
}

const DECLARATION = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n';

export function serializeXml(doc: Document): string {
  const text = new XMLSerializer().serializeToString(doc);
  // Parts are always saved as UTF-8, whatever the original said.
  return text.startsWith('<?xml') ? text.replace(/^(<\?xml[^>]*?encoding=)(["'])[^"']*\2/, '$1$2UTF-8$2') : DECLARATION + text;
}

export function isElement(node: Node | null | undefined): node is Element {
  return !!node && node.nodeType === ELEMENT_NODE;
}

/** Direct element children, optionally filtered by namespace and local name. */
export function kids(el: Element, ns?: string, local?: string): Element[] {
  const out: Element[] = [];
  for (let n = el.firstChild; n; n = n.nextSibling) {
    if (!isElement(n)) continue;
    if (ns && n.namespaceURI !== ns) continue;
    if (local && n.localName !== local) continue;
    out.push(n);
  }
  return out;
}

export function kid(el: Element | null | undefined, ns: string, local: string): Element | null {
  if (!el) return null;
  for (let n = el.firstChild; n; n = n.nextSibling) {
    if (isElement(n) && n.namespaceURI === ns && n.localName === local) return n;
  }
  return null;
}

/** Follows a path of direct children in one namespace. */
export function path(el: Element | null | undefined, ns: string, ...locals: string[]): Element | null {
  let cur: Element | null | undefined = el;
  for (const local of locals) {
    if (!cur) return null;
    cur = kid(cur, ns, local);
  }
  return cur ?? null;
}

/**
 * Walks the tree itself: getElementsByTagNameNS keeps a live list and visits
 * every node through callbacks, which took a third of the time of a check.
 */
function find(el: Element | Document, ns: string, local: string, most: number): Element[] {
  const out: Element[] = [];
  let node: Node | null = el.firstChild;
  while (node) {
    if (node.nodeType === ELEMENT_NODE && (node as Element).localName === local && node.namespaceURI === ns) {
      if (out.push(node as Element) === most) return out;
    }
    if (node.firstChild) {
      node = node.firstChild;
      continue;
    }
    while (node && !node.nextSibling) {
      node = node.parentNode;
      if (node === el) return out;
    }
    node = node && node.nextSibling;
  }
  return out;
}

/** All descendants with this namespace and local name, in document order. */
export const desc = (el: Element | Document, ns: string, local: string): Element[] => find(el, ns, local, Infinity);

/** The first descendant with this namespace and local name. */
export const firstDesc = (el: Element | Document | null | undefined, ns: string, local: string): Element | null =>
  (el ? find(el, ns, local, 1)[0] : null) ?? null;

export function make(doc: Document, ns: string, qualifiedName: string, attrs: Record<string, string> = {}): Element {
  const el = doc.createElementNS(ns, qualifiedName);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

export function remove(el: Element): void {
  el.parentNode?.removeChild(el);
}

/**
 * Inserts `child` into `parent` so that children stay in schema order.
 * `order` lists local names in the order the schema requires. Names inside
 * one array entry (for example the fill choices) share a position.
 */
export function insertOrdered(parent: Element, child: Element, order: (string | string[])[]): Element {
  const rank = (name: string): number => order.findIndex((entry) => (Array.isArray(entry) ? entry.includes(name) : entry === name));
  const mine = rank(child.localName ?? '');
  for (const sibling of kids(parent)) {
    const theirs = rank(sibling.localName ?? '');
    if (theirs > mine) {
      parent.insertBefore(child, sibling);
      return child;
    }
  }
  parent.appendChild(child);
  return child;
}

/** Returns the existing child or creates one in schema order. */
export function ensureKid(parent: Element, ns: string, qualifiedName: string, order: (string | string[])[]): Element {
  const local = qualifiedName.includes(':') ? qualifiedName.split(':')[1]! : qualifiedName;
  return kid(parent, ns, local) ?? insertOrdered(parent, make(parent.ownerDocument!, ns, qualifiedName), order);
}

/** An element's text, '' for none. Nearly every a:t holds a single text node, which is read directly. */
export function textOf(el: Element | null | undefined): string {
  if (!el) return '';
  const only = el.firstChild;
  if (!only) return '';
  if (only.nodeType === TEXT_NODE && !only.nextSibling) return only.nodeValue ?? '';
  return el.textContent ?? '';
}

// Schema orders used when inserting children (ECMA-376, Part 1).
export const FILL = ['noFill', 'solidFill', 'gradFill', 'blipFill', 'pattFill', 'grpFill'];

export const RPR_ORDER: (string | string[])[] = [
  'ln', FILL, ['effectLst', 'effectDag'], 'highlight', ['uLnTx', 'uLn'], ['uFillTx', 'uFill'],
  'latin', 'ea', 'cs', 'sym', 'hlinkClick', 'hlinkMouseOver', 'rtl', 'extLst',
];

export const PPR_ORDER: (string | string[])[] = [
  'lnSpc', 'spcBef', 'spcAft', ['buClrTx', 'buClr'], ['buSzTx', 'buSzPct', 'buSzPts'],
  ['buFontTx', 'buFont'], ['buNone', 'buAutoNum', 'buChar', 'buBlip'], 'tabLst', 'defRPr', 'extLst',
];

export const PARAGRAPH_ORDER: (string | string[])[] = ['pPr', ['r', 'br', 'fld'], 'endParaRPr'];

export const SPPR_ORDER: (string | string[])[] = [
  'xfrm', ['custGeom', 'prstGeom'], FILL, 'ln', ['effectLst', 'effectDag'], 'scene3d', 'sp3d', 'extLst',
];

export const CSLD_ORDER: (string | string[])[] = ['bg', 'spTree', 'custDataLst', 'controls', 'extLst'];
