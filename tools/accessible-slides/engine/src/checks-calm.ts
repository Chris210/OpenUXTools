// SPDX-License-Identifier: GPL-3.0-or-later
// Calmer, more predictable slides: plain fills instead of patterns, softer
// colours, no sound effects, short sentences, literal language, a consistent
// layout and an overview slide.
//
// Sources (see the README): Home Office poster "Designing for users on the
// autistic spectrum" (Pun, 2016): use simple colours, not bright contrasting
// ones; simple sentences; no figures of speech and idioms; simple and
// consistent layouts. W3C COGA (2021) patterns 4.2.3 Use a Consistent Visual
// Design, 4.4.4 Use Literal Language, 4.4.5 Keep Text Succinct, 4.4.8 Provide
// Summary of Long Documents and Media, and 4.6.1 Limit Interruptions.
//
// Wording is never changed automatically: long sentences and idioms are
// listed for the person.

import { NS, desc, kid, kids, path, remove } from './xml.ts';
import type { Element } from './xml.ts';
import { isAddedSlideNumber, paragraphText, shapeText, shapes, textBodies, wordCount } from './pptx.ts';
import type { ShapeInfo, Slide } from './pptx.ts';
import { blend, fillOf, hslToRgb, resolveColour, rgbToHsl, slideBackground } from './style.ts';
import type { RGB } from './style.ts';
import { setBackground, solidFill } from './edit.ts';
import { boxOf, overlaps, shapeBox } from './geometry.ts';
import type { Box } from './geometry.ts';
import type { CheckId } from './catalogue.ts';
import { Context, plural } from './context.ts';
import { findIdioms } from './figurative.ts';
import { removeTimeNode } from './animations.ts';
import { isAddedSlide, isOverviewSlide } from './review-notes.ts';

/** Slides of the original deck, leaving out the review and overview slides this tool writes. */
export function* ownSlides(ctx: Context) {
  for (const slide of ctx.slides()) if (!isAddedSlide(slide)) yield slide;
}

const quote = (text: string, max = 60) => `“${text.length > max ? `${text.slice(0, max).trimEnd()}…` : text}”`;

// --- Pattern fills --------------------------------------------------------------------

/** Share of a preset pattern drawn in the foreground colour, roughly. */
export function patternDensity(prst: string): number {
  const pct = /^pct(\d+)$/.exec(prst);
  if (pct) return Number(pct[1]) / 100;
  if (/^lt/.test(prst)) return 0.25;
  if (/^(dk|wd|sol)/.test(prst)) return 0.5;
  return 0.4;
}

/** The plain colour a pattern looks like from a distance, or null if a colour cannot be worked out. */
function patternColour(patt: Element, slide: Slide): RGB | null {
  const colourOf = (name: string, fallback: RGB) => {
    const holder = kid(patt, NS.a, name);
    if (!holder) return fallback;
    return resolveColour(kids(holder, NS.a)[0], slide);
  };
  const fg = colourOf('fgClr', [0, 0, 0]);
  const bg = colourOf('bgClr', [255, 255, 255]);
  if (!fg || !bg) return null;
  return blend(fg, patternDensity(patt.getAttribute('prst') ?? ''), bg);
}

/** Pattern fills in shapes and table cells on the slide itself (backgrounds are handled by plain-backgrounds). */
function slidePatterns(slide: Slide): Element[] {
  const found: Element[] = [];
  for (const shape of shapes(slide.doc)) {
    const spPr = kid(shape.el, NS.p, 'spPr') ?? kid(shape.el, NS.p, 'grpSpPr');
    const own = spPr ? kid(spPr, NS.a, 'pattFill') : null;
    if (own) found.push(own);
    if (shape.kind === 'graphicFrame') {
      for (const tcPr of desc(shape.el, NS.a, 'tcPr')) {
        const cell = kid(tcPr, NS.a, 'pattFill');
        if (cell) found.push(cell);
      }
    }
  }
  return found;
}

export function checkPatternFills(ctx: Context): void {
  for (const slide of ownSlides(ctx)) {
    const patterns = slidePatterns(slide).map((el) => ({ el, colour: patternColour(el, slide) })).filter((p) => p.colour);
    if (!patterns.length) continue;
    ctx.mark(`pattern-fills:${slide.number}`, slide, patterns.map((p) => p.el));
    const fix = ctx.report('pattern-fills', slide.number, {
      count: patterns.length,
      severity: 'suggestion',
      detail: `${plural(patterns.length, 'patterned fill')} (stripes, dots or checks) in shapes or table cells.`,
    });
    if (!fix) continue;
    for (const { el, colour } of patterns) el.parentNode!.replaceChild(solidFill(slide.doc, colour!), el);
    ctx.pkg.touch(slide.path);
  }
}

// --- Calm colours -------------------------------------------------------------------------

/** Very bright, saturated colour: the kind the Home Office autism poster advises against. */
export function isBright(rgb: RGB): boolean {
  const [, s, l] = rgbToHsl(rgb);
  return s >= 0.85 && l >= 0.3 && l <= 0.7;
}

/** The same hue, less saturated (to 50%), at the same lightness. */
export function softened(rgb: RGB): RGB {
  const [h, , l] = rgbToHsl(rgb);
  return hslToRgb([h, 0.5, l]).map(Math.round) as RGB;
}

/** Shapes larger than this share of the slide count as a large area of colour. */
const LARGE_AREA = 0.04;

export function checkCalmColours(ctx: Context): void {
  const slideArea = ctx.pkg.slideWidth * ctx.pkg.slideHeight;
  for (const slide of ownSlides(ctx)) {
    const bright: { spPr: Element; fill: Element; rgb: RGB }[] = [];
    for (const shape of shapes(slide.doc)) {
      if (shape.kind !== 'sp') continue;
      const spPr = kid(shape.el, NS.p, 'spPr');
      const fill = spPr ? kid(spPr, NS.a, 'solidFill') : null;
      if (!spPr || !fill) continue;
      const found = fillOf(spPr, slide);
      if (found?.kind !== 'solid' || !isBright(found.rgb)) continue;
      const box = shapeBox(shape, slide);
      if (!box || (box.cx * box.cy) / slideArea < LARGE_AREA) continue;
      bright.push({ spPr, fill, rgb: found.rgb });
    }
    const bg = slideBackground(slide).fill;
    const brightBackground = bg.kind === 'solid' && isBright(bg.rgb);
    if (!bright.length && !brightBackground) continue;
    const parts = [bright.length ? plural(bright.length, 'large shape') : '', brightBackground ? 'the background' : ''].filter(Boolean);
    ctx.mark(`calm-colours:${slide.number}`, slide, brightBackground ? 'slide' : bright.map((b) => b.spPr));
    const fix = ctx.report('calm-colours', slide.number, {
      count: bright.length + (brightBackground ? 1 : 0),
      severity: 'suggestion',
      detail: `Very bright, saturated colour in ${parts.join(' and ')}. Softer versions of the same colours are used instead.`,
    });
    if (!fix) continue;
    for (const { fill, rgb } of bright) fill.parentNode!.replaceChild(solidFill(slide.doc, softened(rgb)), fill);
    if (brightBackground && bg.kind === 'solid') setBackground(slide.doc, softened(bg.rgb));
    ctx.pkg.touch(slide.path);
  }
}

// --- Sound effects and media that plays by itself ---------------------------------------

/** Number of videos or sounds that start playing without a click. */
export function autoplayCount(timing: Element): number {
  let count = 0;
  for (const cmd of desc(timing, NS.p, 'cmd')) {
    if (!/^playFrom/.test(cmd.getAttribute('cmd') ?? '')) continue;
    // Find the click group: the p:par directly inside the main sequence.
    let group: Element | null = null;
    for (let node = cmd.parentNode as Element | null; node && node.localName !== 'timing'; node = node.parentNode as Element | null) {
      if (node.localName !== 'par') continue;
      const owner = (node.parentNode as Element | null)?.parentNode as Element | null;
      const type = owner?.localName === 'cTn' ? owner.getAttribute('nodeType') : null;
      if (type === 'interactiveSeq') break; // plays when its trigger is clicked
      if (type === 'mainSeq') {
        group = node;
        break;
      }
    }
    if (!group) continue;
    const conds = kids(path(group, NS.p, 'cTn', 'stCondLst') ?? group, NS.p, 'cond');
    const waitsForClick = conds.some((c) => c.getAttribute('delay') === 'indefinite') && !conds.some((c) => c.getAttribute('evt') === 'onBegin');
    if (!waitsForClick) count++;
  }
  return count;
}

export function checkSoundEffects(ctx: Context): void {
  for (const slide of ownSlides(ctx)) {
    const root = slide.doc.documentElement!;
    // Transition sounds; inside mc:AlternateContent the Fallback repeats the Choice, so count it once.
    const transitionSounds = desc(root, NS.p, 'sndAc');
    const counted = transitionSounds.filter((s) => !hasAncestor(s, NS.mc, 'Fallback')).length;
    const timing = kid(root, NS.p, 'timing');
    const animationSounds = timing ? desc(timing, NS.p, 'audio').filter((a) => desc(a, NS.p, 'sndTgt').length > 0) : [];
    const autoplay = timing ? autoplayCount(timing) : 0;
    const sounds = counted + animationSounds.length;
    if (!sounds && !autoplay) continue;
    const parts = [
      counted ? `${plural(counted, 'transition sound')}` : '',
      animationSounds.length ? `${plural(animationSounds.length, 'animation sound')}` : '',
    ].filter(Boolean);
    const detail = [
      sounds ? `Has ${parts.join(' and ')}.` : '',
      autoplay ? `${plural(autoplay, 'video or sound', 'videos or sounds')} ${autoplay === 1 ? 'starts' : 'start'} playing by ${autoplay === 1 ? 'itself' : 'themselves'}. In PowerPoint, select it and choose Playback > Start > When Clicked On.` : '',
    ].filter(Boolean).join(' ');
    const fix = ctx.report('sound-effects', slide.number, {
      count: sounds + autoplay,
      severity: 'suggestion',
      canFix: sounds > 0,
      changes: sounds,
      detail,
    });
    if (!fix) continue;
    for (const snd of transitionSounds) remove(snd);
    for (const audio of animationSounds) removeTimeNode(audio);
    ctx.pkg.touch(slide.path);
  }
}

function hasAncestor(el: Element, ns: string, local: string): boolean {
  for (let node = el.parentNode as Element | null; node; node = node.parentNode as Element | null) {
    if (node.namespaceURI === ns && node.localName === local) return true;
  }
  return false;
}

// --- Long sentences ------------------------------------------------------------------------

/** Splits text into sentences at ., ! or ? followed by a space. */
export function sentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?…])["”’)\]]*\s+/u)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** The slide's paragraphs with words in them, leaving out footers and the slide number this tool adds. */
const writtenParagraphs = (slide: Slide): { p: Element; text: string }[] =>
  textBodies(slide.doc)
    .filter(({ shape }) => shape.role !== 'footer' && !isAddedSlideNumber(shape.name))
    .flatMap(({ body }) => kids(body, NS.a, 'p').map((p) => ({ p, text: paragraphText(p).trim() })))
    .filter(({ text }) => text);

export const slideParagraphs = (slide: Slide): string[] => writtenParagraphs(slide).map(({ text }) => text);

/** Marks the text boxes that hold a paragraph the finding is about. */
export function markText(ctx: Context, checkId: CheckId, slide: Slide, about: (text: string) => boolean): void {
  ctx.mark(`${checkId}:${slide.number}`, slide, writtenParagraphs(slide).filter(({ text }) => about(text)).map(({ p }) => p));
}

export function checkLongSentences(ctx: Context): void {
  const limit = ctx.settings.longSentenceWords;
  for (const slide of ownSlides(ctx)) {
    const tooLong = (text: string) => sentences(text).filter((s) => !/^(https?:\/\/|www\.)\S+$/i.test(s) && wordCount(s) > limit);
    const long = slideParagraphs(slide).flatMap(tooLong);
    if (!long.length) continue;
    const examples = long.slice(0, 2).map((s) => quote(s.split(/\s+/).slice(0, 8).join(' ') + '…', 70)).join(', ');
    markText(ctx, 'long-sentences', slide, (text) => tooLong(text).length > 0);
    ctx.report('long-sentences', slide.number, {
      count: long.length,
      severity: 'suggestion',
      canFix: false,
      detail: `${plural(long.length, 'sentence')} of more than ${limit} words, starting ${examples}. Consider splitting ${long.length === 1 ? 'it' : 'them'} into shorter sentences or bullet points.`,
    });
  }
}

// --- Figures of speech ---------------------------------------------------------------------

export function checkFigurativeLanguage(ctx: Context): void {
  for (const slide of ownSlides(ctx)) {
    const found = findIdioms(slideParagraphs(slide).join('\n'));
    if (!found.length) continue;
    markText(ctx, 'figurative-language', slide, (text) => findIdioms(text).length > 0);
    ctx.report('figurative-language', slide.number, {
      count: found.length,
      severity: 'suggestion',
      canFix: false,
      detail: `May be read literally: ${found.slice(0, 4).map((i) => `“${i.phrase}” (plainer: “${i.plain}”)`).join(', ')}${found.length > 4 ? ` and ${found.length - 4} more` : ''}.`,
    });
  }
}

// --- Consistent layout ---------------------------------------------------------------------

function ownXfrm(shape: ShapeInfo): Element | null {
  return kid(kid(shape.el, NS.p, 'spPr'), NS.a, 'xfrm');
}

/**
 * Titles moved away from where the slide's layout puts them. The title goes
 * back to the layout's position (its own position is removed, so it inherits
 * the layout's) only when that box is about as big as the current one and
 * nothing else on the slide is in the way. Otherwise the slide is listed.
 */
export function checkConsistentLayout(ctx: Context): void {
  const { slideWidth: w, slideHeight: h } = ctx.pkg;
  for (const slide of ownSlides(ctx)) {
    const title = shapes(slide.doc, { intoGroups: false }).find((s) => s.role === 'title' && s.placeholder);
    if (!title?.placeholder) continue;
    const xfrm = ownXfrm(title);
    const own = boxOf(xfrm);
    if (!own || own.y < 0) continue; // inherits its place already, or is a title added above the slide
    if (!shapeText(title.el).trim()) continue;
    const reference = shapeBox({ ...title, el: stripped(title.el) }, slide);
    if (!reference) continue;
    const moved = Math.abs(own.x - reference.x) > 0.05 * w || Math.abs(own.y - reference.y) > 0.05 * h;
    if (!moved) continue;
    const others = shapes(slide.doc, { intoGroups: false })
      .filter((s) => s.el !== title.el && s.role !== 'footer' && s.cNvPr?.getAttribute('hidden') !== '1')
      .map((s) => shapeBox(s, slide))
      .filter((b): b is Box => !!b);
    const roomy = reference.cx >= own.cx * 0.9 && reference.cy >= own.cy * 0.9;
    const safe = roomy && !others.some((b) => overlaps(b, reference));
    ctx.mark(`consistent-layout:${slide.number}`, slide, [title.el]);
    const fix = ctx.report('consistent-layout', slide.number, {
      count: 1,
      severity: 'suggestion',
      canFix: safe,
      detail: safe
        ? 'The title is moved away from where the template puts it on other slides. It is moved back.'
        : 'The title is moved away from where the template puts it on other slides, but moving it back would cover other content or leave too little room. Check the slide, and in PowerPoint use Home > Reset if it suits.',
    });
    if (fix && xfrm) {
      remove(xfrm);
      ctx.pkg.touch(slide.path);
    }
  }
}

/** A copy of the shape without its own position, so shapeBox reports the layout's. */
function stripped(el: Element): Element {
  const copy = el.cloneNode(true) as Element;
  const xfrm = kid(kid(copy, NS.p, 'spPr'), NS.a, 'xfrm');
  if (xfrm) remove(xfrm);
  return copy;
}

// --- Overview slide ------------------------------------------------------------------------

/** Most entries an overview slide lists, so it stays readable at the minimum text size. */
export const OVERVIEW_MAX_ENTRIES = 8;

/** PowerPoint's own names for a new section. shortcut: English only, add the other languages' names when a deck needs them. */
const GENERIC_SECTION = /^((default|untitled)\s+section|section\s*\d+)$/i;

function titleOf(slide: Slide): string {
  const title = shapes(slide.doc, { intoGroups: false }).find((s) => s.role === 'title');
  return title ? shapeText(title.el).replace(/\s+/g, ' ').trim() : '';
}

/**
 * True for a section header slide: one whose layout is PowerPoint's Section
 * Header, or a template layout named as a section, divider or chapter slide
 * (as many university and company templates are).
 */
export function isSectionSlide(slide: Slide): boolean {
  const root = slide.layout?.documentElement;
  if (root?.getAttribute('type') === 'secHead') return true;
  const name = path(root, NS.p, 'cSld')?.getAttribute('name') ?? '';
  return /\b(section|divider|chapter)\b/i.test(name);
}

/** The first line of text on the slide, for slides whose heading is not in a title placeholder. */
function firstLine(slide: Slide): string {
  return slideParagraphs(slide)[0]?.split('\n')[0]?.trim() ?? '';
}

/**
 * What an overview slide would list: the deck's sections, else the titles of
 * its section header slides, else (for a short deck) its slide titles. Returns
 * null, with a reason, when there is no clear outline to list.
 */
export function planOverview(ctx: Context): { entries: string[] } | { reason: string } {
  const slides = ctx.pkg.slides.filter((s) => !isAddedSlide(s));
  const pres = ctx.presentation;
  const sections = pres
    ? desc(pres, NS.p14, 'section')
        .filter((s) => (kid(s, NS.p14, 'sldIdLst') ? kids(kid(s, NS.p14, 'sldIdLst')!).length : 0) > 0)
        .map((s) => (s.getAttribute('name') ?? '').trim())
        .filter((n) => n && !GENERIC_SECTION.test(n))
    : [];
  let entries = sections;
  if (entries.length < 2) {
    entries = slides.filter(isSectionSlide).map((s) => titleOf(s) || firstLine(s)).filter(Boolean);
  }
  if (entries.length < 2 && slides.length <= OVERVIEW_MAX_ENTRIES + 1) {
    entries = slides.filter((s, i) => !(i === 0 && ['title', 'ctrTitle'].includes(s.layout?.documentElement?.getAttribute('type') ?? 'title'))).map(titleOf).filter(Boolean);
  }
  // A divider with no words of its own (often a picture) only has the
  // stand-in "Slide 12" title the titles check writes: nothing to list.
  entries = [...new Set(entries.filter((e) => !/^slide \d+$/i.test(e)))];
  if (entries.length < 2) return { reason: 'The presentation has no sections or section header slides to list, so no overview slide is added. In PowerPoint, add sections (Home > Section > Add Section) to group the slides, then run this again.' };
  if (entries.length > OVERVIEW_MAX_ENTRIES) return { reason: `The presentation has ${entries.length} sections, more than fit on one slide (${OVERVIEW_MAX_ENTRIES}). Consider grouping them, or add an overview slide yourself.` };
  return { entries };
}

/** Names a section that still has PowerPoint's own name after its first slide, and lists names used twice. */
export function checkSectionNames(ctx: Context): void {
  const list = path(ctx.presentation?.documentElement, NS.p, 'sldIdLst');
  if (!ctx.presentation || !list) return;
  const targets = new Map(ctx.pkg.rels('ppt/presentation.xml').map((r) => [r.id, r.target]));
  const slideOf = new Map(kids(list, NS.p, 'sldId').map((el) => [el.getAttribute('id'), ctx.pkg.slides.find((s) => s.path === targets.get(el.getAttributeNS(NS.r, 'id') ?? ''))]));
  const sections = desc(ctx.presentation, NS.p14, 'section').map((el) => {
    const first = desc(el, NS.p14, 'sldId')[0];
    return { el, name: (el.getAttribute('name') ?? '').trim(), first: first && slideOf.get(first.getAttribute('id')) };
  });
  const used = new Set(sections.filter((s) => !GENERIC_SECTION.test(s.name)).map((s) => s.name.toLowerCase()));
  const repeated = [...new Set(sections.map((s) => s.name).filter((name, i, all) => !GENERIC_SECTION.test(name) && all.findIndex((n) => n.toLowerCase() === name.toLowerCase()) < i))];
  const unnamed = sections.filter((s) => GENERIC_SECTION.test(s.name)).map((s) => {
    const title = s.first ? titleOf(s.first) : '';
    const better = title && !used.has(title.toLowerCase()) && !/^slide \d+$/i.test(title) ? title : '';
    if (better) used.add(better.toLowerCase());
    return { ...s, better };
  });
  const count = unnamed.length + repeated.length;
  if (!count) return;
  const better = unnamed.filter((s) => s.better);
  const parts = better.map((s) => `“${s.name}” becomes ${quote(s.better, 60)}, the title of its first slide.`);
  if (unnamed.length > better.length) parts.push(`${plural(unnamed.length - better.length, 'section')} with no name of ${unnamed.length - better.length === 1 ? 'its' : 'their'} own, and no title to take one from. Rename in PowerPoint.`);
  if (repeated.length) parts.push(`Used for more than one section: ${repeated.map((n) => quote(n, 60)).join(', ')}. Give each its own name.`);
  const id = 'section-names:0';
  if (!ctx.report('section-names', 0, {
    count,
    severity: 'suggestion',
    canFix: better.length > 0,
    changes: better.length,
    ...(count > better.length ? { reviewed: !!ctx.options.reviewed?.includes(id) } : {}),
    detail: parts.join(' '),
  })) return;
  for (const s of better) s.el.setAttribute('name', s.better);
  ctx.pkg.touch('ppt/presentation.xml');
}

export function checkOverviewSlide(ctx: Context): void {
  if (ctx.pkg.slides.some(isOverviewSlide)) return; // added on an earlier run
  const plan = planOverview(ctx);
  if ('reason' in plan) {
    ctx.report('overview-slide', 0, { count: 1, severity: 'suggestion', canFix: false, detail: plan.reason });
    return;
  }
  const fix = ctx.report('overview-slide', 0, {
    count: 1,
    severity: 'suggestion',
    detail: `Adds an “In this presentation” slide at the start, listing ${plan.entries.map((e) => quote(e, 40)).join(', ')}.`,
  });
  if (fix) ctx.overview = plan.entries;
}
