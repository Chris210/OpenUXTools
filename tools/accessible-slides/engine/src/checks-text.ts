// SPDX-License-Identifier: GPL-3.0-or-later
// Checks that look at text: fonts, size, spacing, alignment, emphasis,
// capitals, lists, language and contrast.

import { NS, PPR_ORDER, desc, insertOrdered, kid, kids, make, path, remove } from './xml.ts';
import type { Element } from './xml.ts';
import { paragraphText, runs, textBodies, wordCount } from './pptx.ts';
import type { ShapeInfo, Slide } from './pptx.ts';
import { bestTextColour, contrast, isLargeText, levelChain, resolveColour, runStyle, shapeBackground } from './style.ts';
import type { RGB } from './style.ts';
import { ensureParagraphProps, ensureRunProps, setLatinFont, setLineSpacing, setRunColour } from './edit.ts';
import { Context, plural } from './context.ts';
import { estimateText, setShapeBox, shapeBox } from './geometry.ts';

interface TextRun {
  run: Element;
  paragraph: Element;
  shape: ShapeInfo;
  body: Element;
}

function slideRuns(slide: Slide, filter: (shape: ShapeInfo) => boolean = () => true): TextRun[] {
  const out: TextRun[] = [];
  for (const { body, shape } of textBodies(slide.doc)) {
    if (!filter(shape)) continue;
    for (const paragraph of kids(body, NS.a, 'p')) {
      for (const run of runs(paragraph)) out.push({ run, paragraph, shape, body });
    }
  }
  return out;
}

function slideParagraphs(slide: Slide, filter: (shape: ShapeInfo) => boolean = () => true) {
  const out: { paragraph: Element; shape: ShapeInfo; body: Element }[] = [];
  for (const { body, shape } of textBodies(slide.doc)) {
    if (!filter(shape)) continue;
    for (const paragraph of kids(body, NS.a, 'p')) out.push({ paragraph, shape, body });
  }
  return out;
}

const runText = (run: Element) => kid(run, NS.a, 't')?.textContent ?? '';
const isBody = (s: ShapeInfo) => s.role === 'body' || s.role === 'subtitle';
const isTableShape = (s: ShapeInfo) => s.kind === 'graphicFrame';

/** First value of a paragraph property found on the paragraph or its inherited styles. */
function inheritedParagraph(ctx: Context, slide: Slide, shape: ShapeInfo, paragraph: Element, read: (pPr: Element) => string | null): string | null {
  const pPr = kid(paragraph, NS.a, 'pPr');
  if (pPr) {
    const own = read(pPr);
    if (own !== null) return own;
  }
  const level = Number(pPr?.getAttribute('lvl') ?? 0);
  for (const { el } of levelChain(shape, slide, ctx.presentation, level)) {
    const value = read(el);
    if (value !== null) return value;
  }
  return null;
}

// --- Dyslexia-friendly font -------------------------------------------------

const SYMBOL_FONTS = /^(symbol|wingdings( 2| 3)?|webdings|marlett|mt extra|cambria math|segoe ui (symbol|emoji)|apple color emoji|noto (color )?emoji)$/i;

export function checkFont(ctx: Context): void {
  const font = ctx.settings.font;
  // Theme fonts (headings and body) apply to the whole deck.
  const themes = ctx.pkg.templateParts().filter((p) => p.kind === 'theme');
  const wrong: Element[] = [];
  for (const theme of themes) {
    for (const which of ['majorFont', 'minorFont']) {
      const latin = path(theme.doc.getElementsByTagNameNS(NS.a, which).item(0), NS.a, 'latin');
      if (latin && latin.getAttribute('typeface') !== font) wrong.push(latin);
    }
  }
  if (wrong.length) {
    const names = [...new Set(wrong.map((l) => l.getAttribute('typeface')))].join(' and ');
    if (ctx.report('dyslexia-font', 0, { count: wrong.length, severity: 'suggestion', detail: `The theme uses ${names}. Text that follows the theme will use ${font}.` })) {
      for (const latin of wrong) {
        latin.setAttribute('typeface', font);
        latin.removeAttribute('panose');
      }
      for (const theme of themes) ctx.pkg.touch(theme.path);
    }
  }

  for (const slide of ctx.pkg.slides) {
    const targets = desc(slide.doc, NS.a, 'latin').filter((latin) => {
      const face = latin.getAttribute('typeface') ?? '';
      return face !== font && !face.startsWith('+') && !SYMBOL_FONTS.test(face) && latin.parentNode;
    });
    if (!targets.length) continue;
    const faces = [...new Set(targets.map((t) => t.getAttribute('typeface')))];
    if (ctx.report('dyslexia-font', slide.number, { count: targets.length, severity: 'suggestion', detail: `${plural(targets.length, 'text run')} set in ${faces.slice(0, 3).join(', ')}.` })) {
      for (const latin of targets) setLatinFont(latin.parentNode as Element, font);
      ctx.pkg.touch(slide.path);
    }
  }
}

// --- Larger text --------------------------------------------------------------

export function checkTextSize(ctx: Context): void {
  const min = ctx.settings.minimumPointSize * 100;
  for (const slide of ctx.pkg.slides) {
    const small = slideRuns(slide, (s) => isBody(s) && !isTableShape(s)).filter(({ run, paragraph, shape }) => {
      if (!runText(run).trim()) return false;
      const size = runStyle(run, paragraph, shape, slide, ctx.presentation).sizeHundredths ?? 1800;
      return size < min;
    });
    if (!small.length) continue;
    const smallest = Math.min(...small.map(({ run, paragraph, shape }) => runStyle(run, paragraph, shape, slide, ctx.presentation).sizeHundredths ?? 1800));
    const words = wordCount(small.map((s) => runText(s.run)).join(' '));
    const overflow = words > ctx.settings.busySlideWords ? ' Check that the text still fits once it is larger.' : '';
    if (ctx.report('larger-text', slide.number, {
      count: small.length,
      severity: 'suggestion',
      detail: `Smallest body text is ${smallest / 100} pt, below ${min / 100} pt.${overflow}`,
    })) {
      for (const { run, shape } of small) {
        ensureRunProps(run).setAttribute('sz', String(min));
        const autofit = path(shape.el, NS.p, 'txBody', 'bodyPr', 'normAutofit');
        autofit?.removeAttribute('fontScale');
        autofit?.removeAttribute('lnSpcReduction');
      }
      ctx.pkg.touch(slide.path);
    }
  }
}

// --- Line spacing ---------------------------------------------------------------

export function checkLineSpacing(ctx: Context): void {
  for (const slide of ctx.pkg.slides) {
    const tight = slideParagraphs(slide, isBody).filter(({ paragraph, shape }) => {
      if (!paragraphText(paragraph).trim()) return false;
      const value = inheritedParagraph(ctx, slide, shape, paragraph, (pPr) => {
        const lnSpc = kid(pPr, NS.a, 'lnSpc');
        if (!lnSpc) return null;
        const pct = kid(lnSpc, NS.a, 'spcPct');
        return pct ? (pct.getAttribute('val') ?? '100000') : 'points';
      });
      return value === null || value === 'points' || Number(value) < 150000;
    });
    if (!tight.length) continue;
    if (ctx.report('line-spacing', slide.number, { count: tight.length, severity: 'suggestion', detail: `${plural(tight.length, 'paragraph')} with line spacing below 1.5.` })) {
      for (const { paragraph } of tight) setLineSpacing(ensureParagraphProps(paragraph), 150);
      ctx.pkg.touch(slide.path);
    }
  }
}

// --- Left-aligned text ------------------------------------------------------------

const JUSTIFIED = ['just', 'dist', 'justLow', 'thaiDist'];

export function checkAlignment(ctx: Context): void {
  for (const slide of ctx.pkg.slides) {
    const justified = slideParagraphs(slide).filter(({ paragraph, shape }) => {
      if (!paragraphText(paragraph).trim()) return false;
      const algn = inheritedParagraph(ctx, slide, shape, paragraph, (pPr) => pPr.getAttribute('algn') || null);
      return algn !== null && JUSTIFIED.includes(algn);
    });
    if (!justified.length) continue;
    if (ctx.report('left-aligned', slide.number, { count: justified.length, severity: 'suggestion', detail: `${plural(justified.length, 'justified paragraph')}.` })) {
      for (const { paragraph } of justified) ensureParagraphProps(paragraph).setAttribute('algn', 'l');
      ctx.pkg.touch(slide.path);
    }
  }
}

// --- Bold for emphasis --------------------------------------------------------------

const on = (v: string | null) => v === '1' || v === 'true';

export function checkEmphasis(ctx: Context): void {
  for (const slide of ctx.pkg.slides) {
    const targets = slideRuns(slide).filter(({ run }) => {
      const rPr = kid(run, NS.a, 'rPr');
      if (!rPr || !runText(run).trim()) return false;
      const underline = rPr.getAttribute('u');
      const isLink = !!kid(rPr, NS.a, 'hlinkClick');
      return on(rPr.getAttribute('i')) || (!!underline && underline !== 'none' && !isLink);
    });
    if (!targets.length) continue;
    if (ctx.report('bold-emphasis', slide.number, { count: targets.length, severity: 'suggestion', detail: `${plural(targets.length, 'text run')} in italics or underlined.` })) {
      for (const { run } of targets) {
        const rPr = kid(run, NS.a, 'rPr')!;
        rPr.removeAttribute('i');
        if (!kid(rPr, NS.a, 'hlinkClick')) rPr.removeAttribute('u');
        rPr.setAttribute('b', '1');
      }
      ctx.pkg.touch(slide.path);
    }
  }
}

// --- No continuous capitals -----------------------------------------------------------

export function toSentenceCase(text: string): string {
  let out = '';
  let capitaliseNext = true;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    const lower = ch.toLowerCase();
    const upper = ch.toUpperCase();
    const mapped = lower.length === 1 ? lower : ch;
    if (/\p{L}/u.test(ch)) {
      out += capitaliseNext && upper.length === 1 ? upper : mapped;
      capitaliseNext = false;
    } else {
      out += ch;
      if (/[.!?\n]/.test(ch)) capitaliseNext = true;
    }
  }
  // Keep the pronoun "I" capitalised.
  return out.replace(/(^|[^\p{L}])i(?=[^\p{L}]|$)/gu, '$1I');
}

function isAllCapitals(text: string): boolean {
  const letters = text.replace(/[^\p{L}]/gu, '');
  return letters.length >= 6 && wordCount(text) >= 2 && letters === letters.toUpperCase() && letters !== letters.toLowerCase();
}

export function checkCapitals(ctx: Context): void {
  for (const slide of ctx.pkg.slides) {
    const capsParagraphs = slideParagraphs(slide).filter(({ paragraph }) => isAllCapitals(paragraphText(paragraph)));
    const capsStyled = slideRuns(slide).filter(({ run, paragraph, shape }) => {
      if (!runText(run).trim()) return false;
      const own = kid(run, NS.a, 'rPr')?.getAttribute('cap');
      if (own) return own === 'all';
      const level = Number(kid(paragraph, NS.a, 'pPr')?.getAttribute('lvl') ?? 0);
      for (const { el } of levelChain(shape, slide, ctx.presentation, level)) {
        const cap = kid(el, NS.a, 'defRPr')?.getAttribute('cap');
        if (cap) return cap === 'all';
      }
      return false;
    });
    const count = capsParagraphs.length + capsStyled.length;
    if (!count) continue;
    const sample = capsParagraphs[0] ? `“${paragraphText(capsParagraphs[0].paragraph).slice(0, 40)}”` : 'text formatted as All Caps';
    if (ctx.report('no-capitals', slide.number, { count, severity: 'suggestion', detail: `Capitals used for ${sample}.` })) {
      for (const { run } of capsStyled) ensureRunProps(run).setAttribute('cap', 'none');
      for (const { paragraph } of capsParagraphs) {
        const textEls = runs(paragraph).map((r) => kid(r, NS.a, 't')).filter((t): t is Element => !!t);
        const full = textEls.map((t) => t.textContent ?? '').join('');
        const converted = toSentenceCase(full);
        let offset = 0;
        for (const t of textEls) {
          const length = (t.textContent ?? '').length;
          t.textContent = converted.slice(offset, offset + length);
          offset += length;
        }
      }
      ctx.pkg.touch(slide.path);
    }
  }
}

// --- Headings and lists (typed bullets) ------------------------------------------------

const TYPED_BULLET = /^(\s*)([•◦▪▫‣●○■□–\-*])\s+/u;

export function checkTypedBullets(ctx: Context): void {
  for (const slide of ctx.pkg.slides) {
    const targets = slideParagraphs(slide, isBody).filter(({ paragraph }) => {
      const pPr = kid(paragraph, NS.a, 'pPr');
      if (pPr && (kid(pPr, NS.a, 'buChar') || kid(pPr, NS.a, 'buAutoNum'))) return false;
      return TYPED_BULLET.test(paragraphText(paragraph));
    });
    if (!targets.length) continue;
    if (ctx.report('headings-lists', slide.number, { count: targets.length, severity: 'fail', detail: `${plural(targets.length, 'list item')} with bullets typed as characters, which screen readers do not announce as a list.` })) {
      for (const { paragraph, shape } of targets) {
        // Remove the typed bullet from the first run that has text.
        for (const run of runs(paragraph)) {
          const t = kid(run, NS.a, 't');
          if (!t || !(t.textContent ?? '').trim()) continue;
          t.textContent = (t.textContent ?? '').replace(TYPED_BULLET, '');
          break;
        }
        const inherited = inheritedParagraph(ctx, slide, shape, paragraph, (pPr) => {
          if (kid(pPr, NS.a, 'buNone')) return 'none';
          if (kid(pPr, NS.a, 'buChar') || kid(pPr, NS.a, 'buAutoNum')) return 'bullet';
          return null;
        });
        if (inherited === 'bullet') continue; // the placeholder already shows bullets
        const pPr = ensureParagraphProps(paragraph);
        const none = kid(pPr, NS.a, 'buNone');
        if (none) remove(none);
        if (!pPr.getAttribute('marL')) pPr.setAttribute('marL', '342900');
        if (!pPr.getAttribute('indent')) pPr.setAttribute('indent', '-342900');
        if (!kid(pPr, NS.a, 'buFont')) insertOrdered(pPr, make(slide.doc, NS.a, 'a:buFont', { typeface: 'Arial' }), PPR_ORDER);
        insertOrdered(pPr, make(slide.doc, NS.a, 'a:buChar', { char: '•' }), PPR_ORDER);
      }
      ctx.pkg.touch(slide.path);
    }
  }
}

// --- Language ----------------------------------------------------------------------------

export function checkLanguage(ctx: Context): void {
  const lang = ctx.settings.language;
  const primary = lang.split('-')[0]!.toLowerCase();
  for (const slide of ctx.pkg.slides) {
    const missing: Element[] = [];
    const other = new Set<string>();
    for (const { run } of slideRuns(slide)) {
      const rPr = kid(run, NS.a, 'rPr');
      const value = rPr?.getAttribute('lang');
      if (!value) {
        if (runText(run).trim()) missing.push(run);
      } else if (value.split('-')[0]!.toLowerCase() !== primary) {
        other.add(value);
      }
    }
    if (!missing.length) continue;
    const otherNote = other.size ? ` Text marked as ${[...other].join(', ')} is kept; check it is right.` : '';
    if (ctx.report('language', slide.number, { count: missing.length, severity: 'fail', detail: `${plural(missing.length, 'text run')} with no language. Language to use: ${lang}.${otherNote}` })) {
      for (const run of missing) ensureRunProps(run).setAttribute('lang', lang);
      ctx.pkg.touch(slide.path);
    }
  }
  // Default language for new text in the deck.
  const pres = ctx.presentation;
  const defaults = pres ? path(pres.documentElement, NS.p, 'defaultTextStyle') : null;
  if (defaults) {
    const missing = kids(defaults, NS.a)
      .map((lvl) => kid(lvl, NS.a, 'defRPr'))
      .filter((def): def is Element => !!def && !def.getAttribute('lang'));
    if (missing.length && ctx.report('language', 0, { count: 1, severity: 'fail', detail: `The deck has no default language. Language to use: ${lang}.` })) {
      for (const def of missing) def.setAttribute('lang', lang);
      ctx.pkg.touch('ppt/presentation.xml');
    }
  }
}

// --- Text contrast -------------------------------------------------------------------------

function hyperlinkColour(run: Element, slide: Slide): RGB | null {
  const rPr = kid(run, NS.a, 'rPr');
  if (!rPr || !kid(rPr, NS.a, 'hlinkClick')) return null;
  if (kids(rPr, NS.a).some((k) => k.localName === 'solidFill')) return null; // explicit colour wins
  const ref = rPr.ownerDocument!.createElementNS(NS.a, 'a:schemeClr');
  ref.setAttribute('val', 'hlink');
  return resolveColour(ref, slide);
}

export function checkTextContrast(ctx: Context): void {
  for (const slide of ctx.pkg.slides) {
    const failures: { run: Element; background: RGB; ratio: number }[] = [];
    for (const { run, paragraph, shape } of slideRuns(slide)) {
      if (!runText(run).trim()) continue;
      const background = shapeBackground(shape, slide);
      if (background.kind !== 'solid') continue;
      const style = runStyle(run, paragraph, shape, slide, ctx.presentation);
      const colour = hyperlinkColour(run, slide) ?? style.colour;
      if (!colour) continue;
      const ratio = contrast(colour, background.rgb);
      const needed = isLargeText(style) ? 3 : 4.5;
      if (ratio < needed) failures.push({ run, background: background.rgb, ratio });
    }
    if (!failures.length) continue;
    const lowest = Math.min(...failures.map((f) => f.ratio));
    if (ctx.report('text-contrast', slide.number, {
      count: failures.length,
      severity: 'fail',
      detail: `${plural(failures.length, 'text run')} below the required contrast. Lowest ratio ${lowest.toFixed(1)}:1.`,
    })) {
      for (const { run, background } of failures) setRunColour(run, bestTextColour(background));
      ctx.pkg.touch(slide.path);
    }
  }
}


// --- Keep text on the slide -------------------------------------------------------
// Larger text and wider line spacing need more room. These two steps make sure
// that room comes from the slide, never from beyond its edge: the text box may
// grow downwards as far as the bottom of the slide, and if the text still does
// not fit, the enlarged sizes are stepped back, then the line spacing.

interface TextSnapshot {
  shape: ShapeInfo;
  body: Element;
  needed: number; // EMU of height the text needed before any fix
  widest: number;
  sizes: Map<Element, number>; // run -> effective size in points before any fix
  spacing: Map<Element, Element | null>; // paragraph -> its own line spacing before any fix
}

function measure(ctx: Context, slide: Slide, shape: ShapeInfo, body: Element, width: number) {
  return estimateText(
    body,
    width,
    (run, paragraph) => (runStyle(run, paragraph, shape, slide, ctx.presentation).sizeHundredths ?? 1800) / 100,
    (paragraph) => {
      const value = inheritedParagraph(ctx, slide, shape, paragraph, (pPr) => path(pPr, NS.a, 'lnSpc', 'spcPct')?.getAttribute('val') ?? null);
      return value ? Number(value) / 100000 : 1;
    },
  );
}

export function snapshotText(ctx: Context): Map<Slide, TextSnapshot[]> {
  const out = new Map<Slide, TextSnapshot[]>();
  for (const slide of ctx.pkg.slides) {
    const list: TextSnapshot[] = [];
    for (const { body, shape } of textBodies(slide.doc)) {
      if (shape.kind !== 'sp') continue;
      const box = shapeBox(shape, slide);
      if (!box) continue;
      const sizes = new Map<Element, number>();
      const spacing = new Map<Element, Element | null>();
      for (const paragraph of kids(body, NS.a, 'p')) {
        const lnSpc = path(paragraph, NS.a, 'pPr', 'lnSpc');
        spacing.set(paragraph, lnSpc ? (lnSpc.cloneNode(true) as Element) : null);
        for (const run of runs(paragraph)) sizes.set(run, (runStyle(run, paragraph, shape, slide, ctx.presentation).sizeHundredths ?? 1800) / 100);
      }
      const needs = measure(ctx, slide, shape, body, box.cx);
      list.push({ shape, body, needed: needs.height, widest: needs.widest, sizes, spacing });
    }
    out.set(slide, list);
  }
  return out;
}

export function keepTextOnSlide(ctx: Context, snapshots: Map<Slide, TextSnapshot[]>): void {
  if (ctx.mode !== 'apply') return;
  const { slideWidth, slideHeight } = ctx.pkg;
  for (const slide of ctx.pkg.slides) {
    let kept = false;
    for (const snap of snapshots.get(slide) ?? []) {
      const box = shapeBox(snap.shape, slide);
      if (!box) continue;
      const noWrap = path(snap.body, NS.a, 'bodyPr')?.getAttribute('wrap') === 'none';
      // Only overflow that the fixes caused is corrected; text that already ran
      // past its box keeps the room it had.
      const fits = (n: { height: number; widest: number }) =>
        n.height <= Math.max(box.cy, snap.needed) && (!noWrap || n.widest <= Math.max(snap.widest, slideWidth - box.x));
      let now = measure(ctx, slide, snap.shape, snap.body, box.cx);
      if (fits(now)) continue;

      // 1. Let the box grow downwards, but never past the bottom of the slide.
      const room = slideHeight - box.y;
      if (room > box.cy) {
        box.cy = Math.min(now.height, room);
        setShapeBox(snap.shape, box);
        ctx.pkg.touch(slide.path);
      }

      // 2. Step enlarged text back towards its original size, 2 pt at a time.
      while (!fits(now)) {
        let stepped = false;
        for (const [run, original] of snap.sizes) {
          const paragraph = run.parentNode as Element;
          const current = (runStyle(run, paragraph, snap.shape, slide, ctx.presentation).sizeHundredths ?? 1800) / 100;
          if (current <= original) continue;
          ensureRunProps(run).setAttribute('sz', String(Math.round(Math.max(original, current - 2) * 100)));
          stepped = true;
        }
        if (!stepped) break;
        kept = true;
        ctx.pkg.touch(slide.path);
        now = measure(ctx, slide, snap.shape, snap.body, box.cx);
      }

      // 3. Put the original line spacing back.
      if (!fits(now)) {
        for (const [paragraph, original] of snap.spacing) {
          const pPr = kid(paragraph, NS.a, 'pPr');
          const current = pPr ? kid(pPr, NS.a, 'lnSpc') : null;
          if (current) remove(current);
          if (original && pPr) insertOrdered(pPr, original, PPR_ORDER);
        }
        kept = true;
        ctx.pkg.touch(slide.path);
      }
    }
    if (kept) {
      const item = ctx.items.find((i) => i.slide === slide.number && (i.checkId === 'larger-text' || i.checkId === 'line-spacing'));
      if (item && !item.detail.includes('stays on the slide')) item.detail += ' Some text was kept smaller or closer so that it stays on the slide.';
    }
  }
}
