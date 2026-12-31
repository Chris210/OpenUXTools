// SPDX-License-Identifier: GPL-3.0-or-later
// Checks that look at text: fonts, size, spacing, alignment, emphasis,
// capitals, lists, language and contrast.

import { NS, PPR_ORDER, SPPR_ORDER, desc, firstDesc, insertOrdered, kid, kids, make, path, plainText, remove, textOf } from './xml.ts';
import type { Element } from './xml.ts';
import { isAddedSlideNumber, isContinuedLabel, paragraphText, runs, shapes, textBodies, wordCount } from './pptx.ts';
import type { ShapeInfo, Slide } from './pptx.ts';
import { BLACK, DARK_TEXT, LIGHT_TEXT, backgroundPainter, bestTextColour, blend, cellFill, paintCell, panelColour, shownFill, contrast, hasInvisibleEdges, isLargeText, levelChain, opacity, resolveColour, rgbToHex, runFont, runStyle, textBackground } from './style.ts';
import type { Fill, RGB } from './style.ts';
import { ensureParagraphProps, ensureRunProps, linkUsesTextColour, setBodyText, setBullet, setFill, setLatinFont, setLineSpacing, setRunColour } from './edit.ts';
import { Context, plural } from './context.ts';
import type { Offer } from './context.ts';
import { backdropOf, boxSetting, wholeShape } from './backdrop.ts';
import type { Backdrop, WordsArea } from './backdrop.ts';
import { isFontChoice } from './catalogue.ts';
import { NARROWEST_WIDTH, averageGlyphWidth, estimateText, inGroup, isMeasuredFont, isUpright, lineHeight, placeOf, setShapeBox, shapeBox, wantedSpacing, withDrawing } from './geometry.ts';
import type { Box } from './geometry.ts';
import { addSlideComment, isAddedSlide } from './review-notes.ts';
import { applyFirstPage, canCopySlide, planSplit, sizeHolder, sizedParts, writeOutSizes, writeOutSpacing } from './split.ts';
import type { SplitPlan } from './split.ts';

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

const runText = (run: Element) => textOf(kid(run, NS.a, 't'));
const isBody = (s: ShapeInfo) => s.role === 'body' || s.role === 'subtitle';
const isTableShape = (s: ShapeInfo) => s.kind === 'graphicFrame';

/**
 * Text boxes whose growth keepTextOnSlide can measure and correct: plain
 * shapes, not in a group (group coordinates are scaled), upright (not
 * rotated or vertical), with a known position. Fixes that make text take more room (larger text, wider line
 * spacing) only change these, so nothing can be pushed off the slide.
 */
const canGrowSafely = (slide: Slide) => (s: ShapeInfo) => s.kind === 'sp' && !inGroup(s.el) && isUpright(s) && shapeBox(s, slide) !== null;

/** First value of a paragraph property found on the paragraph or its inherited styles. */
export function inheritedParagraph(ctx: Context, slide: Slide, shape: ShapeInfo, paragraph: Element, read: (pPr: Element) => string | null): string | null {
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

/**
 * Fonts whose glyphs are symbols or icons rather than letters. Replacing them
 * turns each icon into an empty box or a wrong letter, so they are kept.
 */
const SYMBOL_FONTS = /^(symbol|wingdings( 2| 3)?|webdings|marlett|mt extra|cambria math|segoe ui (symbol|emoji)|apple color emoji|noto (color )?emoji|segoe (mdl2 assets|fluent icons)|zapf ?dingbats( itc)?|itc zapf dingbats|bookshelf symbol 7|ms reference specialty|ms outlook|symbol mt|sf pro icons|font ?awesome.*|fontawesome.*|material (icons|symbols).*|glyphicons.*|ionicons|icomoon|dashicons|octicons|remixicon|bootstrap-icons|feather)$/i;

/** True when every character is in a Private Use Area, where icon fonts keep their icons. */
const ICONS_ONLY = /^[\s\u{E000}-\u{F8FF}\u{F0000}-\u{FFFFD}\u{100000}-\u{10FFFD}]+$/u;
const isIconRun = (latin: Element) => {
  const run = latin.parentNode?.parentNode as Element | null;
  const t = run ? (kid(run, NS.a, 't')?.textContent ?? '') : '';
  return t.trim() !== '' && ICONS_ONLY.test(t);
};

export function checkFont(ctx: Context): void {
  const font = ctx.settings.font;
  // Text already in the chosen font, or in any other font offered in
  // Settings (FONT_CHOICES), is left as it is.
  const keep = (face: string) => face === font || isFontChoice(face);
  const replaceable = (latin: Element) => {
    const face = latin.getAttribute('typeface') ?? '';
    return !keep(face) && !face.startsWith('+') && !SYMBOL_FONTS.test(face) && !!latin.parentNode;
  };
  // Theme fonts (headings and body) apply to the whole deck.
  const parts = ctx.pkg.templateParts();
  const themes = parts.filter((p) => p.kind === 'theme');
  const wrong: Element[] = [];
  for (const theme of themes) {
    for (const which of ['majorFont', 'minorFont']) {
      const latin = path(firstDesc(theme.doc, NS.a, which), NS.a, 'latin');
      if (latin && !keep(latin.getAttribute('typeface') ?? '')) wrong.push(latin);
    }
  }
  // Slide masters and layouts can name a font outright (in their text
  // styles, list styles or placeholder text) instead of following the
  // theme. Every slide that uses them inherits that font, so they are
  // changed too.
  const templates = parts.filter((p) => p.kind === 'master' || p.kind === 'layout');
  const inTemplates = templates.map((part) => ({ part, latins: desc(part.doc, NS.a, 'latin').filter(replaceable) }));
  const templateLatins = inTemplates.flatMap((t) => t.latins);
  if (wrong.length || templateLatins.length) {
    const names = [...new Set([...wrong, ...templateLatins].map((l) => l.getAttribute('typeface')))];
    const where = wrong.length && templateLatins.length ? 'The theme and slide master use' : wrong.length ? 'The theme uses' : 'The slide master uses';
    const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
    if (ctx.report('dyslexia-font', 0, { count: wrong.length + templateLatins.length, severity: 'suggestion', detail: `${where} ${list}. Text that follows them will use ${font}.` })) {
      for (const latin of wrong) {
        latin.setAttribute('typeface', font);
        latin.removeAttribute('panose');
      }
      for (const theme of themes) if (wrong.length) ctx.pkg.touch(theme.path);
      for (const { part, latins } of inTemplates) {
        if (!latins.length) continue;
        for (const latin of latins) setLatinFont(latin.parentNode as Element, font);
        ctx.pkg.touch(part.path);
      }
    }
  }

  for (const slide of ctx.slides()) {
    const targets = desc(slide.doc, NS.a, 'latin').filter((latin) => replaceable(latin) && !isIconRun(latin));
    if (!targets.length) continue;
    const faces = [...new Set(targets.map((t) => t.getAttribute('typeface')))];
    ctx.mark(`dyslexia-font:${slide.number}`, slide, targets);
    if (ctx.report('dyslexia-font', slide.number, { count: targets.length, severity: 'suggestion', detail: `${plural(targets.length, 'text run')} set in ${faces.slice(0, 3).join(', ')}.` })) {
      for (const latin of targets) setLatinFont(latin.parentNode as Element, font);
      ctx.pkg.touch(slide.path);
    }
  }
}

// --- Larger text --------------------------------------------------------------

/** Runs that checkTextSize made larger. */
const enlarged = new WeakSet<Element>();

export function checkTextSize(ctx: Context): void {
  const min = ctx.minimumPoints * 100;
  for (const slide of ctx.slides()) {
    const sizeOf = ({ run, paragraph, shape }: { run: Element; paragraph: Element; shape: ShapeInfo }) =>
      runStyle(run, paragraph, shape, slide, ctx.presentation).sizeHundredths ?? 1800;
    const below = (filter: (s: ShapeInfo) => boolean) =>
      slideRuns(slide, filter).filter((r) => runText(r.run).trim() && !ctx.hiddenText.has(r.run) && sizeOf(r) < min);
    const safe = canGrowSafely(slide);
    const small = below((s) => isBody(s) && safe(s));
    // Tables, grouped text and footers are checked too, but only reported:
    // larger table text grows the rows and can push the table off the slide,
    // grouped text cannot be measured for room, and footers are usually meant
    // to be small. The person decides.
    const inTables = below((s) => isTableShape(s));
    const unmeasured = below((s) => isBody(s) && s.kind === 'sp' && !safe(s));
    const inFooters = below((s) => s.role === 'footer' && !isAddedSlideNumber(s.name));
    if (!small.length && !inTables.length && !unmeasured.length && !inFooters.length) continue;

    const notes: string[] = [];
    if (small.length) {
      const words = wordCount(small.map((s) => runText(s.run)).join(' '));
      notes.push(`Smallest body text is ${Math.min(...small.map(sizeOf)) / 100} pt, below ${min / 100} pt.`);
      if (words > ctx.settings.busySlideWords) notes.push('Check that the text still fits once it is larger.');
    }
    if (inTables.length) notes.push(`Table text is as small as ${Math.min(...inTables.map(sizeOf)) / 100} pt. It is not enlarged automatically because the table could grow off the slide; consider larger text or splitting the table.`);
    if (unmeasured.length) notes.push(`Text in a group, in a rotated or vertical box, or in a box with no known position, is as small as ${Math.min(...unmeasured.map(sizeOf)) / 100} pt. It is not enlarged automatically because there is no safe way to check that it would still fit; make it larger in PowerPoint and check the layout.`);
    if (inFooters.length) notes.push(`Footer text is as small as ${Math.min(...inFooters.map(sizeOf)) / 100} pt. It is not enlarged automatically; check that it is still easy to read.`);
    if (ctx.pkg.scale > 1) notes.push(`These slides are ${Number(ctx.pkg.scale.toFixed(1))} times the standard size, so ${min / 100} pt here looks like ${ctx.settings.minimumPointSize} pt on a standard slide.`);
    ctx.mark(`larger-text:${slide.number}`, slide, [...small, ...inTables, ...unmeasured, ...inFooters].map((r) => r.run));
    if (ctx.report('larger-text', slide.number, {
      count: small.length + inTables.length + unmeasured.length + inFooters.length,
      severity: 'suggestion',
      canFix: small.length > 0,
      changes: small.length,
      detail: notes.join(' '),
    })) {
      for (const { run, paragraph, shape, body } of small) {
        // Text that PowerPoint shrinks to fit is drawn smaller than its
        // stated size. The sizes it is drawn at are written out first, so the
        // text that is already large enough stays as it looks.
        writeOutSizes(body, shape, slide, ctx.presentation);
        const size = Math.max(min, runStyle(run, paragraph, shape, slide, ctx.presentation).sizeToWrite ?? 0);
        ensureRunProps(run).setAttribute('sz', String(size));
        enlarged.add(run);
      }
      if (small.length) ctx.pkg.touch(slide.path);
    }
  }
}

// --- Line spacing ---------------------------------------------------------------

/** What PowerPoint's shrink on overflow takes off the line spacing of a text box, in thousandths of a percent. */
const spacingReduction = (body: Element): number => Number(path(body, NS.a, 'bodyPr', 'normAutofit')?.getAttribute('lnSpcReduction') ?? 0);

/**
 * A paragraph's line spacing as a share of single spacing, which is `em` high.
 * Spacing set in points is compared with the paragraph's largest text.
 * PowerPoint's `reduction` applies only to spacing set as a percentage.
 */
export function lineSpacingOf(ctx: Context, slide: Slide, shape: ShapeInfo, paragraph: Element, em: number, reduction = 0): number {
  const [kind, value] = (inheritedParagraph(ctx, slide, shape, paragraph, (pPr) => {
    const lnSpc = kid(pPr, NS.a, 'lnSpc');
    const set = lnSpc && kids(lnSpc, NS.a)[0];
    const val = set?.getAttribute('val');
    return val ? `${set!.localName}:${val}` : null;
  }) ?? 'spcPct:100000').split(':') as [string, string];
  if (kind !== 'spcPts') return (Number(value) - reduction) / 100000;
  const parts = runs(paragraph);
  const size = Math.max(...(parts.length ? parts : [kid(paragraph, NS.a, 'endParaRPr') ?? paragraph]).map((r) => runStyle(r, paragraph, shape, slide, ctx.presentation).sizeHundredths ?? 1800));
  return Math.round((Number(value) / (size * em)) * 1000) / 1000;
}

export function checkLineSpacing(ctx: Context): void {
  for (const slide of ctx.slides()) {
    // Table cells are left alone: wider spacing makes rows taller and can push
    // the table off the slide.
    const tight = slideParagraphs(slide, (s) => isBody(s) && !isTableShape(s)).filter(({ paragraph, shape, body }) => {
      if (!paragraphText(paragraph).trim()) return false;
      const em = lineEm(ctx, slide, shape, paragraph);
      return lineSpacingOf(ctx, slide, shape, paragraph, em, spacingReduction(body)) < wantedSpacing(em) / 100;
    });
    if (!tight.length) continue;
    const safe = canGrowSafely(slide);
    const fixable = tight.filter(({ shape }) => safe(shape));
    const skipped = tight.length - fixable.length;
    const detail = `${plural(tight.length, 'paragraph')} with line spacing below 1.5.` +
      (skipped ? ` ${skipped === 1 ? '1 is' : `${skipped} are`} in a group, a rotated or vertical box, or a box with no known position, so ${skipped === 1 ? 'it is' : 'they are'} not changed automatically; check ${skipped === 1 ? 'it' : 'them'} in PowerPoint.` : '');
    ctx.mark(`line-spacing:${slide.number}`, slide, tight.map((t) => t.paragraph));
    if (ctx.report('line-spacing', slide.number, { count: tight.length, severity: 'suggestion', canFix: fixable.length > 0, changes: fixable.length, detail })) {
      for (const { paragraph, shape, body } of fixable) {
        // PowerPoint would take the reduction off the new spacing as well.
        writeOutSpacing(body, shape, slide, ctx.presentation);
        setLineSpacing(ensureParagraphProps(paragraph), wantedSpacing(lineEm(ctx, slide, shape, paragraph)));
      }
      ctx.pkg.touch(slide.path);
    }
  }
}

// --- Left-aligned text ------------------------------------------------------------

const JUSTIFIED = ['just', 'dist', 'justLow', 'thaiDist'];

export function checkAlignment(ctx: Context): void {
  for (const slide of ctx.slides()) {
    const justified = slideParagraphs(slide).filter(({ paragraph, shape }) => {
      if (!paragraphText(paragraph).trim()) return false;
      const algn = inheritedParagraph(ctx, slide, shape, paragraph, (pPr) => pPr.getAttribute('algn') || null);
      return algn !== null && JUSTIFIED.includes(algn);
    });
    if (!justified.length) continue;
    ctx.mark(`left-aligned:${slide.number}`, slide, justified.map((j) => j.paragraph));
    if (ctx.report('left-aligned', slide.number, { count: justified.length, severity: 'suggestion', detail: `${plural(justified.length, 'justified paragraph')}.` })) {
      for (const { paragraph, shape } of justified) {
        // Right-to-left text starts at the right.
        const rtl = on(inheritedParagraph(ctx, slide, shape, paragraph, (pPr) => pPr.getAttribute('rtl') || null));
        ensureParagraphProps(paragraph).setAttribute('algn', rtl ? 'r' : 'l');
      }
      ctx.pkg.touch(slide.path);
    }
  }
}

// --- Bold for emphasis --------------------------------------------------------------

const on = (v: string | null) => v === '1' || v === 'true';

export function checkEmphasis(ctx: Context): void {
  for (const slide of ctx.slides()) {
    const targets = slideRuns(slide).filter(({ run }) => {
      const rPr = kid(run, NS.a, 'rPr');
      if (!rPr || !runText(run).trim()) return false;
      const underline = rPr.getAttribute('u');
      const isLink = !!kid(rPr, NS.a, 'hlinkClick');
      return on(rPr.getAttribute('i')) || (!!underline && underline !== 'none' && !isLink);
    });
    if (!targets.length) continue;
    ctx.mark(`bold-emphasis:${slide.number}`, slide, targets.map((t) => t.run));
    if (ctx.report('bold-emphasis', slide.number, { count: targets.length, severity: 'suggestion', detail: `${plural(targets.length, 'text run')} in italics or underlined.` })) {
      for (const { run } of targets) {
        const rPr = kid(run, NS.a, 'rPr')!;
        // Switched off, not just taken away: the template may set them too.
        if (on(rPr.getAttribute('i'))) rPr.setAttribute('i', '0');
        if (rPr.getAttribute('u') && !kid(rPr, NS.a, 'hlinkClick')) rPr.setAttribute('u', 'none');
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
  for (const slide of ctx.slides()) {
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
    ctx.mark(id, slide, [...capsParagraphs, ...capsStyled].map((c) => c.paragraph));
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
  for (const slide of ctx.slides()) {
    const fixable: { tbl: Element; gaps: { cell: Element; text: string }[] }[] = [];
    const unclear: Element[] = [];
    desc(slide.doc, NS.a, 'tbl').forEach((tbl, index) => {
      const tblPr = kid(tbl, NS.a, 'tblPr');
      const firstRow = tblPr?.getAttribute('firstRow');
      if (firstRow === '1' || firstRow === 'true') return;
      const rows = kids(tbl, NS.a, 'tr').map((tr) => kids(tr, NS.a, 'tc'));
      if (rows.length < 2) return;
      const cells = rows[0]!.map((cell, column) => ({ cell, column, text: cellText(cell) })).filter(({ cell }) => !isCovered(cell));
      const others = cells.map((c) => c.text).filter(Boolean);
      const gaps = cells.filter((c) => !c.text).map(({ cell, column }) => ({ cell, column, key: `s${slide.number}:${index}:${column}` }));
      const written = gaps.map(({ cell, key }) => ({ cell, text: plainText(ctx.options.headings?.[key] ?? '').replace(/\s+/g, ' ').trim() }));
      // A person who names every gap says that the row holds headings.
      if (cells.length && (!gaps.length || written.every((g) => g.text))) fixable.push({ tbl, gaps: written });
      else unclear.push(tbl);
      // A first row with no words at all is hardly a row of headings.
      if (others.length) for (const { key, column } of gaps) ctx.headings.push({ key, slide: slide.number, column: column + 1, values: rows.slice(1).map((row) => cellText(row[column])).filter(Boolean).slice(0, 8), others });
    });
    const total = fixable.length + unclear.length;
    if (!total) continue;
    const parts: string[] = [];
    if (fixable.length) parts.push(`${plural(fixable.length, 'table')} with no header row, so screen readers do not announce the column headings. The first row will be marked as the header row.`);
    if (unclear.length) parts.push(`${plural(unclear.length, 'table')} with no header row and an empty cell in the first row. Check whether the first row holds headings and, if so, name every column and turn on Header Row in PowerPoint.`);
    ctx.mark(`table-headers:${slide.number}`, slide, [...fixable.map((f) => f.tbl), ...unclear]);
    if (ctx.report('table-headers', slide.number, { count: total, severity: 'fail', canFix: fixable.length > 0, changes: fixable.length, detail: parts.join(' ') })) {
      for (const { tbl, gaps } of fixable) {
        // Written like the headings beside them.
        const like = desc(kids(tbl, NS.a, 'tr')[0]!, NS.a, 'r').map((run) => kid(run, NS.a, 'rPr')).find(Boolean);
        for (const { cell, text } of gaps) {
          const body = kid(cell, NS.a, 'txBody');
          if (!body) continue;
          setBodyText(body, text, '');
          const rPr = firstDesc(body, NS.a, 'rPr');
          const copy = like?.cloneNode(true) as Element | undefined;
          for (const link of copy ? kids(copy, NS.a).filter((k) => /^hlink/.test(k.localName ?? '')) : []) remove(link);
          if (rPr && copy) rPr.parentNode!.replaceChild(copy, rPr);
        }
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

const isSet = (cell: Element, name: string) => ['1', 'true'].includes(cell.getAttribute(name) ?? '');
/** True for a cell that a merged one lies over. */
const isCovered = (cell: Element) => isSet(cell, 'hMerge') || isSet(cell, 'vMerge');
const cellText = (cell: Element | undefined) => (cell ? desc(cell, NS.a, 'p').map(paragraphText).join(' ').replace(/\s+/g, ' ').trim() : '');

/**
 * Merged cells can lose a screen reader user's place, but may be right as they
 * are, so they are listed, never counted as a failure. A label that covers
 * several rows can be written in each of them instead, if a person chooses it.
 */
export function checkMergedCells(ctx: Context): void {
  for (const slide of ctx.slides()) {
    const labels: { rows: Element[][]; row: number; column: number; span: number }[] = [];
    const headings: string[] = [];
    let others = 0;
    const marked: Element[] = [];
    for (const tbl of desc(slide.doc, NS.a, 'tbl')) {
      const rows = kids(tbl, NS.a, 'tr').map((tr) => kids(tr, NS.a, 'tc'));
      rows.forEach((cells, row) => cells.forEach((cell, column) => {
        const down = Number(cell.getAttribute('rowSpan') ?? 1);
        const across = Number(cell.getAttribute('gridSpan') ?? 1);
        if (isCovered(cell) || (down < 2 && across < 2)) return;
        marked.push(cell);
        const text = cellText(cell);
        if (text && across < 2) labels.push({ rows, row, column, span: down });
        else if (text && down < 2) headings.push(text);
        else others++;
      }));
    }
    if (!marked.length) continue;
    const id = `merged-cells:${slide.number}`;
    const repeat = labels.length > 0 && ctx.took(id);
    const rest = headings.length + others;
    const parts = [`${plural(marked.length, 'merged cell')}. Some screen readers lose their place in tables with merged cells.`];
    if (labels.length) {
      const names = labels.slice(0, 3).map((l) => `“${cellText(l.rows[l.row]![l.column])}”`).join(', ');
      parts.push(repeat ? `Now repeated in each row: ${names}. Check that the table still fits on the slide.` : `${names} ${labels.length === 1 ? 'covers' : 'cover'} several rows. You can repeat ${labels.length === 1 ? 'it' : 'them'} in each row instead.`);
    }
    if (headings.length) parts.push(`${headings.slice(0, 3).map((h) => `“${h}”`).join(', ')} ${headings.length === 1 ? 'covers' : 'cover'} several columns. Make two simpler tables, or put the group’s name in each column heading.`);
    if (others) parts.push('Check that the table can be followed one cell at a time.');
    ctx.mark(id, slide, marked);
    if (!ctx.report('merged-cells', slide.number, {
      count: marked.length,
      severity: 'review',
      canFix: repeat,
      chosen: repeat,
      changes: labels.length,
      ...(rest ? { reviewed: !!ctx.options.reviewed?.includes(id) } : {}),
      ...(labels.length ? { offer: 'repeat' as const } : {}),
      detail: parts.join(' '),
    })) continue;
    for (const { rows, row, column, span } of labels) {
      const label = rows[row]![column]!;
      label.removeAttribute('rowSpan');
      for (const covered of rows.slice(row + 1, row + span).map((cells) => cells[column])) {
        if (!covered) continue;
        const copy = label.cloneNode(true) as Element;
        covered.parentNode!.replaceChild(copy, covered);
      }
    }
    ctx.pkg.touch(slide.path);
  }
}

// --- Headings and lists (typed bullets) ------------------------------------------------

const TYPED_BULLET = /^(\s*)([•◦▪▫‣●○■□–\-*])\s+/u;
/** Dashes and asterisks start other things too, such as a quote's attribution. */
const DASH_BULLET = /^\s*[–\-*]/u;

/** “1.” or “1)”, as typed at the start of a line. */
const TYPED_NUMBER = /^\s*(\d{1,2})([.)])\s+/;

/** Lines next to each other in one text box that count up from any number: at least two. */
function typedNumbers(body: Element): Map<Element, { type: string; startAt: string }> {
  const found = new Map<Element, { type: string; startAt: string }>();
  let list: { paragraph: Element; number: number; mark: string }[] = [];
  const finish = () => {
    if (list.length > 1) for (const { paragraph, mark } of list) found.set(paragraph, { type: mark === ')' ? 'arabicParenR' : 'arabicPeriod', startAt: String(list[0]!.number) });
    list = [];
  };
  for (const paragraph of kids(body, NS.a, 'p')) {
    const match = hasOwnBullet(paragraph) ? null : paragraphText(paragraph).match(TYPED_NUMBER);
    const last = list.at(-1);
    if (last && (!match || Number(match[1]) !== last.number + 1 || match[2] !== last.mark)) finish();
    // A list may start at any number from 1, but not at 0.
    if (match && Number(match[1]) > 0) list.push({ paragraph, number: Number(match[1]), mark: match[2]! });
  }
  finish();
  return found;
}

function hasOwnBullet(paragraph: Element): boolean {
  const pPr = kid(paragraph, NS.a, 'pPr');
  return !!pPr && !!(kid(pPr, NS.a, 'buChar') || kid(pPr, NS.a, 'buAutoNum') || kid(pPr, NS.a, 'buBlip'));
}

/** Removes the typed bullet or number and the space after it, even when split over several runs. */
function removeStart(paragraph: Element, length: number): void {
  for (const run of runs(paragraph)) {
    if (length <= 0) break;
    const t = kid(run, NS.a, 't');
    if (!t) continue;
    const text = t.textContent ?? '';
    const cut = Math.min(length, text.length);
    t.textContent = text.slice(cut);
    length -= cut;
  }
}

export function checkTypedBullets(ctx: Context): void {
  for (const slide of ctx.slides()) {
    const paragraphs = slideParagraphs(slide, (s) => isBody(s) && !isTableShape(s));
    const numbers = new Map([...new Set(paragraphs.map((p) => p.body))].flatMap((body) => [...typedNumbers(body)]));
    const candidates = paragraphs.filter(({ paragraph }) => !hasOwnBullet(paragraph) && TYPED_BULLET.test(paragraphText(paragraph)));
    // A line that starts with a dash or asterisk only counts as a list item
    // when the same text box has at least two of them.
    const dashes = new Map<Element, number>();
    for (const { paragraph, body } of candidates) {
      if (DASH_BULLET.test(paragraphText(paragraph))) dashes.set(body, (dashes.get(body) ?? 0) + 1);
    }
    const targets = candidates.filter(({ paragraph, body }) => !DASH_BULLET.test(paragraphText(paragraph)) || (dashes.get(body) ?? 0) >= 2);
    const count = targets.length + numbers.size;
    if (!count) continue;
    const typed = [targets.length && 'bullets', numbers.size && 'numbers'].filter(Boolean).join(' or ');
    ctx.mark(`headings-lists:${slide.number}`, slide, [...numbers.keys(), ...targets.map((t) => t.paragraph)]);
    if (ctx.report('headings-lists', slide.number, { count, severity: 'fail', detail: `${plural(count, 'list item')} with ${typed} typed as characters, which screen readers do not announce as a list.` })) {
      for (const [paragraph, number] of numbers) {
        removeStart(paragraph, paragraphText(paragraph).match(TYPED_NUMBER)?.[0].length ?? 0);
        setBullet(ensureParagraphProps(paragraph), number);
      }
      for (const { paragraph, shape } of targets) {
        removeStart(paragraph, paragraphText(paragraph).match(TYPED_BULLET)?.[0].length ?? 0);
        const inherited = inheritedParagraph(ctx, slide, shape, paragraph, (pPr) => {
          if (kid(pPr, NS.a, 'buNone')) return 'none';
          if (kid(pPr, NS.a, 'buChar') || kid(pPr, NS.a, 'buAutoNum') || kid(pPr, NS.a, 'buBlip')) return 'bullet';
          return null;
        });
        if (inherited === 'bullet') continue; // the placeholder already shows bullets
        setBullet(ensureParagraphProps(paragraph));
      }
      ctx.pkg.touch(slide.path);
    }
  }
}

// --- Language ----------------------------------------------------------------------------

/**
 * Text the engine wrote is English whatever the deck, so it never decides the
 * deck's language: slide numbers, the slides it added at the start, and the
 * "(continued)" at the end of a title.
 */
const ownRuns = (paragraph: Element): Element[] => runs(paragraph).filter((run) => !isContinuedLabel(run));
const deckRuns = (slide: Slide): TextRun[] =>
  isAddedSlide(slide) ? [] : slideRuns(slide, (shape) => !isAddedSlideNumber(shape.name)).filter(({ run }) => !isContinuedLabel(run));

/**
 * Keeps every language the deck already uses. Text with no language takes
 * the language of the text around it (its paragraph, then its text box, then
 * its slide, the whole deck, then the deck's default text style), but only where that surrounding text uses
 * one language. Where it uses several, nothing is guessed: the slide is
 * listed for review instead. No language is ever imposed from outside the deck.
 */
/**
 * The language the deck itself gives each slide's text, by slide number: the
 * one language its text runs are tagged with, else the one language of the
 * whole deck, else the deck's default text style. '' where none is given or
 * where several are used. Used to choose the language of suggested alt text
 * and titles when the text is too short to detect.
 */
export function slideLanguages(ctx: Context): Record<number, string> {
  const only = (tags: string[]) => {
    const distinct = new Set(tags.filter(Boolean));
    return distinct.size === 1 ? [...distinct][0]! : distinct.size === 0 ? '' : null;
  };
  const langOf = (run: Element) => kid(run, NS.a, 'rPr')?.getAttribute('lang') || '';
  const runsBySlide = ctx.pkg.slides.map(deckRuns);
  const deck = only(runsBySlide.flat().map(({ run }) => langOf(run)));
  const pres = ctx.presentation;
  const defaults = pres ? path(pres.documentElement, NS.p, 'defaultTextStyle') : null;
  const fallback = only(defaults ? kids(defaults, NS.a).map((lvl) => kid(lvl, NS.a, 'defRPr')?.getAttribute('lang') || '') : []);
  const out: Record<number, string> = {};
  ctx.pkg.slides.forEach((slide, index) => {
    const own = only(runsBySlide[index]!.map(({ run }) => langOf(run)));
    // A slide in several languages gets none: the person checks it.
    const lang = own === null ? '' : own || deck || fallback || '';
    out[slide.number] = lang;
  });
  return out;
}

export function checkLanguage(ctx: Context): void {
  const tagsOf = (els: (Element | null | undefined)[]) => els.map((el) => el?.getAttribute('lang') || '').filter(Boolean);
  /** The one language used, '' when none is, or null when there are several. */
  const only = (tags: string[]): string | null => {
    const distinct = new Set(tags);
    return distinct.size === 0 ? '' : distinct.size === 1 ? [...distinct][0]! : null;
  };
  const runsBySlide = ctx.pkg.slides.map(deckRuns);
  const deckTags = runsBySlide.flat().map(({ run }) => kid(run, NS.a, 'rPr')?.getAttribute('lang') || '').filter(Boolean);
  const deckLanguage = only(deckTags);
  // What PowerPoint itself falls back to: the deck's default text style.
  const pres = ctx.presentation;
  const defaults = pres ? path(pres.documentElement, NS.p, 'defaultTextStyle') : null;
  const defaultDefs = defaults ? kids(defaults, NS.a).map((lvl) => kid(lvl, NS.a, 'defRPr')).filter((d): d is Element => !!d) : [];
  const defaultLanguage = only(tagsOf(defaultDefs));
  ctx.pkg.slides.forEach((slide, index) => {
    const all = runsBySlide[index]!;
    const rPr = (run: Element) => kid(run, NS.a, 'rPr');
    const slideLanguage = only(tagsOf(all.map(({ run }) => rPr(run))));
    const resolved: { run: Element; lang: string }[] = [];
    // Runs given the language detected from the slide's text, where nothing
    // in the deck says which language it is.
    const detected: { run: Element; lang: string }[] = [];
    let unresolved = 0;
    for (const { run, paragraph, body } of all) {
      if (rPr(run)?.getAttribute('lang') || !runText(run).trim()) continue;
      const levels = [
        () => only(tagsOf([...ownRuns(paragraph).map(rPr), kid(paragraph, NS.a, 'endParaRPr')])),
        () => only(tagsOf(kids(body, NS.a, 'p').flatMap((p) => ownRuns(p).map(rPr)))),
        () => slideLanguage,
        () => deckLanguage,
        () => defaultLanguage,
      ];
      const hint = ctx.options.languageHints?.[String(slide.number)] ?? '';
      let lang: string | null = '';
      for (const level of levels) {
        lang = level();
        if (lang !== '') break; // found one language, or found several
      }
      if (lang) resolved.push({ run, lang });
      else if (lang === '' && hint) detected.push({ run, lang: hint });
      else unresolved++;
    }
    const count = resolved.length + detected.length + unresolved;
    if (!count) return;
    const languages = [...new Set(resolved.map((r) => r.lang))].join(', ');
    const parts: string[] = [];
    if (resolved.length) parts.push(`${plural(resolved.length, 'text run')} with no language, given the language of the text around it (${languages}).`);
    if (detected.length) parts.push(`${plural(detected.length, 'text run')} with no language anywhere in the presentation, given the language detected from the slide’s text (${detected[0]!.lang}). Check that it is right.`);
    if (unresolved) parts.push(`${plural(unresolved, 'text run')} with no language where the text around it uses ${deckTags.length ? 'several languages' : 'no language'}. Set the language yourself in PowerPoint or Keynote.`);
    const fixable = [...resolved, ...detected];
    const fix = ctx.report('language', slide.number, { count, severity: unresolved || detected.length ? 'review' : 'fail', canFix: fixable.length > 0, changes: fixable.length, detail: parts.join(' ') });
    if (fix && fixable.length) {
      for (const { run, lang } of fixable) ensureRunProps(run).setAttribute('lang', lang);
      ctx.pkg.touch(slide.path);
    }
  });
  // Default language for new text in the deck: set only when the deck uses one language.
  if (deckLanguage) {
    const missing = defaultDefs.filter((def) => !def.getAttribute('lang'));
    if (missing.length && ctx.report('language', 0, { count: 1, severity: 'fail', detail: `The presentation has no default language. It uses only ${deckLanguage}, so that is set as the default.` })) {
      for (const def of missing) def.setAttribute('lang', deckLanguage);
      ctx.pkg.touch('ppt/presentation.xml');
    }
  }
}

// --- Text contrast -------------------------------------------------------------------------

function hyperlinkColour(run: Element, slide: Slide): RGB | null {
  const rPr = kid(run, NS.a, 'rPr');
  const link = kid(rPr, NS.a, 'hlinkClick');
  if (!rPr || !link || linkUsesTextColour(link)) return null;
  const ref = rPr.ownerDocument!.createElementNS(NS.a, 'a:schemeClr');
  ref.setAttribute('val', 'hlink');
  return resolveColour(ref, slide);
}

/** The highlighter colour behind a run, which hides whatever is behind the text box. */
export function highlightOf(run: Element, slide: Slide): Fill | null {
  const highlight = kid(kid(run, NS.a, 'rPr'), NS.a, 'highlight');
  if (!highlight) return null;
  const choice = kids(highlight, NS.a)[0];
  const rgb = resolveColour(choice, slide);
  return rgb && opacity(choice) >= 1 ? { kind: 'solid', rgb } : { kind: 'complex', type: 'highlight' };
}

interface ContrastFailure {
  run: Element;
  shape: ShapeInfo;
  body: Element;
  /** What is behind the words: one plain colour, or every colour of a gradient, pattern or picture. */
  colours: RGB[];
  /** The lowest contrast anywhere behind the words, and the highest. */
  ratio: number;
  highest: number;
  needed: number;
  /** The best colour for the text, its lowest contrast, and whether that is enough. */
  best: RGB;
  bestRatio: number;
  reachable: boolean;
}

const lowestContrast = (colour: RGB, behind: RGB[]) => Math.min(...behind.map((b) => contrast(colour, b)));

/** Contrast aimed for when new text goes on a picture or pattern. Our own choice, see the README. */
const BUSY_CONTRAST = 7;

/** The colour whose lowest contrast is the highest, with dark text and white before pure black. */
function bestOver(colours: RGB[], needed: number): RGB {
  if (colours.length === 1) return bestTextColour(colours[0]!, needed);
  const higher = (a: RGB, b: RGB) => (lowestContrast(b, colours) > lowestContrast(a, colours) ? b : a);
  const best = higher(DARK_TEXT, LIGHT_TEXT);
  return lowestContrast(best, colours) >= needed ? best : higher(best, BLACK);
}

/** Where the words of a text box are, by the estimate used to fit text, and turned with it. */
function wordsArea(ctx: Context, slide: Slide, shape: ShapeInfo, body: Element): WordsArea | null {
  const place = shape.kind === 'sp' && !inGroup(shape.el) ? placeOf(shape, slide) : null;
  const setting = (name: string) => boxSetting(shape, slide, name);
  if (!place || place.flipV || !['horz', null].includes(setting('vert')) || Number(setting('rot') ?? 0) || Number(setting('numCol') ?? 1) > 1) return wholeShape(shape, slide);
  const { box } = place;
  const needs = measure(ctx, slide, shape, body, box.cx, undefined, true);
  const each = kids(body, NS.a, 'p').filter((p) => paragraphText(p).trim());
  const reads = (name: string) => [...new Set(each.map((p) => inheritedParagraph(ctx, slide, shape, p, (pPr) => pPr.getAttribute(name))))];
  const sides = reads('algn');
  const known = sides.length === 1 && !reads('rtl').some((v) => v === '1' || v === 'true') && ['l', 'ctr', 'r', null].includes(sides[0]!);
  const wrapped = setting('wrap') !== 'none';
  const cx = known || !wrapped ? (wrapped ? Math.min(box.cx, needs.widest) : needs.widest) : box.cx;
  const along = (at: 'start' | 'middle' | 'end', room: number) => (at === 'start' ? 0 : at === 'middle' ? room / 2 : room);
  const anchor = setting('anchor');
  return {
    box: {
      x: box.x + along(!known || sides[0] === 'ctr' ? 'middle' : sides[0] === 'r' ? 'end' : 'start', box.cx - cx),
      y: box.y + along(anchor === 'ctr' ? 'middle' : anchor === 'b' ? 'end' : 'start', box.cy - needs.height),
      cx,
      cy: needs.height,
    },
    rot: place.rot,
    about: { x: box.x + box.cx / 2, y: box.y + box.cy / 2 },
  };
}

/**
 * Text on the slide below the contrast the chosen WCAG level needs, against
 * what is really behind it. Text whose background cannot be worked out is
 * added to `unmeasured`, when given, so that it is never passed in silence.
 */
export function contrastFailures(ctx: Context, slide: Slide, unmeasured: TextRun[] = []): ContrastFailure[] {
  return withDrawing(slide, () => findContrastFailures(ctx, slide, unmeasured));
}

/** Remembers the text that is hard to read now, and later says whether any other text has become so. */
export function watchContrast(ctx: Context, slide: Slide): () => boolean {
  const before = new Set(contrastFailures(ctx, slide).map((f) => f.run));
  return () => contrastFailures(ctx, slide).some((f) => !before.has(f.run));
}

function findContrastFailures(ctx: Context, slide: Slide, unmeasured: TextRun[]): ContrastFailure[] {
  const failures: ContrastFailure[] = [];
  const backdrops = new Map<Element, Backdrop | null>();
  /** Every colour behind the words of a text box, worked out once for all its runs. */
  const backdrop = (body: Element, shape: ShapeInfo): Backdrop | null => {
    if (!backdrops.has(body)) {
      const area = wordsArea(ctx, slide, shape, body);
      const own = shape.kind === 'graphicFrame' ? cellFill(body.parentNode as Element, slide) : shownFill(shape, slide);
      backdrops.set(body, area && backdropOf(ctx, area, own, shape, slide));
    }
    return backdrops.get(body)!;
  };
  for (const found of slideRuns(slide)) {
    const { run, paragraph, shape, body } = found;
    if (!runText(run).trim() || ctx.hiddenText.has(run)) continue;
    const highlight = highlightOf(run, slide);
    const background = highlight ?? textBackground(body, shape, slide);
    const behind = background.kind === 'solid' ? { colours: [background.rgb], busy: false } : highlight ? null : backdrop(body, shape);
    const style = runStyle(run, paragraph, shape, slide, ctx.presentation);
    const own = hyperlinkColour(run, slide) ?? style.colour;
    if (!behind || !own) {
      unmeasured.push(found);
      continue;
    }
    const { colours, busy } = behind;
    // See-through text looks like its colour blended with what is behind.
    const ratios = colours.map((rgb) => contrast(style.alpha < 1 ? blend(own, style.alpha, rgb) : own, rgb));
    const ratio = Math.min(...ratios);
    const needed = ctx.contrastNeeded(isLargeText(style, ctx.pkg.scale));
    if (ratio >= needed) continue;
    const best = bestOver(colours, busy ? Math.max(needed, BUSY_CONTRAST) : needed);
    const bestRatio = lowestContrast(best, colours);
    failures.push({ run, shape, body, colours, ratio, highest: Math.max(...ratios), needed, best, bestRatio, reachable: bestRatio >= needed });
  }
  return failures;
}

/**
 * At AAA no text colour reaches 7:1 on a mid-tone, so the panel itself has to
 * change. That can alter brand colours: Automatic leaves this off, and in
 * Review Each Change it waits to be checked. Runs before checkTextContrast,
 * which then gives the text its colour.
 */
export function checkPanelColour(ctx: Context): void {
  for (const slide of ctx.slides()) {
    const stuck = contrastFailures(ctx, slide).filter((f) => !f.reachable && f.colours.length === 1 && !highlightOf(f.run, slide));
    const panels = stuck.filter((f) => backgroundPainter(f.body, f.shape, slide));
    if (!stuck.length) continue;
    const colours = [...new Set(stuck.map((f) => `#${rgbToHex(f.colours[0]!)}`))].join(', ');
    ctx.mark(`panel-colour:${slide.number}`, slide, stuck.map((f) => f.run));
    if (!ctx.report('panel-colour', slide.number, {
      count: stuck.length,
      severity: 'fail',
      canFix: panels.length > 0,
      changes: panels.length,
      detail: `${plural(stuck.length, 'text run')} on a colour (${colours}) where no text colour reaches ${stuck[0]!.needed}:1.` +
        (panels.length < stuck.length ? ' A colour that comes from the template is not changed here; change it in the slide master.' : ''),
    })) continue;
    for (const f of panels) {
      // An earlier run on the same panel may have changed it already.
      const now = textBackground(f.body, f.shape, slide);
      if (now.kind === 'solid') backgroundPainter(f.body, f.shape, slide)?.(panelColour(now.rgb, f.needed));
    }
    ctx.pkg.touch(slide.path);
  }
}

export function checkTextContrast(ctx: Context): void {
  for (const slide of ctx.slides()) {
    const id = `text-contrast:${slide.number}`;
    let unmeasured: TextRun[] = [];
    let failures = contrastFailures(ctx, slide, unmeasured);
    // No text colour stands out on all of these, but a plain panel behind the words helps.
    const boxes = new Map([...failures.filter(isUneven), ...unmeasured.filter(({ run }) => !highlightOf(run, slide))].map((t) => [t.body, t]));
    const panels = [...boxes.values()].filter(({ shape, body }) => (shape.kind === 'sp' ? kid(shape.el, NS.p, 'spPr') : (body.parentNode as Element).localName === 'tc'));
    const offer = panels.length ? ('panel' as const) : undefined;
    if (offer && ctx.took(id)) {
      ctx.mark(id, slide, panels.map((t) => t.body));
      if (ctx.report('text-contrast', slide.number, {
        count: panels.length, severity: 'review', canFix: true, chosen: true, offer,
        detail: `A plain panel is behind the words of ${plural(panels.length, 'text box', 'text boxes')}, because what was there made them hard to read.`,
      })) {
        for (const { shape, body, run } of panels) {
          const paragraph = run.parentNode as Element;
          const colour = runStyle(run, paragraph, shape, slide, ctx.presentation).colour;
          // The panel that suits the text as it is, so its colour can stay.
          const panel = colour && contrast(colour, DARK_TEXT) > contrast(colour, LIGHT_TEXT) ? DARK_TEXT : LIGHT_TEXT;
          if (shape.kind === 'sp') setFill(kid(shape.el, NS.p, 'spPr')!, panel, SPPR_ORDER);
          else paintCell(body.parentNode as Element, panel);
        }
        ctx.pkg.touch(slide.path);
        unmeasured = [];
        failures = contrastFailures(ctx, slide, unmeasured);
      }
    }
    fixContrast(ctx, slide, failures, offer);
    if (unmeasured.length) {
      ctx.mark(id, slide, unmeasured.map((t) => t.run));
      ctx.report('text-contrast', slide.number, {
        count: unmeasured.length,
        severity: 'review',
        canFix: false,
        offer,
        detail: `Contrast not measured for ${plural(unmeasured.length, 'text run')}, because the colour of the text or of what is behind it cannot be worked out (for example a video, a recoloured picture or a table style that is not in the file). Check by eye that ${unmeasured.length === 1 ? 'it is' : 'they are'} easy to read.`,
      });
    }
  }
}

/** True when what is behind the text varies so much that no text colour stands out on all of it. */
const isUneven = (f: ContrastFailure) => f.colours.length > 1 && !f.reachable;

/**
 * Text that no longer fits goes back to its first size, which may be too
 * small to count as large text, so it can need more contrast than it did.
 */
export function recheckContrast(ctx: Context): void {
  if (!ctx.enabled('text-contrast')) return;
  for (const slide of ctx.pkg.slides) {
    if (ctx.options.excluded?.includes(`text-contrast:${slide.number}`)) continue;
    fixContrast(ctx, slide, contrastFailures(ctx, slide).filter((f) => f.reachable));
  }
}

function fixContrast(ctx: Context, slide: Slide, failures: ContrastFailure[], offer?: Offer): void {
  if (!failures.length) return;
  const id = `text-contrast:${slide.number}`;
  const uneven = failures.filter(isUneven);
  const plain = failures.filter((f) => !isUneven(f));
  ctx.mark(id, slide, failures.map((f) => f.run));
  const reviewed = { reviewed: !!ctx.options.reviewed?.includes(id) };
  const change = (toChange: ContrastFailure[]) => {
    for (const { run, best } of toChange) setRunColour(run, best);
    ctx.pkg.touch(slide.path);
  };
  if (plain.length) {
    const lowest = Math.min(...plain.map((f) => f.ratio));
    const reachable = plain.filter((f) => f.reachable);
    const stuck = plain.length - reachable.length;
    // Even where 7:1 is out of reach, text below the AA minimum is brought up to it.
    const toChange = plain.filter((f) => f.reachable || f.ratio < Math.min(4.5, f.bestRatio));
    if (ctx.report('text-contrast', slide.number, {
      count: plain.length,
      severity: 'fail',
      canFix: toChange.length > 0,
      changes: reachable.length,
      ...(stuck ? reviewed : {}),
      detail: `${plural(plain.length, 'text run')} below the required contrast. Lowest ratio ${lowest.toFixed(1)}:1.` +
        (stuck ? ` ${stuck === 1 ? '1 is' : `${stuck} are`} on a colour where no text colour reaches ${plain.find((f) => !f.reachable)!.needed}:1. Make the panel or background lighter or darker.` : ''),
    })) change(toChange);
  }
  if (uneven.length) {
    const better = uneven.filter((f) => f.bestRatio > f.ratio);
    const from = Math.min(...uneven.map((f) => f.ratio)).toFixed(1);
    const to = Math.max(...uneven.map((f) => f.highest)).toFixed(1);
    if (ctx.report('text-contrast', slide.number, {
      count: uneven.length,
      // Certain only when it is too low everywhere behind the words.
      severity: uneven.some((f) => f.highest < f.needed) ? 'fail' : 'review',
      canFix: better.length > 0,
      changes: better.length,
      ...reviewed,
      offer,
      detail: `${plural(uneven.length, 'text run')} on a picture, pattern or gradient, where contrast is from ${from}:1 to ${to}:1 and no text colour reaches ${Math.max(...uneven.map((f) => f.needed))}:1 all over.` +
        `${better.length ? ' The text gets the colour that stands out most.' : ''} Check by eye that ${uneven.length === 1 ? 'it is' : 'they are'} easy to read, or put a plain panel behind the words.`,
    })) change(better);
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
  /** The same, with fonts of unknown width taken as narrow rather than wide. */
  atLeast: { height: number; widest: number; widths: Map<Element, number> };
  sizes: Map<Element, string | null>; // run, line break or paragraph end -> its own sz before any fix
  lines: Map<Element, number>; // paragraph -> height of its lines in em before any fix
  smallest: number; // smallest effective size in points before any fix
  spacing: Map<Element, Element | null>; // paragraph -> its own line spacing before any fix
  autofit: { fontScale: string | null; lnSpcReduction: string | null } | null;
}

/** The space before or after a paragraph, in EMU, from its own or inherited settings. */
export function paragraphGap(ctx: Context, slide: Slide, shape: ShapeInfo, paragraph: Element, which: 'spcBef' | 'spcAft'): number {
  const points = inheritedParagraph(ctx, slide, shape, paragraph, (pPr) => {
    const el = kid(pPr, NS.a, which);
    if (!el) return null;
    const pts = kid(el, NS.a, 'spcPts')?.getAttribute('val');
    if (pts) return `pt:${pts}`;
    const pct = kid(el, NS.a, 'spcPct')?.getAttribute('val');
    return pct ? `pct:${pct}` : null;
  });
  if (!points) return 0;
  const [kind, value] = points.split(':') as [string, string];
  if (kind === 'pt') return (Number(value) / 100) * 12700;
  const size = Math.max(...runs(paragraph).map((r) => (runStyle(r, paragraph, shape, slide, ctx.presentation).sizeHundredths ?? 1800) / 100), 18);
  return (Number(value) / 100000) * size * 1.2 * 12700;
}

/** Height in em of a paragraph's single-spaced lines: that of its tallest font. */
const lineEm = (ctx: Context, slide: Slide, shape: ShapeInfo, paragraph: Element): number =>
  Math.max(0, ...runs(paragraph).map((r) => lineHeight(runFont(r, paragraph, shape, slide, ctx.presentation)))) || 1.2;

export function measure(ctx: Context, slide: Slide, shape: ShapeInfo, body: Element, width: number, unlistedWidth?: number, realLines = false) {
  const sizeOf = (run: Element, paragraph: Element) => (runStyle(run, paragraph, shape, slide, ctx.presentation).sizeHundredths ?? 1800) / 100;
  // PowerPoint's shrink on overflow takes this many percentage points off
  // every paragraph's line spacing, as well as scaling the text.
  const reduction = spacingReduction(body);
  const spacing = (paragraph: Element) =>
    Math.max(0.5, lineSpacingOf(ctx, slide, shape, paragraph, realLines ? lineEm(ctx, slide, shape, paragraph) : 1.2, reduction));
  const gap = (paragraph: Element, which: 'spcBef' | 'spcAft') => paragraphGap(ctx, slide, shape, paragraph, which);
  return estimateText(
    body,
    width,
    sizeOf,
    spacing,
    (run, paragraph) => averageGlyphWidth(runFont(run, paragraph, shape, slide, ctx.presentation), unlistedWidth),
    (paragraph, index) => ({
      indent: Math.max(0, Number(inheritedParagraph(ctx, slide, shape, paragraph, (pPr) => pPr.getAttribute('marL')) ?? 0)),
      // PowerPoint leaves out the space before the first paragraph in a box.
      before: index === 0 ? 0 : gap(paragraph, 'spcBef'),
      after: gap(paragraph, 'spcAft'),
    }),
    realLines ? (paragraph) => lineEm(ctx, slide, shape, paragraph) : undefined,
  );
}

export function snapshotText(ctx: Context): Map<Slide, TextSnapshot[]> {
  const out = new Map<Slide, TextSnapshot[]>();
  for (const slide of ctx.slides()) {
    const list: TextSnapshot[] = [];
    for (const { body, shape } of textBodies(slide.doc)) {
      if (shape.kind !== 'sp' || !isUpright(shape)) continue;
      const box = shapeBox(shape, slide);
      if (!box) continue;
      const sizes = new Map<Element, string | null>();
      const spacing = new Map<Element, Element | null>();
      const lines = new Map<Element, number>();
      let smallest = Infinity;
      for (const paragraph of kids(body, NS.a, 'p')) {
        const lnSpc = path(paragraph, NS.a, 'pPr', 'lnSpc');
        lines.set(paragraph, lineEm(ctx, slide, shape, paragraph));
        spacing.set(paragraph, lnSpc ? (lnSpc.cloneNode(true) as Element) : null);
        for (const part of sizedParts(paragraph)) sizes.set(part, sizeHolder(part)?.getAttribute('sz') ?? null);
        for (const run of runs(paragraph)) {
          if (runText(run).trim()) smallest = Math.min(smallest, (runStyle(run, paragraph, shape, slide, ctx.presentation).sizeHundredths ?? 1800) / 100);
        }
      }
      const normAutofit = path(body, NS.a, 'bodyPr', 'normAutofit');
      const autofit = normAutofit ? { fontScale: normAutofit.getAttribute('fontScale'), lnSpcReduction: normAutofit.getAttribute('lnSpcReduction') } : null;
      const needs = measure(ctx, slide, shape, body, box.cx);
      list.push({ shape, body, box: { ...box }, needed: needs.height, widest: needs.widest, atLeast: measure(ctx, slide, shape, body, box.cx, NARROWEST_WIDTH), sizes, lines, smallest, spacing, autofit });
    }
    out.set(slide, list);
  }
  return out;
}

function restoreSizes(snap: TextSnapshot): void {
  for (const [part, sz] of snap.sizes) {
    if (sz === null) sizeHolder(part)?.removeAttribute('sz');
    else (sizeHolder(part) ?? ensureRunProps(part)).setAttribute('sz', sz);
  }
  restoreAutofit(snap, 'fontScale');
}

/** Puts back PowerPoint's own shrinking: the text scale with the sizes, the reduction with the line spacing. */
function restoreAutofit(snap: TextSnapshot, name: 'fontScale' | 'lnSpcReduction'): void {
  const value = snap.autofit?.[name];
  if (value) path(snap.body, NS.a, 'bodyPr', 'normAutofit')?.setAttribute(name, value);
}

function restoreSpacing(snap: TextSnapshot): void {
  for (const [paragraph, original] of snap.spacing) {
    const pPr = kid(paragraph, NS.a, 'pPr');
    const current = pPr ? kid(pPr, NS.a, 'lnSpc') : null;
    if (current) remove(current);
    if (original && pPr) insertOrdered(pPr, original, PPR_ORDER);
  }
  restoreAutofit(snap, 'lnSpcReduction');
}

/** True when a fix changed the size of any run in this text. */
function wasEnlarged(snap: TextSnapshot): boolean {
  return [...snap.sizes].some(([part, sz]) => (sizeHolder(part)?.getAttribute('sz') ?? null) !== sz);
}

/**
 * Puts the plainer wording a person chose in place of the paragraph it was
 * written for. The paragraph keeps the look of its longest run of text.
 * shortcut: a link in the paragraph is lost and listed to check, keep it when the engine is told which new words it belongs on.
 */
export function replaceWording(ctx: Context): void {
  for (const slide of ctx.pkg.slides) {
    const wording = ctx.options.newWording?.[String(slide.number)];
    if (!wording) continue;
    const chosen = textBodies(slide.doc).flatMap(({ body }) => kids(body, NS.a, 'p')).flatMap((p) => {
      const written = paragraphText(p).trim();
      const words = plainText(Object.hasOwn(wording, written) ? wording[written]! : '').replace(/\s+/g, ' ').trim();
      const [longest] = kids(p, NS.a, 'r').sort((a, b) => runText(b).length - runText(a).length);
      return words && longest ? [{ p, words, longest }] : [];
    });
    if (!chosen.length) continue;
    const lostLink = chosen.some(({ p, longest }) => runs(p).some((run) => run !== longest && path(run, NS.a, 'rPr', 'hlinkClick')));
    const id = `long-sentences:${slide.number}`;
    ctx.mark(id, slide, chosen.map(({ p }) => p));
    if (!ctx.report('long-sentences', slide.number, {
      count: chosen.length, severity: 'suggestion', canFix: true, chosen: true, reviewed: !lostLink || !!ctx.options.reviewed?.includes(id),
      detail: `${plural(chosen.length, 'paragraph')} replaced with the plain-English wording you chose.${lostLink ? ' It had a link, which is gone. Add it again if it is needed.' : ''}`,
    })) continue;
    for (const { p, words, longest } of chosen) {
      for (const part of kids(p, NS.a)) if (part !== longest && ['r', 'br', 'fld'].includes(part.localName!)) remove(part);
      kid(longest, NS.a, 't')!.textContent = words;
    }
    ctx.pkg.touch(slide.path);
  }
}

/** How many pieces of text a fix made larger, and how many paragraphs to the line spacing wanted. */
function changesLeft(snap: TextSnapshot): { sizes: number; spacing: number } {
  const lnSpc = (el: Element | null | undefined) => path(el, NS.a, 'spcPct')?.getAttribute('val') ?? null;
  return {
    sizes: wasEnlarged(snap) ? [...snap.sizes].filter(([part, sz]) => enlarged.has(part) && (sizeHolder(part)?.getAttribute('sz') ?? null) !== sz).length : 0,
    spacing: spacingChanged(snap) ? [...snap.spacing].filter(([p, original]) => paragraphText(p).trim() && ['150000', '100000'].includes(lnSpc(path(p, NS.a, 'pPr', 'lnSpc')) ?? '') && lnSpc(path(p, NS.a, 'pPr', 'lnSpc')) !== lnSpc(original)).length : 0,
  };
}

/** True when a fix changed the line spacing of any paragraph in this text. */
function spacingChanged(snap: TextSnapshot): boolean {
  const value = (lnSpc: Element | null | undefined) => (lnSpc ? `${kids(lnSpc, NS.a).map((k) => `${k.localName}=${k.getAttribute('val')}`).join()}` : '');
  return [...snap.spacing].some(([paragraph, original]) => value(path(paragraph, NS.a, 'pPr', 'lnSpc')) !== value(original));
}

/** Space kept clear at the bottom of the slide when text grows or is split, in EMU (0.25 inch). */
const BOTTOM_MARGIN = 228600;

/**
 * Lists that a reader sees as one row of columns: upright body text boxes
 * with two or more paragraphs, level at the top (within 2% of the slide's
 * height) and not overlapping from left to right.
 */
function sideBySide(snaps: TextSnapshot[], slide: Slide, slideHeight: number): { snap: TextSnapshot; box: Box }[][] {
  const lists = snaps.flatMap((snap) => {
    const box = shapeBox(snap.shape, slide);
    const written = kids(snap.body, NS.a, 'p').filter((p) => paragraphText(p).trim()).length;
    return box && snap.shape.role === 'body' && written > 1 ? [{ snap, box }] : [];
  });
  const rows: { snap: TextSnapshot; box: Box }[][] = [];
  for (const list of lists) {
    const row = rows.find((r) => r.every(({ box }) =>
      Math.abs(box.y - list.box.y) <= slideHeight * 0.02 && (box.x + box.cx <= list.box.x || list.box.x + list.box.cx <= box.x)));
    if (row) row.push(list);
    else rows.push([list]);
  }
  return rows.filter((r) => r.length > 1);
}

/** Extra width allowed for list items whose letters are wider than average, such as "Secondary Navigation". */
const WIDTH_CAUTION = 1.1;

/**
 * Lists side by side stay level only while their items take the same number
 * of lines. Where the fixes made an item wider, so that it may now wrap, the
 * text box is widened into the empty space to its right, by at most half of
 * it, so the columns still read as separate. Nothing visible moves: only
 * left-aligned text in boxes with no fill or outline is widened.
 */
function widenColumns(ctx: Context, slide: Slide, row: { snap: TextSnapshot; box: Box }[]): void {
  const around = [slide.doc, slide.layout, slide.master].flatMap((doc) => doc ?
    shapes(doc, { intoGroups: false }).filter((s) => doc === slide.doc || !s.placeholder).map((s) => ({ el: s.el, box: shapeBox(s, slide) })) : []);
  for (const column of row) {
    const { snap, box } = column;
    const right = box.x + box.cx;
    const now = measure(ctx, slide, snap.shape, snap.body, box.cx, NARROWEST_WIDTH).widths;
    // Items that fitted on one line and are wider than they were.
    const grown = [...now].filter(([p, width]) => {
      const was = snap.atLeast.widths.get(p);
      return was !== undefined && was <= box.cx && width > was;
    }).map(([, width]) => width);
    if (!grown.some((width) => width * WIDTH_CAUTION > box.cx)) continue;
    const leftAligned = [...now.keys()].every((p) => {
      const read = (name: string) => inheritedParagraph(ctx, slide, snap.shape, p, (pPr) => pPr.getAttribute(name) || null);
      return ['l', null].includes(read('algn')) && !on(read('rtl'));
    });
    if (!leftAligned || path(snap.body, NS.a, 'bodyPr')?.getAttribute('wrap') === 'none' || !hasInvisibleEdges(snap.shape, slide)) continue;
    // The empty space ends at the next shape, at the edge of a panel the
    // list sits on, or at the edge of the slide.
    let limit = ctx.pkg.slideWidth;
    for (const { el, box: other } of around) {
      if (!other || el === snap.shape.el || other.y >= box.y + box.cy || other.y + other.cy <= box.y) continue;
      if (other.x >= right) limit = Math.min(limit, other.x);
      else if (other.x + other.cx >= right) limit = Math.min(limit, other.x + other.cx);
    }
    const widest = right + (limit - right) / 2 - box.x;
    // An item too long even for that wraps whatever is done.
    const wanted = Math.max(0, ...grown.filter((width) => width <= widest).map((width) => width * WIDTH_CAUTION));
    const cx = Math.min(widest, wanted);
    if (cx <= box.cx) continue;
    column.box = { ...box, cx };
    setShapeBox(snap.shape, column.box);
    ctx.pkg.touch(slide.path);
  }
}

/**
 * A font with taller lines moves every item of a list down a little more than
 * the last. Where that brings lists side by side close to the bottom of the
 * slide, the extra line height is taken out of the space between the items of
 * all of them, so items keep the step they had and stay level. At least half
 * of each space is kept.
 */
function keepSteps(ctx: Context, slide: Slide, row: { snap: TextSnapshot; box: Box }[]): void {
  const { slideHeight } = ctx.pkg;
  // The same share of the height as BOTTOM_MARGIN on a 7.5 inch slide, so
  // that decks set up at a larger size keep a margin that looks the same.
  const lowest = slideHeight * (1 - BOTTOM_MARGIN / 6858000);
  // Larger text and wider spacing are meant to take more room.
  if (row.some(({ snap }) => wasEnlarged(snap) || spacingChanged(snap))) return;
  const tooLow = row.some(({ snap, box }) => box.y + measure(ctx, slide, snap.shape, snap.body, box.cx, undefined, true).height > lowest);
  if (!tooLow) return;
  for (const { snap } of row) {
    kids(snap.body, NS.a, 'p').forEach((paragraph, index) => {
      const taller = lineEm(ctx, slide, snap.shape, paragraph) - (snap.lines.get(paragraph) ?? Infinity);
      const gap = paragraphGap(ctx, slide, snap.shape, paragraph, 'spcBef');
      if (index === 0 || taller <= 0 || gap <= 0) return;
      const size = Math.max(0, ...runs(paragraph).map((r) => (runStyle(r, paragraph, snap.shape, slide, ctx.presentation).sizeHundredths ?? 1800) / 100));
      const less = Math.max(gap / 2, gap - taller * size * 12700);
      const pPr = ensureParagraphProps(paragraph);
      const own = kid(pPr, NS.a, 'spcBef');
      if (own) remove(own);
      const spcBef = make(slide.doc, NS.a, 'a:spcBef');
      spcBef.appendChild(make(slide.doc, NS.a, 'a:spcPts', { val: String(Math.round((less / 12700) * 100)) }));
      insertOrdered(pPr, spcBef, PPR_ORDER);
      ctx.pkg.touch(slide.path);
    });
  }
}

/**
 * Returns the original slide numbers that were given a comment. When `plans`
 * is given, a list that would run below the slide is split instead: the
 * first level 1 bullet that does not fit, and everything after it, is kept
 * for new slides (see split.ts), and its plan is added to `plans`.
 */
export function keepTextOnSlide(ctx: Context, snapshots: Map<Slide, TextSnapshot[]>, plans?: SplitPlan[]): number[] {
  if (ctx.mode !== 'apply') return [];
  const { slideWidth, slideHeight } = ctx.pkg;
  const flagged: number[] = [];
  for (const slide of ctx.slides()) {
    let splitHere = false;
    // What each text that could not fit still keeps: its 1.5 line spacing
    // (only the larger size was given back), its size (it was never
    // enlarged; only the line spacing was given back), or neither. Matched
    // text gave back its spacing because of a list beside it.
    const kept: { snap: TextSnapshot; kept: 'spacing' | 'size' | 'nothing' | 'font' | 'matched' | 'original' }[] = [];
    /** What the comment can truthfully say about the line spacing of text that gave back its larger size. */
    const afterSizes = (snap: TextSnapshot) => {
      if (matched.has(snap)) return 'nothing';
      const wide = kids(snap.body, NS.a, 'p').filter((p) => paragraphText(p).trim()).every((p) =>
        Number(inheritedParagraph(ctx, slide, snap.shape, p, (pPr) => path(pPr, NS.a, 'lnSpc', 'spcPct')?.getAttribute('val') ?? null) ?? 0) - spacingReduction(snap.body) >= 150000);
      return wide ? 'spacing' : 'original';
    };
    const obstacles = [slide.doc, slide.layout, slide.master].flatMap(doc => doc ?
      shapes(doc, { intoGroups: false }).filter(s => (doc === slide.doc || !s.placeholder) && (s.kind !== 'sp' || s.role === 'footer' || desc(s.el, NS.a, 't').length || desc(s.el, NS.a, 'blip').length))
        .map(s => ({ el: s.el, box: shapeBox(s, slide) })) : []);
    // The room a text box has, and whether text of a given size fits in it.
    const roomFor = (snap: TextSnapshot, box: Box) => {
      const noWrap = path(snap.body, NS.a, 'bodyPr')?.getAttribute('wrap') === 'none';
      // Limit growth even inside oversized text boxes crossing a logo or footer.
      let room = slideHeight - box.y;
      let width = slideWidth - box.x;
      for (const { el, box: other } of obstacles) {
        if (!other || el === snap.shape.el) continue;
        if (other.y > box.y && other.x < box.x + box.cx && other.x + other.cx > box.x)
          room = Math.min(room, other.y - box.y - 50800);
        if (other.x > box.x && other.y < box.y + box.cy && other.y + other.cy > box.y)
          width = Math.min(width, other.x - box.x - 50800);
      }
      // Keep a margin at the bottom of the slide, unless the box already
      // reaches into it.
      room = Math.min(room, Math.max(slideHeight - BOTTOM_MARGIN - box.y, box.cy));
      // Only overflow that the fixes caused counts; text that already ran
      // past its box keeps the room it had. When the old font's width is not
      // known but the new one's is, the old text is measured as narrow:
      // guessing wide made it look as if it had already run over, so new
      // text was let run off the slide ("Account Information" on slide 5 of
      // Chris's Common UI Elements deck, 23 December 2026).
      const measured = kids(snap.body, NS.a, 'p').every((p) => runs(p).every((r) => isMeasuredFont(runFont(r, p, snap.shape, slide, ctx.presentation))));
      const before = measured ? snap.atLeast : { height: snap.needed, widest: snap.widest };
      const fits = (n: { height: number; widest: number }, cy: number) =>
        n.height <= Math.max(Math.min(cy, room), before.height) && (!noWrap || n.widest <= Math.max(before.widest, width));
      return { room, fits };
    };
    // Lists side by side always share the same line spacing: where one of
    // them has no room for 1.5, none of them keeps it (23 December 2026).
    const matched = new Set<TextSnapshot>();
    const enlargedBefore = (snapshots.get(slide) ?? []).filter(wasEnlarged);
    const spacedBefore = (snapshots.get(slide) ?? []).filter(spacingChanged);
    for (const row of sideBySide(snapshots.get(slide) ?? [], slide, slideHeight)) {
      widenColumns(ctx, slide, row);
      const tooTall = row.some(({ snap, box }) => {
        const { room, fits } = roomFor(snap, box);
        const needs = measure(ctx, slide, snap.shape, snap.body, box.cx);
        return spacingChanged(snap) && !fits(needs, Math.max(box.cy, Math.min(needs.height, room)));
      });
      if (tooTall) {
        for (const { snap } of row) if (spacingChanged(snap)) { restoreSpacing(snap); matched.add(snap); }
        ctx.pkg.touch(slide.path);
      }
      keepSteps(ctx, slide, row);
    }
    for (const snap of snapshots.get(slide) ?? []) {
      const box = shapeBox(snap.shape, slide);
      if (!box) continue;
      const { room, fits } = roomFor(snap, box);
      const now = measure(ctx, slide, snap.shape, snap.body, box.cx);
      if (fits(now, box.cy)) continue;
      // Grow downwards, never past the bottom of the slide.

      if (room > box.cy && fits(now, Math.min(now.height, room))) {
        setShapeBox(snap.shape, { ...box, cy: Math.min(now.height, room) });
        ctx.pkg.touch(slide.path);
        continue;
      }
      // Chris's rule (2026-12-17): where text would run below the slide,
      // the level 1 bullet that runs over, with everything after it, moves
      // to a new slide, so the text keeps its accessible size and spacing.
      if (plans && !splitHere && snap.shape.role === 'body' && snap.shape.placeholder && canCopySlide(slide)) {
        const plan = planSplit(snap.body, room, (body) => measure(ctx, slide, snap.shape, body, box.cx).height);
        if (plan) {
          const split = { slide, shape: snap.shape, box, ...plan };
          applyFirstPage(split);
          plans.push(split);
          splitHere = true;
          ctx.pkg.touch(slide.path);
          const note = ` Text that would have run below the slide was moved onto ${plan.pages.length === 2 ? 'a new slide' : `${plan.pages.length - 1} new slides`} after it, from the first level 1 bullet that did not fit.`;
          const item = ctx.items.find((i) => i.slide === slide.number && ['larger-text', 'line-spacing'].includes(i.checkId) && (i.status === 'fixed' || i.status === 'needs-review'))
            ?? ctx.items.find((i) => i.checkId === 'dyslexia-font' && (i.slide === slide.number || i.slide === 0));
          if (item && !item.detail.includes(note)) item.detail += note;
          continue;
        }
      }
      // Text that no fix made larger or more widely spaced (it grew with a
      // wider font or a longer title) has nothing to give back. Titles are
      // left to PowerPoint's own shrinking; other text gets a comment.
      if (!wasEnlarged(snap) && !spacingChanged(snap)) {
        if (snap.shape.role !== 'title') { kept.push({ snap, kept: 'font' }); ctx.pkg.touch(slide.path); }
        continue;
      }
      // It cannot fit. Give back the larger sizes first and keep the 1.5
      // line spacing if the text then fits; otherwise give back the line
      // spacing too. Explain on the slide either way.
      ctx.pkg.touch(slide.path);
      if (wasEnlarged(snap)) {
        restoreSizes(snap);
        const smaller = measure(ctx, slide, snap.shape, snap.body, box.cx);
        if (fits(smaller, box.cy)) {
          kept.push({ snap, kept: afterSizes(snap) });
          continue;
        }
        if (room > box.cy && fits(smaller, Math.min(smaller.height, room))) {
          setShapeBox(snap.shape, { ...box, cy: Math.min(smaller.height, room) });
          kept.push({ snap, kept: afterSizes(snap) });
          continue;
        }
        const spaced = spacingChanged(snap);
        restoreSpacing(snap);
        kept.push({ snap, kept: spaced ? 'nothing' : afterSizes(snap) });
      } else {
        restoreSpacing(snap);
        kept.push({ snap, kept: 'size' });
      }
    }
    for (const snap of matched) if (!kept.some((k) => k.snap === snap)) kept.push({ snap, kept: 'matched' });
    if (!kept.length) continue;
    flagged.push(slide.number);
    const min = ctx.minimumPoints;
    for (const { snap, kept: what } of kept) {
      const original = Number.isFinite(snap.smallest) ? ` (smallest ${snap.smallest} pt)` : '';
      const where = snap.shape.name ? `"${snap.shape.name}"` : 'this text box';
      const text = what === 'font'
        ? `The text in ${where} may run below this slide in the new font. For easier reading, split this content over two or more slides so the text fits comfortably.`
        : what === 'matched'
        ? `The text in ${where} keeps its original line spacing. Lists side by side share the same spacing, and with 1.5 line spacing they would not all fit on this slide. For easier reading, use 1.5 line spacing and split this content over two or more slides.`
        : what === 'size'
        ? `The text in ${where} keeps its original line spacing, because with 1.5 line spacing it would not fit on this slide. For easier reading, use 1.5 line spacing and split this content over two or more slides so the text fits comfortably.`
        : what === 'original'
          ? `The text in ${where} was left at its original size${original}, because at ${min} pt it would not fit on this slide. For easier reading, use ${ctx.settings.font} at ${min} pt or larger, and split this content over two or more slides so the text fits comfortably.`
        : what === 'spacing'
          ? `The text in ${where} was left at its original size${original}, because at ${min} pt it would not fit on this slide. It now has 1.5 line spacing. For easier reading, use ${ctx.settings.font} at ${min} pt or larger, and split this content over two or more slides so the text fits comfortably.`
          : `The text in ${where} was left at its original size${original} and line spacing, because at ${min} pt it would not fit on this slide, and with 1.5 line spacing it would not fit either. For easier reading, use ${ctx.settings.font} at ${min} pt or larger with 1.5 line spacing, and split this content over two or more slides so the text fits comfortably.`;
      addSlideComment(ctx.pkg, slide, text, ctx.options.commentDate ?? '2026-01-01T00:00:00.000');
    }
    // The entries for this slide count only what is still changed.
    for (const [checkId, before, kind] of [['larger-text', enlargedBefore, 'sizes'], ['line-spacing', spacedBefore, 'spacing']] as const) {
      const item = ctx.items.find((i) => i.slide === slide.number && i.checkId === checkId);
      const gaveBack = before.some((snap) => !(kind === 'sizes' ? wasEnlarged(snap) : spacingChanged(snap)));
      if (!item || !item.changed || !gaveBack) continue;
      if (!item.detail.includes('comment on the slide')) item.detail += ' Some text would not fit with this change, so that text was left as it was, with a comment on the slide explaining what to do.';
      item.changed = (snapshots.get(slide) ?? []).reduce((n, snap) => n + changesLeft(snap)[kind], 0);
      // When every change of this kind on the slide was given back, the item
      // is listed for the person instead.
      if (!item.changed) ctx.flag(item);
    }
  }
  return flagged;
}
