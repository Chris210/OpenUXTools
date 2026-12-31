// SPDX-License-Identifier: GPL-3.0-or-later
// Works out the colours, sizes and backgrounds that PowerPoint would show.
// Office inherits formatting through several layers (run, shape, layout,
// master, theme). Where a value cannot be resolved with confidence the
// functions return null, and the checks leave that text alone rather than
// guess.

import { NS, FILL, SPPR_ORDER, firstDesc, insertOrdered, kid, kids, make, parseXml, path } from './xml.ts';
import type { Document, Element } from './xml.ts';
import { findMasterPlaceholder, findPlaceholder } from './pptx.ts';
import { whatIsBehind } from './geometry.ts';
import { setBackground, setFill } from './edit.ts';
import type { ShapeInfo, Slide } from './pptx.ts';
import { styleParts, tableOf } from './table-style.ts';

export type RGB = [number, number, number];

export type Fill =
  | { kind: 'solid'; rgb: RGB; alpha?: number } // alpha only when asked for, below 1
  | { kind: 'none' }
  /** A gradient, picture or pattern. `el` is the fill itself, when there is one, and `colour` what it gives a theme's phClr. */
  | { kind: 'complex'; type: string; el?: Element; colour?: RGB | null };

// --- colour maths (WCAG 2.2 definitions) ----------------------------------

export function hexToRgb(hex: string): RGB | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1]!, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex([r, g, b]: RGB): string {
  return [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('').toUpperCase();
}

function channel(v: number): number {
  const s = v / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

/** The reverse of channel(): linear light (0 to 1) back to an sRGB value (0 to 255). */
function fromLinear(v: number): number {
  return 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
}

export function luminance([r, g, b]: RGB): number {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrast(a: RGB, b: RGB): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Dark text from the shared design tokens, and white. */
export const DARK_TEXT: RGB = [0x1d, 0x1f, 0x23];
export const LIGHT_TEXT: RGB = [0xff, 0xff, 0xff];
export const BLACK: RGB = [0, 0, 0];
export const SOFT_BACKGROUND: RGB = [0xfa, 0xf8, 0xf3];

/**
 * Dark text or white, whichever stands out more. On a mid-tone neither may
 * reach `needed`; pure black is used there if it stands out more still. (One
 * of black and white always reaches 4.5:1, but not 7:1.)
 */
export function bestTextColour(background: RGB, needed = 4.5): RGB {
  const best = contrast(DARK_TEXT, background) >= contrast(LIGHT_TEXT, background) ? DARK_TEXT : LIGHT_TEXT;
  return contrast(best, background) < needed && contrast(BLACK, background) > contrast(best, background) ? BLACK : best;
}

/** `background` lightened or darkened just far enough for black or white text to reach `needed`. */
export function panelColour(background: RGB, needed: number): RGB {
  for (let step = 0; step <= 100; step++) {
    for (const towards of [LIGHT_TEXT, BLACK]) {
      const colour = blend(towards, step / 100, background);
      if (contrast(bestTextColour(colour, needed), colour) >= needed) return colour;
    }
  }
  return LIGHT_TEXT;
}

export function rgbToHsl([r, g, b]: RGB): [number, number, number] {
  const rr = r / 255, gg = g / 255, bb = b / 255;
  const max = Math.max(rr, gg, bb), min = Math.min(rr, gg, bb);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rr) h = (gg - bb) / d + (gg < bb ? 6 : 0);
  else if (max === gg) h = (bb - rr) / d + 2;
  else h = (rr - gg) / d + 4;
  return [h / 6, s, l];
}

export function hslToRgb([h, s, l]: [number, number, number]): RGB {
  if (s === 0) return [l * 255, l * 255, l * 255];
  const hue = (p: number, q: number, t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [hue(p, q, h + 1 / 3) * 255, hue(p, q, h) * 255, hue(p, q, h - 1 / 3) * 255];
}

function applyModifiers(rgb: RGB, colourEl: Element): RGB {
  let out = rgb;
  for (const mod of kids(colourEl, NS.a)) {
    const val = Number(mod.getAttribute('val') ?? 0) / 100000;
    switch (mod.localName) {
      case 'lumMod': {
        const [h, s, l] = rgbToHsl(out);
        out = hslToRgb([h, s, Math.min(1, l * val)]);
        break;
      }
      case 'lumOff': {
        const [h, s, l] = rgbToHsl(out);
        out = hslToRgb([h, s, Math.min(1, Math.max(0, l + val))]);
        break;
      }
      case 'satMod': {
        const [h, s, l] = rgbToHsl(out);
        out = hslToRgb([h, Math.min(1, s * val), l]);
        break;
      }
      // Mixed with black or white in linear light, as PowerPoint does: 50%
      // shade of Office blue (#4472C4) is #2F528F, and 75% tint of black is
      // #898989.
      case 'shade':
        out = out.map((c) => fromLinear(channel(c) * val)) as RGB;
        break;
      case 'tint':
        out = out.map((c) => fromLinear(channel(c) * val + (1 - val))) as RGB;
        break;
      default:
        break; // alpha and others do not change the hue we test
    }
  }
  return out.map((c) => Math.round(c)) as RGB;
}

// --- theme colours ----------------------------------------------------------

const PRESET: Record<string, RGB> = { black: [0, 0, 0], white: [255, 255, 255], red: [255, 0, 0], blue: [0, 0, 255], green: [0, 128, 0], yellow: [255, 255, 0] };

function colourMap(slide: Slide): Record<string, string> {
  const map: Record<string, string> = { bg1: 'lt1', tx1: 'dk1', bg2: 'lt2', tx2: 'dk2' };
  const masterMap = path(slide.master?.documentElement, NS.p, 'clrMap');
  const apply = (el: Element | null) => {
    if (!el) return;
    for (let i = 0; i < el.attributes.length; i++) {
      const attr = el.attributes.item(i);
      if (attr) map[attr.localName ?? attr.name] = attr.value;
    }
  };
  apply(masterMap);
  for (const doc of [slide.layout, slide.doc]) {
    apply(firstDesc(path(doc?.documentElement, NS.p, 'clrMapOvr'), NS.a, 'overrideClrMapping'));
  }
  return map;
}

function themeColour(slide: Slide, name: string): RGB | null {
  const scheme = firstDesc(slide.theme, NS.a, 'clrScheme');
  if (!scheme) return null;
  const mapped = colourMap(slide)[name] ?? name;
  const el = kid(scheme, NS.a, mapped);
  const choice = el ? kids(el, NS.a)[0] : null;
  if (!choice) return null;
  if (choice.localName === 'srgbClr') return hexToRgb(choice.getAttribute('val') ?? '');
  if (choice.localName === 'sysClr') return hexToRgb(choice.getAttribute('lastClr') ?? '');
  return null;
}

/** Resolves a colour choice element (a:srgbClr, a:schemeClr and so on). */
export function resolveColour(el: Element | null | undefined, slide: Slide, placeholderColour?: RGB | null): RGB | null {
  if (!el) return null;
  let base: RGB | null = null;
  switch (el.localName) {
    case 'srgbClr':
      base = hexToRgb(el.getAttribute('val') ?? '');
      break;
    case 'sysClr':
      base = hexToRgb(el.getAttribute('lastClr') ?? '');
      break;
    case 'prstClr':
      base = PRESET[el.getAttribute('val') ?? ''] ?? null;
      break;
    case 'schemeClr': {
      const val = el.getAttribute('val') ?? '';
      base = val === 'phClr' ? (placeholderColour ?? null) : themeColour(slide, val);
      break;
    }
    default:
      base = null;
  }
  return base ? applyModifiers(base, el) : null;
}

/** Opacity of a colour choice element, from 0 to 1 (a:alpha, a:alphaMod, a:alphaOff). */
export function opacity(colourEl: Element | null | undefined): number {
  if (!colourEl) return 1;
  let value = 1;
  for (const mod of kids(colourEl, NS.a)) {
    const val = Number(mod.getAttribute('val') ?? 100000) / 100000;
    if (mod.localName === 'alpha') value = val;
    else if (mod.localName === 'alphaMod') value *= val;
    else if (mod.localName === 'alphaOff') value += val;
  }
  return Math.min(1, Math.max(0, value));
}

/** The colour seen when `top` is drawn at `alpha` over `under`. */
export function blend(top: RGB, alpha: number, under: RGB): RGB {
  return top.map((c, i) => Math.round(c * alpha + under[i]! * (1 - alpha))) as RGB;
}

/**
 * Reads the fill choice of an element such as p:spPr, p:bgPr or a:rPr. A
 * see-through solid colour lets whatever is underneath show through, so it is
 * 'complex' unless the caller asks for its opacity (`withAlpha`), as text
 * colours do so that they can be blended with a known background.
 */
export function fillOf(parent: Element | null | undefined, slide: Slide, withAlpha = false): Fill | undefined {
  if (!parent) return undefined;
  for (const child of kids(parent, NS.a)) {
    if (!FILL.includes(child.localName ?? '')) continue;
    if (child.localName === 'noFill') return { kind: 'none' };
    if (child.localName === 'solidFill') {
      const choice = kids(child, NS.a)[0];
      const rgb = resolveColour(choice, slide);
      if (!rgb) return { kind: 'complex', type: 'unresolved' };
      const alpha = opacity(choice);
      if (alpha >= 1) return { kind: 'solid', rgb };
      if (alpha <= 0) return { kind: 'none' };
      return withAlpha ? { kind: 'solid', rgb, alpha } : { kind: 'complex', type: 'transparent', el: child };
    }
    if (child.localName === 'grpFill') return undefined;
    return { kind: 'complex', type: child.localName ?? 'unknown', el: child };
  }
  return undefined;
}

function backgroundOf(doc: Document | null, slide: Slide): Fill | undefined {
  const bg = path(doc?.documentElement, NS.p, 'cSld', 'bg');
  if (!bg) return undefined;
  const bgPr = kid(bg, NS.p, 'bgPr');
  if (bgPr) return fillOf(bgPr, slide);
  const bgRef = kid(bg, NS.p, 'bgRef');
  if (bgRef) {
    const idx = Number(bgRef.getAttribute('idx') ?? 0);
    const colour = resolveColour(kids(bgRef, NS.a)[0], slide);
    return themeFill(slide, 'bgFillStyleLst', idx - 1000, colour);
  }
  return undefined;
}

/** A fill from one of the theme's lists, counted from 1, in the colour given. */
function themeFill(slide: Slide, name: 'fillStyleLst' | 'bgFillStyleLst', index: number, colour: RGB | null): Fill {
  const list = firstDesc(slide.theme, NS.a, name);
  const style = list && index > 0 ? kids(list, NS.a)[index - 1] : null;
  if (style?.localName === 'solidFill') {
    const rgb = resolveColour(kids(style, NS.a)[0], slide, colour);
    return rgb ? { kind: 'solid', rgb } : { kind: 'complex', type: 'unresolved' };
  }
  return { kind: 'complex', type: style?.localName ?? 'theme', ...(style ? { el: style, colour } : {}) };
}

/** Where the effective background is defined, and what it is. */
export function slideBackground(slide: Slide): { fill: Fill; source: 'slide' | 'layout' | 'master' | 'default' } {
  for (const [doc, source] of [
    [slide.doc, 'slide'],
    [slide.layout, 'layout'],
    [slide.master, 'master'],
  ] as const) {
    const fill = backgroundOf(doc, slide);
    if (fill) return { fill, source };
  }
  const lt1 = themeColour(slide, 'bg1');
  return { fill: lt1 ? { kind: 'solid', rgb: lt1 } : { kind: 'solid', rgb: [255, 255, 255] }, source: 'default' };
}

/** The fill a shape takes from its group (a:grpFill). A gradient or picture is spread over the whole group. */
function groupFill(el: Element, slide: Slide): Fill | undefined {
  for (let node = el.parentNode as Element | null; node; node = node.parentNode as Element | null) {
    if (node.localName !== 'grpSp') continue;
    const props = kid(node, NS.p, 'grpSpPr');
    if (!kid(props, NS.a, 'grpFill')) return fillOf(props, slide);
  }
  return undefined;
}

/** A shape's own fill, from its properties or its theme style. Undefined if it sets none. */
export function ownFill(el: Element, slide: Slide): Fill | undefined {
  const own = fillOf(kid(el, NS.p, 'spPr'), slide);
  if (own) return own;
  if (kid(kid(el, NS.p, 'spPr'), NS.a, 'grpFill')) return groupFill(el, slide);
  const fillRef = path(el, NS.p, 'style', 'fillRef');
  if (fillRef && Number(fillRef.getAttribute('idx') ?? 0) > 0) {
    const rgb = resolveColour(kids(fillRef, NS.a)[0], slide);
    return rgb ? { kind: 'solid', rgb } : { kind: 'complex', type: 'style' };
  }
  return undefined;
}

/**
 * The fill a shape shows. A placeholder with none of its own takes that of its
 * layout or master placeholder (for example a title box coloured in the template).
 */
export const shownFill = (shape: ShapeInfo, slide: Slide): Fill | undefined => lookFrom(shape, slide).map((el) => ownFill(el, slide)).find((f) => f);

/**
 * Fill behind a shape's text: its own fill, else whatever is drawn under it
 * (a coloured band, a photo), else the slide background. A photo, gradient or
 * anything that cannot be measured comes back as 'complex', so contrast fixes
 * leave that text alone rather than guess.
 */
export function shapeBackground(shape: ShapeInfo, slide: Slide): Fill {
  const own = shownFill(shape, slide);
  if (own && own.kind !== 'none') return own;
  return fillBehind(shape, slide);
}

/** What shows behind a shape with no fill of its own: whatever is drawn under it, else the slide background. */
export function fillBehind(shape: ShapeInfo, slide: Slide): Fill {
  const behind = whatIsBehind(shape, slide, (el) => ownFill(el, slide)?.kind ?? 'none');
  if (behind?.kind === 'complex') return { kind: 'complex', type: 'behind' };
  if (behind?.kind === 'solid') return ownFill(behind.el, slide)!;
  return slideBackground(slide).fill;
}

/** The shape itself and the layout and master placeholders it takes its look from. */
export function lookFrom(shape: ShapeInfo, slide: Slide): Element[] {
  const inherited = shape.placeholder ? [findPlaceholder(slide.layout, shape.placeholder)?.el, findMasterPlaceholder(slide.master, shape.placeholder)?.el] : [];
  return [shape.el, ...inherited].filter((el): el is Element => !!el);
}

/**
 * Changes the colour text sits on: a table cell, the text's own shape, a
 * shape behind it, or the slide's background. The same places as
 * textBackground(), in the same order. Returns null, for the caller to leave
 * alone, when the colour comes from the layout or master, which other slides share.
 */
export function backgroundPainter(body: Element, shape: ShapeInfo, slide: Slide): ((rgb: RGB) => void) | null {
  const cell = shape.kind === 'graphicFrame' ? (body.parentNode as Element) : null;
  if (cell && cellFill(cell, slide)?.kind === 'solid') return (rgb) => paintCell(cell, rgb);
  const paint = (el: Element) => {
    const spPr = kid(el, NS.p, 'spPr');
    return spPr && el.ownerDocument === slide.doc ? (rgb: RGB) => setFill(spPr, rgb, SPPR_ORDER) : null;
  };
  if (shape.kind === 'sp' && shownFill(shape, slide)?.kind === 'solid') return paint(shape.el);
  const behind = whatIsBehind(shape, slide, (el) => ownFill(el, slide)?.kind ?? 'none');
  if (behind) return behind.kind === 'solid' ? paint(behind.el) : null;
  return (rgb) => setBackground(slide.doc, rgb);
}

/** True when the text box shows only its text: no fill and no outline, so its edges cannot be seen. */
export function hasInvisibleEdges(shape: ShapeInfo, slide: Slide): boolean {
  const looks = lookFrom(shape, slide);
  const outline = (el: Element): Fill | undefined => {
    const own = fillOf(path(el, NS.p, 'spPr') && kid(path(el, NS.p, 'spPr')!, NS.a, 'ln'), slide);
    if (own) return own;
    return Number(path(el, NS.p, 'style', 'lnRef')?.getAttribute('idx') ?? 0) > 0 ? { kind: 'complex', type: 'style' } : undefined;
  };
  // The nearest shape that sets a fill (or an outline) decides.
  const shown = (read: (el: Element) => Fill | undefined) => (looks.map(read).find((f) => f !== undefined)?.kind ?? 'none') !== 'none';
  return !shown((el) => ownFill(el, slide)) && !shown(outline);
}

const TCPR_ORDER: (string | string[])[] = ['lnL', 'lnR', 'lnT', 'lnB', 'lnTlToBr', 'lnBlToTr', 'cell3D', FILL, 'headers', 'extLst'];

/** Gives a table cell a plain colour of its own. */
export function paintCell(cell: Element, rgb: RGB): void {
  let tcPr = kid(cell, NS.a, 'tcPr');
  if (!tcPr) {
    tcPr = make(cell.ownerDocument!, NS.a, 'a:tcPr');
    insertOrdered(cell, tcPr, ['txBody', 'tcPr', 'extLst']);
  }
  setFill(tcPr, rgb, TCPR_ORDER);
}

/** A table cell's own fill, else the one its table style gives it. */
export const cellFill = (cell: Element, slide: Slide): Fill | undefined => (cell.localName === 'tc' ? fillOf(kid(cell, NS.a, 'tcPr'), slide) ?? styleFill(cell, slide) : undefined);

/** The fill the table style gives a cell that sets none. Undefined when the style leaves the cell unfilled. */
function styleFill(cell: Element, slide: Slide): Fill | undefined {
  const parts = styleParts(cell, slide);
  if (!parts) return { kind: 'complex', type: 'table style' };
  for (const part of parts) {
    const tcStyle = kid(part, NS.a, 'tcStyle');
    const fill = fillOf(kid(tcStyle, NS.a, 'fill'), slide);
    if (fill) return fill;
    const ref = kid(tcStyle, NS.a, 'fillRef');
    if (ref) return Number(ref.getAttribute('idx') ?? 0) > 0 ? themeFill(slide, 'fillStyleLst', Number(ref.getAttribute('idx')), resolveColour(kids(ref, NS.a)[0], slide)) : { kind: 'none' };
  }
  return undefined;
}

/**
 * Fill behind one text body. Text in a table cell sits on the cell's own fill
 * (a:tcPr), else on the one its table style gives it (header row, banded
 * rows). A style that is not in the file is 'complex', so contrast fixes leave
 * the text alone.
 */
export function textBackground(body: Element, shape: ShapeInfo, slide: Slide): Fill {
  if (shape.kind !== 'graphicFrame') return shapeBackground(shape, slide);
  const cell = body.parentNode as Element | null;
  if (!cell || cell.localName !== 'tc') return { kind: 'complex', type: 'table' };
  const fill = cellFill(cell, slide);
  return fill && fill.kind !== 'none' ? fill : shapeBackground(shape, slide);
}

// --- text formatting inheritance -------------------------------------------

function levelStyle(container: Element | null | undefined, level: number): Element | null {
  return container ? kid(container, NS.a, `lvl${level + 1}pPr`) : null;
}

/** A shape's own list style. Its text body is in the p: namespace, the list style inside it in a:. */
const listStyle = (el: Element): Element | null => path(path(el, NS.p, 'txBody'), NS.a, 'lstStyle');

type Origin = 'run' | 'paragraph' | 'shape' | 'layout' | 'master' | 'txStyles' | 'presentation';

/**
 * The paragraph-level styles that apply to text in this shape, most specific
 * first. Each entry is an a:lvlNpPr element and where it came from.
 */
export function levelChain(shape: ShapeInfo, slide: Slide, presentation: Document | null, level: number): { el: Element; origin: Origin }[] {
  const chain: { el: Element | null; origin: Origin }[] = [];
  chain.push({ el: levelStyle(listStyle(shape.el), level), origin: 'shape' });
  if (shape.placeholder) {
    for (const [ph, origin] of [[findPlaceholder(slide.layout, shape.placeholder), 'layout'], [findMasterPlaceholder(slide.master, shape.placeholder), 'master']] as const) {
      chain.push({ el: levelStyle(ph ? listStyle(ph.el) : null, level), origin });
    }
    const styles = path(slide.master?.documentElement, NS.p, 'txStyles');
    const which = shape.role === 'title' ? 'titleStyle' : shape.role === 'footer' ? 'otherStyle' : 'bodyStyle';
    chain.push({ el: levelStyle(kid(styles, NS.p, which), level), origin: 'txStyles' });
  } else {
    chain.push({ el: levelStyle(path(presentation?.documentElement, NS.p, 'defaultTextStyle'), level), origin: 'presentation' });
  }
  return chain.filter((e): e is { el: Element; origin: Origin } => !!e.el);
}

export interface RunStyle {
  sizeHundredths: number | null;
  /** The size to write into the text: also never below the one the template gives, which PowerPoint may use in place of a paragraph's own default. */
  sizeToWrite: number | null;
  bold: boolean;
  colour: RGB | null;
  /** Opacity of the text colour, 1 for solid. */
  alpha: number;
}

const DEFAULT_TEXT = parseXml(`<a:schemeClr xmlns:a="${NS.a}" val="tx1"/>`).documentElement!;

export function runStyle(run: Element, paragraph: Element, shape: ShapeInfo, slide: Slide, presentation: Document | null): RunStyle {
  const pPr = kid(paragraph, NS.a, 'pPr');
  const level = Number(pPr?.getAttribute('lvl') ?? 0);
  const rPr = run.localName === 'endParaRPr' ? run : kid(run, NS.a, 'rPr');
  const props: { el: Element; origin: Origin }[] = [];
  if (rPr) props.push({ el: rPr, origin: 'run' });
  const pDef = kid(pPr, NS.a, 'defRPr');
  if (pDef) props.push({ el: pDef, origin: 'paragraph' });
  for (const entry of levelChain(shape, slide, presentation, level)) {
    const def = kid(entry.el, NS.a, 'defRPr');
    if (def) props.push({ el: def, origin: entry.origin });
  }

  let size: number | null = null;
  let template: number | null = null;
  let bold: boolean | null = null;
  for (const { el, origin } of props) {
    if (size === null && el.getAttribute('sz')) size = Number(el.getAttribute('sz'));
    if (template === null && origin !== 'paragraph' && el.getAttribute('sz')) template = Number(el.getAttribute('sz'));
    if (bold === null && el.getAttribute('b')) bold = el.getAttribute('b') === '1' || el.getAttribute('b') === 'true';
  }
  const scale = path(path(shape.el, NS.p, 'txBody'), NS.a, 'bodyPr', 'normAutofit')?.getAttribute('fontScale');
  const scaled = (value: number) => (scale ? Math.round((value * Number(scale)) / 100000) : value);
  const sizeToWrite = size === null ? null : scaled(Math.max(size, template ?? 0));
  if (size !== null) size = scaled(size);

  const near = props.filter((p) => p.origin === 'run' || p.origin === 'paragraph' || p.origin === 'shape');
  const far = props.filter((p) => !near.includes(p));
  const fontRef = path(shape.el, NS.p, 'style', 'fontRef');
  const fontRefColour = fontRef ? kids(fontRef, NS.a)[0] : undefined;
  let colour: RGB | null | undefined;
  let alpha = 1;
  const take = (fill: Fill) => {
    colour = fill.kind === 'solid' ? fill.rgb : null;
    alpha = fill.kind === 'solid' ? (fill.alpha ?? 1) : 1;
  };
  for (const { el } of near) {
    const fill = fillOf(el, slide, true);
    if (fill) { take(fill); break; }
  }
  if (colour === undefined && fontRefColour) {
    colour = resolveColour(fontRefColour, slide);
    alpha = opacity(fontRefColour);
  }
  // A table style colours its header row, first column and so on, and can make them bold.
  const cell = paragraph.parentNode?.parentNode as Element | null;
  const styles = tableOf(cell) ? (styleParts(cell!, slide) ?? []).map((part) => kid(part, NS.a, 'tcTxStyle')) : [];
  for (const style of styles) {
    if (bold === null && ['on', 'off'].includes(style?.getAttribute('b') ?? '')) bold = style!.getAttribute('b') === 'on';
    const choice = style && kids(style, NS.a).find((k) => /Clr$/.test(k.localName ?? ''));
    if (colour === undefined && choice) colour = resolveColour(choice, slide);
  }
  if (colour === undefined) {
    for (const { el } of far) {
      const fill = fillOf(el, slide, true);
      if (fill) { take(fill); break; }
    }
  }
  if (colour === undefined) colour = resolveColour(DEFAULT_TEXT, slide);
  return { sizeHundredths: size, sizeToWrite, bold: bold ?? false, colour, alpha };
}

/** WCAG's large text, 18 pt or 14 pt bold, judged by how large it looks: `scale` is the size of the slides (Package.scale). */
export function isLargeText(style: RunStyle, scale: number): boolean {
  const pt = (style.sizeHundredths ?? 1800) / 100 / scale;
  return pt >= 18 || (style.bold && pt >= 14);
}

/**
 * The Latin font a run is drawn in: its own, else the paragraph's, shape's,
 * layout's or master's, else the theme's heading or body font. Null when
 * none is named anywhere.
 */
export function runFont(run: Element, paragraph: Element, shape: ShapeInfo, slide: Slide, presentation: Document | null): string | null {
  const pPr = kid(paragraph, NS.a, 'pPr');
  const level = Number(pPr?.getAttribute('lvl') ?? 0);
  const rPr = run.localName === 'endParaRPr' ? run : kid(run, NS.a, 'rPr');
  const candidates = [rPr, kid(pPr, NS.a, 'defRPr'), ...levelChain(shape, slide, presentation, level).map((e) => kid(e.el, NS.a, 'defRPr'))];
  let face: string | null = null;
  for (const el of candidates) {
    const named = kid(el, NS.a, 'latin')?.getAttribute('typeface');
    if (named) { face = named; break; }
  }
  if (face && !face.startsWith('+')) return face;
  const heading = face ? face.startsWith('+mj') : shape.role === 'title';
  const scheme = firstDesc(slide.theme, NS.a, heading ? 'majorFont' : 'minorFont');
  return kid(scheme, NS.a, 'latin')?.getAttribute('typeface') || null;
}
