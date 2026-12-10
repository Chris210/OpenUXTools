// SPDX-License-Identifier: GPL-3.0-or-later
// Checks that look at text: fonts, size, spacing, alignment, emphasis,
// capitals, lists, language and contrast.

import { NS, PPR_ORDER, desc, insertOrdered, kid, kids, make, path, remove } from './xml.ts';
import type { Element } from './xml.ts';
import { ADDED_SLIDE_NUMBER, paragraphText, runs, textBodies, wordCount } from './pptx.ts';
import type { ShapeInfo, Slide } from './pptx.ts';
import { bestTextColour, contrast, isLargeText, levelChain, resolveColour, runStyle, textBackground } from './style.ts';
import type { RGB } from './style.ts';
import { ensureParagraphProps, ensureRunProps, setLatinFont, setLineSpacing, setRunColour } from './edit.ts';
import { Context, plural } from './context.ts';
import { estimateText, inGroup, setShapeBox, shapeBox } from './geometry.ts';
import type { Box } from './geometry.ts';
import { addSlideComment } from './review-notes.ts';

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

/**
 * Text boxes whose growth keepTextOnSlide can measure and correct: plain
 * shapes, not in a group (group coordinates are scaled), with a known
 * position. Fixes that make text take more room (larger text, wider line
 * spacing) only change these, so nothing can be pushed off the slide.
 */
const canGrowSafely = (slide: Slide) => (s: ShapeInfo) => s.kind === 'sp' && !inGroup(s.el) && shapeBox(s, slide) !== null;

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
    const sizeOf = ({ run, paragraph, shape }: { run: Element; paragraph: Element; shape: ShapeInfo }) =>
      runStyle(run, paragraph, shape, slide, ctx.presentation).sizeHundredths ?? 1800;
    const below = (filter: (s: ShapeInfo) => boolean) =>
      slideRuns(slide, filter).filter((r) => runText(r.run).trim() && sizeOf(r) < min);
    const safe = canGrowSafely(slide);
    const small = below((s) => isBody(s) && safe(s));
    // Tables, grouped text and footers are checked too, but only reported:
    // larger table text grows the rows and can push the table off the slide,
    // grouped text cannot be measured for room, and footers are usually meant
    // to be small. The person decides.
    const inTables = below((s) => isTableShape(s));
    const unmeasured = below((s) => isBody(s) && s.kind === 'sp' && !safe(s));
    const inFooters = below((s) => s.role === 'footer' && s.name !== ADDED_SLIDE_NUMBER);
    if (!small.length && !inTables.length && !unmeasured.length && !inFooters.length) continue;

    const notes: string[] = [];
    if (small.length) {
      const words = wordCount(small.map((s) => runText(s.run)).join(' '));
      notes.push(`Smallest body text is ${Math.min(...small.map(sizeOf)) / 100} pt, below ${min / 100} pt.`);
      if (words > ctx.settings.busySlideWords) notes.push('Check that the text still fits once it is larger.');
    }
    if (inTables.length) notes.push(`Table text is as small as ${Math.min(...inTables.map(sizeOf)) / 100} pt. It is not enlarged automatically because the table could grow off the slide; consider larger text or splitting the table.`);
    if (unmeasured.length) notes.push(`Text in a group, or in a box with no known position, is as small as ${Math.min(...unmeasured.map(sizeOf)) / 100} pt. It is not enlarged automatically because there is no safe way to check that it would still fit; make it larger in PowerPoint and check the layout.`);
    if (inFooters.length) notes.push(`Footer text is as small as ${Math.min(...inFooters.map(sizeOf)) / 100} pt. It is not enlarged automatically; check that it is still easy to read.`);
    if (ctx.report('larger-text', slide.number, {
      count: small.length + inTables.length + unmeasured.length + inFooters.length,
      severity: 'suggestion',
      canFix: small.length > 0,
      detail: notes.join(' '),
    })) {
      for (const { run, shape } of small) {
        ensureRunProps(run).setAttribute('sz', String(min));
        const autofit = path(shape.el, NS.p, 'txBody', 'bodyPr', 'normAutofit');
        autofit?.removeAttribute('fontScale');
        autofit?.removeAttribute('lnSpcReduction');
      }
      if (small.length) ctx.pkg.touch(slide.path);
    }
  }
}

// --- Line spacing ---------------------------------------------------------------

export function checkLineSpacing(ctx: Context): void {
  for (const slide of ctx.pkg.slides) {
    // Table cells are left alone: wider spacing makes rows taller and can push
    // the table off the slide.
    const tight = slideParagraphs(slide, (s) => isBody(s) && !isTableShape(s)).filter(({ paragraph, shape }) => {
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
    const safe = canGrowSafely(slide);
    const fixable = tight.filter(({ shape }) => safe(shape));
    const skipped = tight.length - fixable.length;
    const detail = `${plural(tight.length, 'paragraph')} with line spacing below 1.5.` +
      (skipped ? ` ${skipped === 1 ? '1 is' : `${skipped} are`} in a group or a box with no known position, so ${skipped === 1 ? 'it is' : 'they are'} not changed automatically; check ${skipped === 1 ? 'it' : 'them'} in PowerPoint.` : '');
    if (ctx.report('line-spacing', slide.number, { count: tight.length, severity: 'suggestion', canFix: fixable.length > 0, detail })) {
      for (const { paragraph } of fixable) setLineSpacing(ensureParagraphProps(paragraph), 150);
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
  out = out.replace(/(^|[^\p{L}])i(?=[^\p{L}]|$)/gu, '$1I');
  // Keep likely acronyms (Latin capitals with no vowel, such as NHS or
  // GDPR) as they were. Others, such as UK, cannot be told apart from
  // words, so the change is marked for review.
  for (const word of text.matchAll(/\p{L}+/gu)) {
    if (/^[A-Z]{2,}$/.test(word[0]) && !/[AEIOUY]/.test(word[0])) {
      out = out.slice(0, word.index) + word[0] + out.slice(word.index + word[0].length);
    }
  }
  return out;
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
    // Text typed in capitals is rewritten, which can turn names and acronyms
    // into lower case, so a person checks it. All Caps formatting is only
    // switched off, which keeps the letters as typed.
    const rewrites = capsParagraphs.length > 0;
    const id = `no-capitals:${slide.number}`;
    const detail = `Capitals used for ${sample}.` + (rewrites ? ' Check names and acronyms, which may now be in lower case.' : '');
    if (ctx.report('no-capitals', slide.number, { count, severity: 'suggestion', detail, ...(rewrites ? { reviewed: !!ctx.options.reviewed?.includes(id) } : {}) })) {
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

// --- Table header rows ------------------------------------------------------------

/**
 * PowerPoint tables mark their first row as headers with tblPr firstRow="1".
 * When every cell of the first row has text it is very likely a header row,
 * so it is turned on. A row with an empty cell is only flagged: it may be
 * data, and guessing wrong would mislead screen reader users.
 */
export function checkTableHeaders(ctx: Context): void {
  for (const slide of ctx.pkg.slides) {
    const fixable: Element[] = [];
    let unclear = 0;
    for (const tbl of desc(slide.doc, NS.a, 'tbl')) {
      const tblPr = kid(tbl, NS.a, 'tblPr');
      const firstRow = tblPr?.getAttribute('firstRow');
      if (firstRow === '1' || firstRow === 'true') continue;
      const rows = kids(tbl, NS.a, 'tr');
      if (rows.length < 2) continue;
      const cells = kids(rows[0]!, NS.a, 'tc').filter((tc) => tc.getAttribute('hMerge') !== '1' && tc.getAttribute('vMerge') !== '1');
      const filled = cells.length > 0 && cells.every((tc) => desc(tc, NS.a, 't').some((t) => (t.textContent ?? '').trim()));
      if (filled) fixable.push(tbl);
      else unclear++;
    }
    const total = fixable.length + unclear;
    if (!total) continue;
    const parts: string[] = [];
    if (fixable.length) parts.push(`${plural(fixable.length, 'table')} with no header row, so screen readers do not announce the column headings. The first row will be marked as the header row.`);
    if (unclear) parts.push(`${plural(unclear, 'table')} with no header row and an empty cell in the first row. Check whether the first row holds headings and, if so, turn on Header Row in PowerPoint.`);
    if (ctx.report('table-headers', slide.number, { count: total, severity: 'fail', canFix: fixable.length > 0, detail: parts.join(' ') })) {
      for (const tbl of fixable) {
        let tblPr = kid(tbl, NS.a, 'tblPr');
        if (!tblPr) {
          tblPr = make(slide.doc, NS.a, 'a:tblPr');
          tbl.insertBefore(tblPr, tbl.firstChild);
        }
        tblPr.setAttribute('firstRow', '1');
      }
      ctx.pkg.touch(slide.path);
    }
  }
}

// --- Headings and lists (typed bullets) ------------------------------------------------

const TYPED_BULLET = /^(\s*)([•◦▪▫‣●○■□–\-*])\s+/u;
/** Dashes and asterisks start other things too, such as a quote's attribution. */
const DASH_BULLET = /^\s*[–\-*]/u;

export function checkTypedBullets(ctx: Context): void {
  for (const slide of ctx.pkg.slides) {
    const candidates = slideParagraphs(slide, (s) => isBody(s) && !isTableShape(s)).filter(({ paragraph }) => {
      const pPr = kid(paragraph, NS.a, 'pPr');
      if (pPr && (kid(pPr, NS.a, 'buChar') || kid(pPr, NS.a, 'buAutoNum'))) return false;
      return TYPED_BULLET.test(paragraphText(paragraph));
    });
    // A line that starts with a dash or asterisk only counts as a list item
    // when the same text box has at least two of them.
    const dashes = new Map<Element, number>();
    for (const { paragraph, body } of candidates) {
      if (DASH_BULLET.test(paragraphText(paragraph))) dashes.set(body, (dashes.get(body) ?? 0) + 1);
    }
    const targets = candidates.filter(({ paragraph, body }) => !DASH_BULLET.test(paragraphText(paragraph)) || (dashes.get(body) ?? 0) >= 2);
    if (!targets.length) continue;
    if (ctx.report('headings-lists', slide.number, { count: targets.length, severity: 'fail', detail: `${plural(targets.length, 'list item')} with bullets typed as characters, which screen readers do not announce as a list.` })) {
      for (const { paragraph, shape } of targets) {
        // Remove the typed bullet and the space after it, even when they are
        // split over several runs.
        let remaining = paragraphText(paragraph).match(TYPED_BULLET)?.[0].length ?? 0;
        for (const run of runs(paragraph)) {
          if (remaining <= 0) break;
          const t = kid(run, NS.a, 't');
          if (!t) continue;
          const text = t.textContent ?? '';
          const cut = Math.min(remaining, text.length);
          t.textContent = text.slice(cut);
          remaining -= cut;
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
    for (const { run, paragraph, shape, body } of slideRuns(slide)) {
      if (!runText(run).trim()) continue;
      const background = textBackground(body, shape, slide);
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
// Larger text and wider line spacing need more room. The text box may grow
// downwards as far as the bottom of the slide. If the text still would not
// fit, nothing is shrunk or clipped: the text goes back to its original size
// and spacing, and a comment on the slide says what to do instead. A
// "Slides to review" slide at the start lists every slide with a comment.

interface TextSnapshot {
  shape: ShapeInfo;
  body: Element;
  box: Box;
  needed: number; // EMU of height the text needed before any fix
  widest: number;
  sizes: Map<Element, string | null>; // run -> its own sz before any fix
  smallest: number; // smallest effective size in points before any fix
  spacing: Map<Element, Element | null>; // paragraph -> its own line spacing before any fix
  autofit: { fontScale: string | null; lnSpcReduction: string | null } | null;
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
      const sizes = new Map<Element, string | null>();
      const spacing = new Map<Element, Element | null>();
      let smallest = Infinity;
      for (const paragraph of kids(body, NS.a, 'p')) {
        const lnSpc = path(paragraph, NS.a, 'pPr', 'lnSpc');
        spacing.set(paragraph, lnSpc ? (lnSpc.cloneNode(true) as Element) : null);
        for (const run of runs(paragraph)) {
          sizes.set(run, kid(run, NS.a, 'rPr')?.getAttribute('sz') ?? null);
          if (runText(run).trim()) smallest = Math.min(smallest, (runStyle(run, paragraph, shape, slide, ctx.presentation).sizeHundredths ?? 1800) / 100);
        }
      }
      const normAutofit = path(body, NS.a, 'bodyPr', 'normAutofit');
      const autofit = normAutofit ? { fontScale: normAutofit.getAttribute('fontScale'), lnSpcReduction: normAutofit.getAttribute('lnSpcReduction') } : null;
      const needs = measure(ctx, slide, shape, body, box.cx);
      list.push({ shape, body, box: { ...box }, needed: needs.height, widest: needs.widest, sizes, smallest, spacing, autofit });
    }
    out.set(slide, list);
  }
  return out;
}

function restore(snap: TextSnapshot): void {
  for (const [run, sz] of snap.sizes) {
    const rPr = kid(run, NS.a, 'rPr');
    if (sz === null) rPr?.removeAttribute('sz');
    else ensureRunProps(run).setAttribute('sz', sz);
  }
  for (const [paragraph, original] of snap.spacing) {
    const pPr = kid(paragraph, NS.a, 'pPr');
    const current = pPr ? kid(pPr, NS.a, 'lnSpc') : null;
    if (current) remove(current);
    if (original && pPr) insertOrdered(pPr, original, PPR_ORDER);
  }
  const normAutofit = path(snap.body, NS.a, 'bodyPr', 'normAutofit');
  if (normAutofit && snap.autofit) {
    for (const [name, value] of Object.entries(snap.autofit)) if (value !== null) normAutofit.setAttribute(name, value);
  }
}

/** Returns the original slide numbers that were given a comment. */
export function keepTextOnSlide(ctx: Context, snapshots: Map<Slide, TextSnapshot[]>): number[] {
  if (ctx.mode !== 'apply') return [];
  const { slideWidth, slideHeight } = ctx.pkg;
  const flagged: number[] = [];
  for (const slide of ctx.pkg.slides) {
    const kept: TextSnapshot[] = [];
    for (const snap of snapshots.get(slide) ?? []) {
      const box = shapeBox(snap.shape, slide);
      if (!box) continue;
      const noWrap = path(snap.body, NS.a, 'bodyPr')?.getAttribute('wrap') === 'none';
      // Only overflow that the fixes caused counts; text that already ran
      // past its box keeps the room it had.
      const fits = (n: { height: number; widest: number }, cy: number) =>
        n.height <= Math.max(cy, snap.needed) && (!noWrap || n.widest <= Math.max(snap.widest, slideWidth - box.x));
      const now = measure(ctx, slide, snap.shape, snap.body, box.cx);
      if (fits(now, box.cy)) continue;
      // Grow downwards, never past the bottom of the slide.
      const room = slideHeight - box.y;
      if (room > box.cy && fits(now, Math.min(now.height, room))) {
        setShapeBox(snap.shape, { ...box, cy: Math.min(now.height, room) });
        ctx.pkg.touch(slide.path);
        continue;
      }
      // It cannot fit: leave the text as it was and explain instead.
      restore(snap);
      ctx.pkg.touch(slide.path);
      kept.push(snap);
    }
    if (!kept.length) continue;
    flagged.push(slide.number);
    const min = ctx.settings.minimumPointSize;
    for (const snap of kept) {
      const original = Number.isFinite(snap.smallest) ? ` (smallest ${snap.smallest} pt)` : '';
      const where = snap.shape.name ? `"${snap.shape.name}"` : 'this text box';
      addSlideComment(
        ctx.pkg,
        slide,
        `The text in ${where} was left at its original size${original}, because at ${min} pt it would not fit on this slide. For easier reading, use ${ctx.settings.font} at ${min} pt or larger with 1.5 line spacing, and split this content over two or more slides so the text fits comfortably.`,
        ctx.options.commentDate ?? '2026-01-01T00:00:00.000',
      );
    }
    for (const item of ctx.items.filter((i) => i.slide === slide.number && (i.checkId === 'larger-text' || i.checkId === 'line-spacing'))) {
      if (!item.detail.includes('comment on the slide')) item.detail += ' Some text would not fit when larger, so it was left at its original size, with a comment on the slide explaining what to do.';
    }
  }
  return flagged;
}
