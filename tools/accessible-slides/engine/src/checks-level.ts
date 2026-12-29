// SPDX-License-Identifier: GPL-3.0-or-later
// Checks that depend on the WCAG level chosen in Settings: alternatives for
// video and sound, pictures of text, the size of buttons, line length,
// abbreviations and reading level. W3C's guidance on documents (WCAG2ICT)
// does not cover level AAA, so how those criteria apply to slides is our reading.

import { NS, desc, kid, kids, path } from './xml.ts';
import type { Element } from './xml.ts';
import { paragraphText, runs, shapes, textBodies, wordCount } from './pptx.ts';
import type { ShapeInfo } from './pptx.ts';
import { runFont, runStyle } from './style.ts';
import { Context, plural } from './context.ts';
import { readingLimit } from './catalogue.ts';
import { averageGlyphWidth, drawnBox, setShapeBox, shapeBox } from './geometry.ts';
import type { Box } from './geometry.ts';
import { markText, ownSlides, sentences, slideParagraphs } from './checks-calm.ts';
import { inheritedParagraph, paragraphGap, slideLanguages } from './checks-text.ts';
import { slideImages } from './checks-slide.ts';

const EMU_PER_POINT = 12700;
/** A CSS pixel is 1/96 inch. A slide grows and shrinks with the screen, so on slides this is an approximation. */
const EMU_PER_PIXEL = 9525;

// --- Video and sound ------------------------------------------------------------------

export function checkMediaAlternatives(ctx: Context): void {
  const level = ctx.settings.wcagLevel;
  for (const slide of ownSlides(ctx)) {
    const media = ['videoFile', 'audioFile'].map((name) => desc(slide.doc, NS.a, name));
    const [videos, sounds] = media.map((found) => found.length) as [number, number];
    if (!videos && !sounds) continue;
    const asks = [
      sounds ? `${plural(sounds, 'sound')}: check for a transcript${level === 'AAA' ? ', and that any speech has little or no background sound' : ''}.` : '',
      videos ? `${plural(videos, 'video')}: check for ${{
        A: 'a transcript or an audio description',
        AA: 'an audio description of what is only shown',
        AAA: 'a full text version, an audio description (with pauses long enough for it) and sign language',
      }[level]}.` : '',
    ].filter(Boolean);
    ctx.mark(`media-alternatives:${slide.number}`, slide, media.flat());
    ctx.report('media-alternatives', slide.number, { count: videos + sounds, severity: 'review', canFix: false, detail: asks.join(' ') });
  }
}

// --- Pictures of text -------------------------------------------------------------------

/** Fewer words than this are likely to be a logo or a label. */
const PICTURE_WORDS = 5;

/** Uses the words the Mac read in each picture. Without them (no Vision), nothing is listed. */
export function checkTextPictures(ctx: Context): void {
  const read = ctx.options.pictureText;
  if (!read) return;
  for (const slide of ownSlides(ctx)) {
    const found = slideImages(ctx, slide)
      .filter(({ info: i }) => i.kind === 'picture' && !i.decorative && i.mediaPath)
      .map(({ info, shape }) => ({ el: shape.el, text: (read[info.mediaPath!] ?? '').replace(/\s+/g, ' ').trim() }))
      .filter(({ text }) => wordCount(text) >= PICTURE_WORDS);
    if (!found.length) continue;
    const examples = found.slice(0, 2).map(({ text: t }) => `“${t.length > 60 ? `${t.slice(0, 60).trimEnd()}…` : t}”`).join(', ');
    ctx.mark(`text-pictures:${slide.number}`, slide, found.map((f) => f.el));
    ctx.report('text-pictures', slide.number, {
      count: found.length,
      severity: 'review',
      canFix: false,
      detail: `${plural(found.length, 'picture')} with words in ${found.length === 1 ? 'it' : 'them'}: ${examples}. Use real text on the slide unless the picture is needed as it is, such as a logo.`,
    });
  }
}

// --- Size of buttons and linked shapes ----------------------------------------------------

const right = (b: Box) => b.x + b.cx;
const bottom = (b: Box) => b.y + b.cy;
const centre = (b: Box) => ({ x: b.x + b.cx / 2, y: b.y + b.cy / 2 });
const overlaps = (a: Box, b: Box) => a.x < right(b) && b.x < right(a) && a.y < bottom(b) && b.y < bottom(a);

/** AA allows a small target when a 24 pixel circle around its middle touches no other target, or the circle of another small one. */
function wellSpaced(target: Box, others: Box[], least: number): boolean {
  const c = centre(target);
  return others.every((o) => {
    const toBox = Math.hypot(c.x - Math.min(Math.max(c.x, o.x), right(o)), c.y - Math.min(Math.max(c.y, o.y), bottom(o)));
    const small = o.cx < least || o.cy < least;
    const d = centre(o);
    return toBox >= least / 2 && (!small || Math.hypot(c.x - d.x, c.y - d.y) >= least);
  });
}

export function checkTargetSize(ctx: Context): void {
  const enhanced = ctx.settings.wcagLevel === 'AAA';
  const pixels = enhanced ? 44 : 24;
  const least = pixels * EMU_PER_PIXEL;
  const slideBox = { x: 0, y: 0, cx: ctx.pkg.slideWidth, cy: ctx.pkg.slideHeight };
  for (const slide of ownSlides(ctx)) {
    const all = shapes(slide.doc).map((shape) => ({ shape, box: drawnBox(shape, slide) }));
    const targets = all.filter((t): t is { shape: ShapeInfo; box: NonNullable<typeof t.box> } => !!t.box && !!kid(t.shape.cNvPr, NS.a, 'hlinkClick'));
    // A video or sound has a link of its own that only plays it.
    const small = targets.filter(({ shape, box }) =>
      (box.cx < least || box.cy < least) && !/^ppaction:\/\/media/.test(kid(shape.cNvPr, NS.a, 'hlinkClick')!.getAttribute('action') ?? '') &&
      (enhanced || !wellSpaced(box, targets.filter((t) => t.shape !== shape).map((t) => t.box), least)));
    if (!small.length) continue;
    const placed = new Map<ShapeInfo, Box>(all.flatMap(({ shape, box }) => (box ? [[shape, box] as [ShapeInfo, Box]] : [])));
    const bigger = small.flatMap(({ shape }) => {
      const box = shapeBox(shape, slide); // null inside a group, whose coordinates are scaled
      if (!box || !box.cx || !box.cy || (shape.kind !== 'sp' && shape.kind !== 'pic')) return [];
      // Pictures keep their proportions. Shapes only grow the side that is short.
      const scale = shape.kind === 'pic' ? Math.max(1, least / box.cx, least / box.cy) : 1;
      const cx = Math.max(least, box.cx * scale);
      const cy = Math.max(least, box.cy * scale);
      const grown = {
        x: Math.min(Math.max(0, box.x - (cx - box.cx) / 2), slideBox.cx - cx),
        y: Math.min(Math.max(0, box.y - (cy - box.cy) / 2), slideBox.cy - cy),
        cx, cy,
      };
      // Room means it covers nothing it did not cover before.
      if ([...placed].some(([other, b]) => other !== shape && overlaps(grown, b) && !overlaps(box, b))) return [];
      placed.set(shape, grown);
      return [{ shape, grown }];
    });
    const left = small.length - bigger.length;
    ctx.mark(`target-size:${slide.number}`, slide, small.map((t) => t.shape.el));
    if (!ctx.report('target-size', slide.number, {
      count: small.length,
      severity: 'fail',
      canFix: bigger.length > 0,
      changes: bigger.length,
      ...(left ? { reviewed: !!ctx.options.reviewed?.includes(`target-size:${slide.number}`) } : {}),
      detail: `${plural(small.length, 'button or linked shape', 'buttons or linked shapes')} smaller than ${pixels} by ${pixels} pixels at the slide’s own size.` +
        (left ? ` ${left === 1 ? '1 has' : `${left} have`} no room to grow or ${left === 1 ? 'is' : 'are'} in a group, so enlarge ${left === 1 ? 'it' : 'them'} yourself.` : ''),
    })) continue;
    for (const { shape, grown } of bigger) setShapeBox(shape, grown);
    ctx.pkg.touch(slide.path);
  }
}

// --- Line length and paragraph gaps ---------------------------------------------------------

const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu;

export function checkLineLength(ctx: Context): void {
  for (const slide of ownSlides(ctx)) {
    const found: Element[] = [];
    let long = 0;
    let close = 0;
    for (const { body, shape } of textBodies(slide.doc)) {
      const box = shape.kind === 'sp' && shape.role !== 'footer' ? shapeBox(shape, slide) : null;
      if (!box) continue;
      const bodyPr = kid(body, NS.a, 'bodyPr');
      const inset = (side: string) => Number(bodyPr?.getAttribute(side) ?? 91440);
      const columns = Math.max(1, Number(bodyPr?.getAttribute('numCol') ?? 1));
      const room = (box.cx - inset('lIns') - inset('rIns')) / columns;
      let previous: { el: Element; block: boolean } | null = null;
      for (const el of kids(body, NS.a, 'p')) {
        const text = paragraphText(el);
        const first = runs(el)[0];
        if (!text.trim() || !first) { previous = null; continue; }
        const eastAsian = (text.match(CJK)?.length ?? 0) > text.length / 2;
        const limit = eastAsian ? 40 : 80;
        const size = ((runStyle(first, el, shape, slide, ctx.presentation).sizeHundredths ?? 1800) / 100) * EMU_PER_POINT;
        const glyph = eastAsian ? 1 : averageGlyphWidth(runFont(first, el, shape, slide, ctx.presentation));
        const indent = Number(inheritedParagraph(ctx, slide, shape, el, (p) => p.getAttribute('marL')) ?? 0);
        const fits = bodyPr?.getAttribute('wrap') === 'none' ? Infinity : (room - indent) / (size * glyph);
        const longest = Math.max(...text.split(/[\n\v]/).map((line) => line.trim().length));
        if (Math.min(longest, fits) > limit) { long++; found.push(el); }
        // Only blocks of text: more than one line, and not a list item.
        const bullet = inheritedParagraph(ctx, slide, shape, el, (p) => (kid(p, NS.a, 'buNone') ? 'no' : ['buChar', 'buAutoNum', 'buBlip'].some((b) => kid(p, NS.a, b)) ? 'yes' : null));
        const block = bullet !== 'yes' && longest > fits;
        if (block && previous?.block) {
          const spacing = Number(inheritedParagraph(ctx, slide, shape, el, (p) => path(p, NS.a, 'lnSpc', 'spcPct')?.getAttribute('val') ?? null) ?? 100000) / 100000;
          const gap = paragraphGap(ctx, slide, shape, previous.el, 'spcAft') + paragraphGap(ctx, slide, shape, el, 'spcBef');
          // From one paragraph to the next, at least 1.5 times the distance from line to line.
          if (gap < 0.5 * spacing * 1.2 * size * 0.99) { close++; found.push(el); }
        }
        previous = { el, block };
      }
    }
    if (!long && !close) continue;
    ctx.mark(`line-length:${slide.number}`, slide, found);
    ctx.report('line-length', slide.number, {
      count: long + close,
      severity: 'fail',
      canFix: false,
      detail: [
        long ? `${plural(long, 'paragraph')} with lines longer than 80 characters (40 in Chinese, Japanese and Korean). Make the text box narrower or the text larger.` : '',
        close ? `${plural(close, 'paragraph')} too close to the one before. Add space between paragraphs, at least half the line spacing.` : '',
      ].filter(Boolean).join(' '),
    });
  }
}

// --- Abbreviations ----------------------------------------------------------------------------

const ROMAN = /^X{0,3}(?:IX|IV|V?I{0,3})$/;
const JOINING = new Set(['of', 'and', 'the', 'for', 'in', 'on', 'to', 'a', '&']);

/** A phrase in the deck whose capitals spell the abbreviation, such as “World Health Organization” for WHO. */
function fullForm(abbreviation: string, text: string): string | null {
  const words = text.split(/\s+/);
  for (let i = 0; i < words.length; i++) {
    let letters = '';
    for (let j = i; j < words.length && letters.length < abbreviation.length; j++) {
      const word = words[j]!.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
      if (letters && JOINING.has(word.toLowerCase())) continue;
      if (!/^\p{Lu}\p{Ll}/u.test(word)) break;
      letters += word[0];
      if (letters === abbreviation) return words.slice(i, j + 1).join(' ').replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
      if (!abbreviation.startsWith(letters) || /[.,;:!?]$/.test(words[j]!)) break;
    }
  }
  return null;
}

export function checkAbbreviations(ctx: Context): void {
  const seen = new Set<string>();
  // A paragraph all in capitals is a heading style, not a row of abbreviations.
  const slides = [...ownSlides(ctx)].map((slide) => ({ slide, text: slideParagraphs(slide).filter((p) => /\p{Ll}/u.test(p)) }));
  const deck = slides.flatMap((s) => s.text).join('\n');
  // Written “your” or “Your” elsewhere, YOUR is a word in capitals.
  const ordinary = new Set([...deck.matchAll(/(?<!\p{L})\p{L}?\p{Ll}+(?!\p{L})/gu)].map((m) => m[0].toUpperCase()));
  for (const { slide, text } of slides) {
    const found: string[] = [];
    const words = new Set<string>();
    for (const [, word] of text.join('\n').matchAll(/(?<![\p{L}\p{N}./@_-])(\p{Lu}[\p{Lu}&]{0,4}\p{Lu})(?:s|’s|'s)?(?![\p{L}\p{N}_@]|\.\p{L})/gu)) {
      if (seen.has(word!) || word === 'OK' || (word!.length > 2 && ordinary.has(word!)) || ROMAN.test(word!)) continue;
      seen.add(word!);
      // Explained as “World Health Organization (WHO)”, “WHO (World Health Organization)” or “WHO stands for …”.
      if (new RegExp(`\\(${word}s?\\)|(?<!\\p{L})${word}s?\\s*(?:\\(\\p{L}+[\\s-]\\p{L}|stands for|means|[:=–—]\\s*\\p{Lu}\\p{Ll}+ \\p{L})`, 'u').test(deck)) continue;
      const full = fullForm(word!, deck);
      words.add(word!);
      found.push(full ? `${word} (perhaps “${full}”)` : word!);
    }
    if (!found.length) continue;
    markText(ctx, 'abbreviations', slide, (t) => (t.match(/(?<!\p{L})\p{Lu}[\p{Lu}&]*\p{Lu}/gu) ?? []).some((w) => words.has(w)));
    ctx.report('abbreviations', slide.number, {
      count: found.length,
      severity: 'review',
      canFix: false,
      detail: `Not explained: ${found.slice(0, 6).join(', ')}${found.length > 6 ? ` and ${found.length - 6} more` : ''}. Write the full form the first time, with the abbreviation in brackets.`,
    });
  }
}

// --- Reading level ------------------------------------------------------------------------------

/** Too few words give a meaningless score. */
const READING_WORDS = 30;

function syllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, '').replace(/(?:[^laeiouy]es|[^aeiouytd]ed|[^laeiouy]e)$/, (end) => end[0]!);
  return Math.max(1, w.match(/[aeiouy]+/g)?.length ?? 1);
}

/** Flesch–Kincaid grade level (Kincaid et al., 1975), in years of schooling. Null when there is too little text. */
export function readingYears(paragraphs: string[]): number | null {
  const lines = paragraphs.flatMap(sentences)
    // WCAG leaves out names, so capitals after the first word do not count. Nor do numbers and addresses.
    .map((s) => s.split(/\s+/).filter((w, i) => /\p{L}/u.test(w) && !/:\/\/|^www\.|@/.test(w) && (i === 0 || !/^[^\p{L}]*\p{Lu}/u.test(w))))
    .filter((words) => words.length > 0);
  const words = lines.flat();
  if (words.length < READING_WORDS) return null;
  return 0.39 * (words.length / lines.length) + 11.8 * (words.reduce((n, w) => n + syllables(w), 0) / words.length) - 15.59;
}

export function checkReadingLevel(ctx: Context): void {
  const limit = readingLimit(ctx.settings);
  const languages = slideLanguages(ctx);
  for (const slide of ownSlides(ctx)) {
    if (!/^en\b/i.test(languages[slide.number] || ctx.options.languageHints?.[String(slide.number)] || '')) continue;
    const years = readingYears(slideParagraphs(slide));
    if (years === null || years <= limit.years) continue;
    markText(ctx, 'reading-level', slide, () => true);
    ctx.report('reading-level', slide.number, {
      count: 1,
      severity: 'suggestion', // becomes 'review' at AAA, where it is a WCAG check
      canFix: false,
      detail: `Needs about ${limit.ielts ? years.toFixed(1) : Math.round(years)} years of schooling to read (estimate, Flesch–Kincaid). Use shorter sentences and words, or add a plain summary.${limit.ielts ? ` The limit chosen is ${limit.label}, a rough guide.` : ''}`,
    });
  }
}
