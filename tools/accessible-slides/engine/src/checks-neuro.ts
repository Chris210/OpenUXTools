// SPDX-License-Identifier: GPL-3.0-or-later
// Changes that follow Otermans et al. (2026), who asked adults with ADHD,
// autism, and dyslexia, dyscalculia or dyspraxia how they prefer
// information to be presented:
//   - a background colour for every slide;
//   - paragraphs of three or more sentences as bullet points;
//   - gold coins rather than other reward symbols.

import { NS, desc, kid, kids, make, remove } from './xml.ts';
import type { Element } from './xml.ts';
import { paragraphText, shapes, textBodies } from './pptx.ts';
import type { ShapeInfo, Slide } from './pptx.ts';
import { rgbToHex } from './style.ts';
import { BULLET_INDENT, ensureParagraphProps, setBackground, setBullet } from './edit.ts';
import { Context, plural } from './context.ts';
import { BACKGROUND_COLOURS } from './catalogue.ts';
import { inGroup, isUpright, setShapeBox, shapeBox } from './geometry.ts';
import type { Box } from './geometry.ts';
import { addSlideComment, isAddedSlide } from './review-notes.ts';
import { animatesParagraphs, moveParagraphAnimations } from './animations.ts';
import { backgroundSources, chosenBackground } from './checks-slide.ts';
import { contrastFailures, inheritedParagraph, measure } from './checks-text.ts';

const commentDate = (ctx: Context) => ctx.options.commentDate ?? '2026-01-01T00:00:00.000';

// --- Background colour ------------------------------------------------------------------
// Runs before every contrast check, so contrast is measured against the new
// colour. Slides whose background or template holds a picture are left
// alone (as for the other background changes), and picture, pattern and
// gradient backgrounds are left to "Plain backgrounds behind text", which
// uses the chosen colour when it is on. Text on shapes, bands and other
// artwork keeps whatever is really behind it.

export function checkBackgroundColour(ctx: Context): void {
  const rgb = chosenBackground(ctx);
  if (!rgb) return;
  const choice = BACKGROUND_COLOURS[ctx.settings.backgroundColour as Exclude<typeof ctx.settings.backgroundColour, 'default'>];
  const hex = rgbToHex(rgb).toUpperCase();
  for (const group of backgroundSources(ctx)) {
    if (group.fill.kind === 'complex') continue;
    if (group.fill.kind === 'solid' && rgbToHex(group.fill.rgb).toUpperCase() === hex) continue;
    const slides = group.slides.filter((s) => !isAddedSlide(s));
    if (!slides.length) continue;
    const slideId = group.source === 'slide' ? slides[0]!.number : 0;
    const where = slides.length === 1 ? `slide ${slides[0]!.number}` : `${slides.length} slides`;
    const detail = `Background on ${where} set to ${choice.name} (#${hex}).`;
    ctx.markBackground('background-colour', slideId, slides);
    if (!ctx.report('background-colour', slideId, { count: slides.length, severity: 'suggestion', detail })) continue;
    const kept: number[] = [];
    for (const slide of slides) {
      const cSld = kid(slide.doc.documentElement!, NS.p, 'cSld');
      const before = cSld ? kid(cSld, NS.p, 'bg') : null;
      const saved = before ? (before.cloneNode(true) as Element) : null;
      const failingBefore = contrastFailures(ctx, slide).length;
      setBackground(slide.doc, rgb);
      // Never leave text unreadable. When text contrast will not be fixed
      // afterwards, keep the old background on any slide whose text would
      // fall below the minimum against the new colour.
      if (!ctx.enabled('text-contrast') && contrastFailures(ctx, slide).length > failingBefore) {
        const added = cSld ? kid(cSld, NS.p, 'bg') : null;
        if (added) remove(added);
        if (saved && cSld) cSld.insertBefore(saved, cSld.firstChild);
        kept.push(slide.number);
        continue;
      }
      ctx.pkg.touch(slide.path);
    }
    if (kept.length) {
      const item = ctx.items.find((i) => i.id === `background-colour:${slideId}`);
      if (item) {
        item.detail += ` ${kept.length === 1 ? `Slide ${kept[0]}` : `Slides ${kept.join(', ')}`} kept ${kept.length === 1 ? 'its' : 'their'} background, because text would be hard to read on ${choice.name} and Text contrast is off.`;
        item.changed -= kept.length;
        if (!item.changed) ctx.flag(item);
      }
    }
  }
}

// --- Paragraphs as bullet points --------------------------------------------------------

/** Abbreviations that end in a full stop without ending the sentence. */
const ABBREVIATIONS = new Set([
  'mr', 'mrs', 'ms', 'mx', 'dr', 'prof', 'sr', 'jr', 'st', 'mt', 'rev', 'hon', 'gen', 'col', 'lt', 'sgt', 'capt',
  'vs', 'etc', 'cf', 'al', 'fig', 'figs', 'no', 'nos', 'vol', 'vols', 'pp', 'p', 'ch', 'sec', 'approx', 'dept', 'est',
  'inc', 'ltd', 'co', 'corp', 'univ', 'ed', 'eds', 'eq', 'min', 'max', 'misc', 'ref', 'refs', 'tel', 'ext',
  'jan', 'feb', 'mar', 'apr', 'jun', 'jul', 'aug', 'sep', 'sept', 'oct', 'nov', 'dec',
]);

/**
 * Character positions where a new sentence starts. A sentence ends at ., !,
 * ? or … (and any closing quote or bracket), followed by a space and then a
 * capital letter, a digit or an opening quote or bracket. Full stops after
 * abbreviations (Dr., e.g., etc.) and single initials (J. Smith) do not end
 * a sentence, and decimals (3.5) have no space after the point. When in
 * doubt, no split is made.
 */
export function sentenceStarts(text: string): number[] {
  const starts: number[] = [];
  const end = /([.!?…]+)["”’)\]]*(\s+)/gu;
  for (let m = end.exec(text); m; m = end.exec(text)) {
    const next = m.index + m[0].length;
    if (next >= text.length) break;
    if (!/^[\p{Lu}\p{N}"“‘(\[]/u.test(text.slice(next, next + 1))) continue;
    if (m[1] === '.') {
      const word = /([\p{L}.]+)$/u.exec(text.slice(0, m.index))?.[1] ?? '';
      const bare = word.replace(/\.$/, '').toLowerCase();
      if (ABBREVIATIONS.has(bare)) continue;
      if (/^\p{Lu}$/u.test(word)) continue; // an initial
      if (/^(\p{L}\.)+\p{L}$/u.test(word)) continue; // e.g, i.e, U.K
    }
    starts.push(next);
  }
  return starts;
}

/** The paragraph's sentences as [start, end) ranges of its text, without the spaces between them. */
function sentenceRanges(text: string): [number, number][] {
  const starts = [0, ...sentenceStarts(text)];
  return starts.map((start, i) => {
    let stop = i + 1 < starts.length ? starts[i + 1]! : text.length;
    while (stop > start && /\s/u.test(text[stop - 1]!)) stop--;
    return [start, stop] as [number, number];
  }).reduce<[number, number][]>((out, [a, b]) => {
    if (b <= a) return out;
    // Figures or marks on their own ("45%.") are not a sentence: they stay
    // with the one before, or wait for the one after.
    const previous = out[out.length - 1];
    const words = (from: number, to: number) => /\p{L}/u.test(text.slice(from, to));
    if (previous && (!words(a, b) || !words(...previous))) previous[1] = b;
    else out.push([a, b]);
    return out;
  }, []);
}

/** Paragraphs with only plain runs, no bullet or number of their own and three or more sentences. */
function candidateParagraphs(ctx: Context, slide: Slide, shape: ShapeInfo, body: Element): { paragraph: Element; ranges: [number, number][] }[] {
  const out: { paragraph: Element; ranges: [number, number][] }[] = [];
  for (const paragraph of kids(body, NS.a, 'p')) {
    if (kids(paragraph, NS.a).some((k) => !['pPr', 'r', 'endParaRPr'].includes(k.localName ?? ''))) continue;
    const inherited = inheritedParagraph(ctx, slide, shape, paragraph, (pPr) => {
      if (kid(pPr, NS.a, 'buAutoNum')) return 'number';
      if (kid(pPr, NS.a, 'buNone')) return 'none';
      if (kid(pPr, NS.a, 'buChar') || kid(pPr, NS.a, 'buBlip')) return 'bullet';
      return null;
    });
    if (inherited === 'number') continue;
    // A paragraph that is already one bullet point of a list keeps it.
    const pPr = kid(paragraph, NS.a, 'pPr');
    if (pPr && (kid(pPr, NS.a, 'buChar') || kid(pPr, NS.a, 'buBlip'))) continue;
    const text = paragraphText(paragraph);
    const ranges = sentenceRanges(text);
    if (ranges.length >= 3) out.push({ paragraph, ranges });
  }
  return out;
}

/** New paragraphs, one per sentence, with the original formatting and a bullet each. */
function splitParagraph(ctx: Context, slide: Slide, shape: ShapeInfo, paragraph: Element, ranges: [number, number][]): Element[] {
  const doc = paragraph.ownerDocument!;
  const runEls = kids(paragraph, NS.a, 'r');
  const offsets: { run: Element; start: number; end: number }[] = [];
  let pos = 0;
  for (const run of runEls) {
    const len = (kid(run, NS.a, 't')?.textContent ?? '').length;
    offsets.push({ run, start: pos, end: pos + len });
    pos += len;
  }
  const pPr = kid(paragraph, NS.a, 'pPr');
  const endPr = kid(paragraph, NS.a, 'endParaRPr');
  const inheritsBullet = inheritedParagraph(ctx, slide, shape, paragraph, (p) => {
    if (kid(p, NS.a, 'buNone')) return 'none';
    if (kid(p, NS.a, 'buChar') || kid(p, NS.a, 'buBlip')) return 'bullet';
    return null;
  }) === 'bullet' && !(pPr && kid(pPr, NS.a, 'buNone'));
  return ranges.map(([start, end]) => {
    const p = make(doc, NS.a, 'a:p');
    if (pPr) p.appendChild(pPr.cloneNode(true));
    if (!inheritsBullet) {
      setBullet(ensureParagraphProps(p));
    }
    for (const { run, start: rs, end: re } of offsets) {
      const a = Math.max(start, rs);
      const b = Math.min(end, re);
      if (b <= a) continue;
      const copy = run.cloneNode(true) as Element;
      const t = kid(copy, NS.a, 't');
      if (t) t.textContent = (kid(run, NS.a, 't')?.textContent ?? '').slice(a - rs, b - rs);
      p.appendChild(copy);
    }
    if (endPr) p.appendChild(endPr.cloneNode(true));
    return p;
  });
}

/** For each paragraph as it was, where its text is now that some became several bullet points. */
function positionsNow(body: Element, changes: { paragraph: Element; parts: Element[] }[]): number[][] {
  const out: number[][] = [];
  kids(body, NS.a, 'p').forEach((p, index) => {
    const parts = changes.find((c) => c.parts.includes(p))?.parts;
    if (parts && parts[0] !== p) out[out.length - 1]!.push(index);
    else out.push([index]);
  });
  return out;
}

/** Not `overlaps` in geometry.ts: a straight line has no width or height, and the text box may touch one. */
const covers = (a: Box, b: Box) =>
  Math.min(a.x + a.cx, b.x + b.cx) - Math.max(a.x, b.x) > 0 && Math.min(a.y + a.cy, b.y + b.cy) - Math.max(a.y, b.y) > 0;

/**
 * Everything the text box must not touch: every other object on the slide
 * (text boxes, pictures, shapes, tables, groups, lines), except empty
 * placeholders, which do not show in the slide show, and the template's own
 * text and pictures (logos, footers).
 */
function obstaclesFor(shape: ShapeInfo, slide: Slide): (Box | null)[] {
  const out: (Box | null)[] = [];
  for (const other of shapes(slide.doc, { intoGroups: false })) {
    if (other.el === shape.el) continue;
    if (other.placeholder && other.kind === 'sp' && !desc(other.el, NS.a, 't').some((t) => (t.textContent ?? '').trim())) continue;
    out.push(shapeBox(other, slide));
  }
  for (const doc of [slide.layout, slide.master]) {
    if (!doc) continue;
    for (const other of shapes(doc, { intoGroups: false })) {
      if (other.placeholder) continue;
      if (other.kind === 'sp' && !desc(other.el, NS.a, 't').length && !desc(other.el, NS.a, 'blip').length) continue;
      out.push(shapeBox(other, slide));
    }
  }
  return out;
}

/**
 * Turns paragraphs of three or more sentences into bullet points, one
 * sentence each, but only where the text box, grown downwards if the list
 * needs more room, stays on the slide and touches no other object. Anything
 * else is left as it is, listed, and (when changes are made) given a
 * comment on the slide. Runs after the other text changes, so the room
 * needed is measured with the final font, size and spacing.
 */
export function convertParagraphsToBullets(ctx: Context): void {
  const { slideWidth, slideHeight } = ctx.pkg;
  for (const slide of ctx.slides()) {
    if (isAddedSlide(slide)) continue;
    let converted = 0;
    const listed: Element[] = [];
    const left: { sentences: number; reason: string }[] = [];
    const applied: { shape: ShapeInfo; body: Element; changes: { paragraph: Element; parts: Element[] }[]; box: Box; grown: Box }[] = [];
    for (const { shape, body } of textBodies(slide.doc)) {
      if (shape.role !== 'body' && shape.role !== 'subtitle') continue;
      if (shape.kind !== 'sp') continue; // tables and groups are left alone
      const found = candidateParagraphs(ctx, slide, shape, body);
      if (!found.length) continue;
      listed.push(shape.el);
      const box = shapeBox(shape, slide);
      if (inGroup(shape.el) || !isUpright(shape) || !box) {
        for (const f of found) left.push({ sentences: f.ranges.length, reason: 'its text box is grouped, rotated or has no known position, so there is no safe way to check that the list would fit' });
        continue;
      }
      // Try the change, measure it, and undo it if it would not fit.
      const changes = found.map(({ paragraph, ranges }) => ({ paragraph, parts: splitParagraph(ctx, slide, shape, paragraph, ranges) }));
      for (const { paragraph, parts } of changes) {
        for (const part of parts) body.insertBefore(part, paragraph);
        body.removeChild(paragraph);
      }
      const needed = measure(ctx, slide, shape, body, Math.max(1, box.cx - BULLET_INDENT)).height;
      const grown = { ...box, cy: Math.max(box.cy, Math.ceil(needed)) };
      const onSlide = grown.x >= 0 && grown.y >= 0 && grown.x + grown.cx <= slideWidth && grown.y + grown.cy <= slideHeight;
      const obstacles = obstaclesFor(shape, slide);
      const unknown = obstacles.some((o) => o === null);
      const touches = obstacles.some((o) => o !== null && covers(grown, o));
      if (!onSlide || unknown || touches) {
        for (const { paragraph, parts } of changes) {
          parts[0]!.parentNode!.insertBefore(paragraph, parts[0]!);
          for (const part of parts) body.removeChild(part);
        }
        const reason = !onSlide
          ? 'the bullet points would not fit on the slide'
          : unknown
            ? 'another object on the slide has no known position, so there is no safe way to check that the list would not overlap it'
            : 'the bullet points would overlap another object on the slide';
        for (const f of found) left.push({ sentences: f.ranges.length, reason });
        continue;
      }
      // Analysis only measures; the change is made when the deck is saved.
      if (ctx.mode === 'analyse') {
        for (const { paragraph, parts } of changes) {
          parts[0]!.parentNode!.insertBefore(paragraph, parts[0]!);
          for (const part of parts) body.removeChild(part);
        }
      }
      applied.push({ shape, body, changes, box, grown });
      converted += changes.length;
    }
    if (!converted && !left.length) continue;
    const parts = [
      converted ? `${plural(converted, 'paragraph')} of three or more sentences ${ctx.mode === 'analyse' ? 'can be turned' : 'turned'} into bullet points, one sentence each.` : '',
      left.length ? `${plural(left.length, 'paragraph')} of three or more sentences left as ${left.length === 1 ? 'it is' : 'they are'}: ${[...new Set(left.map((l) => l.reason))].join('; ')}.` : '',
    ].filter(Boolean);
    ctx.mark(`paragraph-bullets:${slide.number}`, slide, listed);
    const fix = ctx.report('paragraph-bullets', slide.number, {
      count: converted + left.length,
      severity: 'suggestion',
      canFix: converted > 0,
      changes: converted,
      detail: parts.join(' '),
    });
    if (ctx.mode !== 'apply') continue;
    if (!fix) {
      // Switched off or undone in Preview: put the paragraphs back.
      for (const { body, changes } of applied) {
        for (const { paragraph, parts: split } of changes) {
          split[0]!.parentNode!.insertBefore(paragraph, split[0]!);
          for (const part of split) body.removeChild(part);
        }
      }
      if (!ctx.enabled('paragraph-bullets')) continue;
    } else {
      for (const { shape, body, changes, box, grown } of applied) {
        if (grown.cy > box.cy) setShapeBox(shape, grown);
        const timing = kid(slide.doc.documentElement!, NS.p, 'timing');
        if (animatesParagraphs(timing, shape.id)) moveParagraphAnimations(timing, shape.id, positionsNow(body, changes));
      }
      if (applied.length) ctx.pkg.touch(slide.path);
    }
    if (left.length && ctx.enabled('paragraph-bullets')) {
      const most = Math.max(...left.map((l) => l.sentences));
      addSlideComment(ctx.pkg, slide, `${left.length === 1 ? 'A paragraph' : `${left.length} paragraphs`} on this slide ${left.length === 1 ? 'has' : 'have'} three or more sentences (up to ${most}). EverySlide did not turn ${left.length === 1 ? 'it' : 'them'} into bullet points, because ${left[0]!.reason}. For easier reading, consider one bullet point per sentence, and move some content to another slide if it does not fit.`, commentDate(ctx));
      ctx.pkg.touch(slide.path);
    }
  }
}

// --- Reward symbols ---------------------------------------------------------------------
// Otermans et al. (2026) found the gold coin was the reward icon most
// preferred by every group (ADHD, autistic, and dyslexia, dyscalculia or
// dyspraxia), over a gold trophy, gift box, gold badge and treasure chest.
// The difference between groups was not significant, and the study measured
// preference, not learning. Symbols are only listed with a comment; nothing
// is changed, because a star or a tick is not always a reward.

/** Characters that are often used as rewards. Coins (🪙) are left alone. */
const REWARD_CHARACTERS = /[★☆⭐🌟✪✯✰🏆🥇🥈🥉🏅🎖🎁🎉🎊💎👑🏵]/u;
/** Words in a picture's name or alt text that suggest a reward. */
const REWARD_WORDS = /\b(trophy|trophies|medal|medals|rosette|award|reward|prize|gold star|star sticker|sticker|badge|gift ?box|treasure chest)\b/i;
/** Preset shapes drawn as stars or awards. */
const STAR_SHAPES = /^star\d+$/;
const COIN_WORDS = /\bcoins?\b/i;

export function checkRewardSymbols(ctx: Context): void {
  for (const slide of ctx.slides()) {
    if (isAddedSlide(slide)) continue;
    const found = new Set<string>();
    const listed: Element[] = [];
    let count = 0;
    for (const shape of shapes(slide.doc)) {
      const before = count;
      const cNvPr = desc(shape.el, NS.p, 'cNvPr')[0];
      const label = `${cNvPr?.getAttribute('name') ?? ''} ${cNvPr?.getAttribute('descr') ?? ''} ${cNvPr?.getAttribute('title') ?? ''}`;
      const text = desc(shape.el, NS.a, 't').map((t) => t.textContent ?? '').join(' ');
      const chars = [...text.matchAll(new RegExp(REWARD_CHARACTERS.source, 'gu'))].map((m) => m[0]);
      for (const c of chars) found.add(c);
      count += chars.length;
      const isPicture = shape.kind === 'pic' || desc(shape.el, NS.a, 'blip').length > 0;
      if (isPicture && REWARD_WORDS.test(label) && !COIN_WORDS.test(label)) {
        found.add(`a picture (“${(REWARD_WORDS.exec(label)?.[0] ?? '').toLowerCase()}”)`);
        count++;
      }
      const prst = desc(shape.el, NS.a, 'prstGeom')[0]?.getAttribute('prst') ?? '';
      if (STAR_SHAPES.test(prst)) {
        found.add('a star shape');
        count++;
      }
      if (count > before) listed.push(shape.el);
    }
    if (!count) continue;
    const list = [...found];
    const what = list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}` : list[0];
    ctx.mark(`reward-symbols:${slide.number}`, slide, listed);
    ctx.report('reward-symbols', slide.number, {
      count,
      severity: 'suggestion',
      canFix: false,
      detail: `Uses ${what}, which may be meant as a reward. If so, consider a gold coin instead.`,
    });
    if (ctx.mode === 'apply' && ctx.enabled('reward-symbols') && !ctx.options.excluded?.includes(`reward-symbols:${slide.number}`)) {
      addSlideComment(ctx.pkg, slide, `This slide uses ${what}. If ${list.length === 1 ? 'it is' : 'these are'} meant as a reward, consider using gold coins instead. In a survey of adults with ADHD, autism, or dyslexia, dyscalculia or dyspraxia, a gold coin was the most preferred reward icon in every group (Otermans et al., 2026).`, commentDate(ctx));
      ctx.pkg.touch(slide.path);
    }
  }
}
