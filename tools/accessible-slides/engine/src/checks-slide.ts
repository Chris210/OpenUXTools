// SPDX-License-Identifier: GPL-3.0-or-later
// Checks that look at whole slides: motion, timing, backgrounds, titles,
// reading order, images, links, charts, media, busy slides, slide numbers
// and non-text contrast.

import { NS, SPPR_ORDER, desc, insertOrdered, kid, kids, make, parseXml, path, remove } from './xml.ts';
import type { Element } from './xml.ts';
import { ADDED_SLIDE_NUMBER, isAddedSlideNumber, isContinuedLabel, maxShapeId, paragraphText, runs, shapeInfo, shapeText, shapes, spTree, textBodies, wordCount } from './pptx.ts';
import type { ShapeInfo, Slide } from './pptx.ts';
import { addCaptions, hasCaptions, readCaptions, videoPath } from './captions.ts';
import { chartTitle, describeChart, describeEquations, equations, isOldEquation } from './describe.ts';
import { contrastFailures } from './checks-text.ts';
import { DARK_TEXT, LIGHT_TEXT, SOFT_BACKGROUND, bestTextColour, contrast, fillBehind, fillOf, hexToRgb, resolveColour, slideBackground } from './style.ts';
import type { Fill, RGB } from './style.ts';
import { ensureRunProps, isDecorative, setBackground, setBodyText, setDecorative, setFill, solidFill } from './edit.ts';
import { Context, plural } from './context.ts';
import type { AltTextDecision } from './context.ts';
import { drawnBox } from './geometry.ts';
import { BACKGROUND_COLOURS, ENGINE_TEXT_LANGUAGE } from './catalogue.ts';
import { addSlideComment, isAddedSlide, isReviewSlide } from './review-notes.ts';

// --- Timing (WCAG 2.2.2) ------------------------------------------------------

export function checkTiming(ctx: Context): void {
  for (const slide of ctx.slides()) {
    const timed = desc(slide.doc, NS.p, 'transition').filter((t) => t.getAttribute('advTm'));
    const looping = desc(slide.doc, NS.p, 'cTn').filter((c) => c.getAttribute('repeatCount') === 'indefinite' || c.getAttribute('repeatDur') === 'indefinite');
    if (!timed.length && !looping.length) continue;
    const seconds = timed[0] ? Number(timed[0].getAttribute('advTm')) / 1000 : 0;
    const parts = [
      timed.length ? `advances after ${seconds} seconds` : '',
      looping.length ? `${plural(looping.length, 'animation')} repeat without end` : '',
    ].filter(Boolean);
    if (ctx.report('timing', slide.number, { count: timed.length + looping.length, severity: 'fail', detail: `Slide ${parts.join(' and ')}.` })) {
      for (const t of timed) {
        t.removeAttribute('advTm');
        if (t.getAttribute('advClick') === '0') t.removeAttribute('advClick');
      }
      for (const c of looping) {
        c.removeAttribute('repeatCount');
        c.removeAttribute('repeatDur');
      }
      ctx.pkg.touch(slide.path);
    }
  }
  const props = ctx.pkg.xml('ppt/presProps.xml');
  const show = props ? desc(props, NS.p, 'showPr')[0] : undefined;
  if (show && (show.getAttribute('loop') === '1' || show.getAttribute('loop') === 'true')) {
    if (ctx.report('timing', 0, { count: 1, severity: 'fail', detail: 'The slide show is set to loop until someone presses Esc.' })) {
      show.removeAttribute('loop');
      ctx.pkg.touch('ppt/presProps.xml');
    }
  }
}

// --- Reduce motion ----------------------------------------------------------------

const ANIMATION = ['anim', 'animEffect', 'animMotion', 'animRot', 'animScale', 'animClr'];

export function checkMotion(ctx: Context): void {
  for (const slide of ctx.slides()) {
    const root = slide.doc.documentElement!;
    const transitions = [
      ...kids(root, NS.p, 'transition').filter((t) => kids(t).some((k) => k.localName !== 'extLst' && k.localName !== 'sndAc')),
      ...kids(root, NS.mc, 'AlternateContent').filter((alt) => desc(alt, NS.p, 'transition').length > 0),
    ];
    const timing = kid(root, NS.p, 'timing');
    const animations = timing ? ANIMATION.reduce((n, name) => n + desc(timing, NS.p, name).length, 0) : 0;
    if (!transitions.length && !animations) continue;
    // The same timing also starts and stops videos and sounds. Removing it
    // would stop them playing in the slide show, so on such slides the
    // animations are listed for the person to remove in PowerPoint.
    const playsMedia = !!timing && ['video', 'audio', 'cmd'].some((name) => desc(timing, NS.p, name).length > 0);
    const keepAnimations = animations > 0 && playsMedia;
    const parts = [transitions.length ? 'a slide transition' : '', animations ? plural(animations, 'animation effect') : ''].filter(Boolean);
    const detail = `Has ${parts.join(' and ')}.` + (keepAnimations ? ' The animations also play a video or sound on this slide, so they are not removed automatically; remove them in PowerPoint (Animations > None) and check that the media still plays.' : '');
    if (ctx.report('reduce-motion', slide.number, { count: transitions.length + animations, severity: 'suggestion', canFix: transitions.length > 0 || (animations > 0 && !keepAnimations), changes: transitions.length + (keepAnimations ? 0 : animations), detail })) {
      for (const t of transitions) remove(t);
      if (animations && timing && !keepAnimations) remove(timing);
      ctx.pkg.touch(slide.path);
    }
  }
}

// --- Backgrounds ----------------------------------------------------------------------

function isWhite(fill: Fill): boolean {
  return fill.kind === 'solid' && fill.rgb.every((c) => c >= 0xfc);
}

/**
 * The background colour in the settings, or null when the deck keeps its
 * own backgrounds (the default) or the Background colour change is off.
 */
export function chosenBackground(ctx: Context): RGB | null {
  const choice = ctx.settings.backgroundColour;
  if (!choice || choice === 'default' || !ctx.enabled('background-colour')) return null;
  const entry = BACKGROUND_COLOURS[choice];
  return entry ? hexToRgb(entry.hex) : null;
}

/**
 * Artwork may have an opaque matte. Its slide keeps the original backdrop,
 * including for logos inherited from a layout or master, even when siblings share it.
 */
const holdsPicture = (slide: Slide): boolean =>
  [slide.doc, slide.layout, slide.master].some((doc) => doc && desc(doc, NS.a, 'blip').length);

/** True when there are words to read on the slide itself: not only a footer or slide number, or a title added above the slide for screen readers. */
const hasTextToRead = (slide: Slide): boolean =>
  textBodies(slide.doc).some(({ body, shape }) => {
    if (shape.role === 'footer' || !kids(body, NS.a, 'p').some((p) => paragraphText(p).trim())) return false;
    const box = drawnBox(shape, slide);
    return !box || box.y + box.cy > 0;
  });

/** Groups slides by where their background is defined, so each part is changed once. */
export function backgroundSources(ctx: Context, keepsItsOwn = holdsPicture) {
  const groups = new Map<string, { path: string; slides: Slide[]; fill: Fill; source: string }>();
  for (const slide of ctx.slides()) {
    if (keepsItsOwn(slide)) continue;
    const { fill, source } = slideBackground(slide);
    const partPath = source === 'slide' ? slide.path : source === 'layout' ? slide.layoutPath! : slide.masterPath ?? slide.path;
    const key = partPath;
    const group = groups.get(key) ?? { path: partPath, slides: [], fill, source };
    group.slides.push(slide);
    groups.set(key, group);
  }
  return [...groups.values()];
}

function slideNumbers(slides: Slide[]): string {
  const n = slides.map((s) => s.number);
  return n.length === 1 ? `slide ${n[0]}` : `${n.length} slides`;
}

export function checkPlainBackgrounds(ctx: Context): void {
  for (const group of backgroundSources(ctx)) {
    if (group.fill.kind !== 'complex' || group.fill.type === 'unresolved') continue;
    const kind = group.fill.type === 'blipFill' ? 'a picture' : group.fill.type === 'pattFill' ? 'a pattern' : 'a gradient';
    const slideId = group.source === 'slide' ? group.slides[0]!.number : 0;
    ctx.markBackground('plain-backgrounds', slideId, group.slides);
    if (ctx.report('plain-backgrounds', slideId, {
      count: group.slides.length,
      severity: 'suggestion',
      detail: `Text sits on ${kind} on ${slideNumbers(group.slides)}.`,
    })) {
      for (const slide of group.slides) {
        // Pale text was readable on the old background. When its colour will
        // not be corrected afterwards, the slide keeps that background.
        const old = path(slide.doc.documentElement, NS.p, 'cSld', 'bg')?.cloneNode(true) as Element | undefined;
        const failing = contrastFailures(ctx, slide).length;
        setBackground(slide.doc, chosenBackground(ctx) ?? (ctx.enabled('soft-background') ? SOFT_BACKGROUND : [255, 255, 255]));
        if (!ctx.enabled('text-contrast') && contrastFailures(ctx, slide).length > failing) {
          const cSld = kid(slide.doc.documentElement!, NS.p, 'cSld')!;
          remove(kid(cSld, NS.p, 'bg')!);
          if (old) cSld.insertBefore(old, cSld.firstChild);
          const item = ctx.items.find((i) => i.id === `plain-backgrounds:${slideId}`)!;
          item.detail += ` Slide ${slide.number} keeps its background, because its text would be hard to read on a plain one and text contrast is not checked.`;
          if (!--item.changed) ctx.flag(item);
          continue;
        }
        ctx.pkg.touch(slide.path);
      }
    }
  }
}

export function checkSoftBackground(ctx: Context): void {
  // A chosen background colour wins, including white for autistic readers.
  if (chosenBackground(ctx)) return;
  // Text always gets the soft background, even beside a picture (Chris, 25
  // December 2026). A slide that is only a picture stays white.
  for (const group of backgroundSources(ctx, (slide) => holdsPicture(slide) && !hasTextToRead(slide))) {
    if (!isWhite(group.fill)) continue;
    const slideId = group.source === 'slide' ? group.slides[0]!.number : 0;
    ctx.markBackground('soft-background', slideId, group.slides);
    if (ctx.report('soft-background', slideId, {
      count: group.slides.length,
      severity: 'suggestion',
      detail: `Pure white background on ${slideNumbers(group.slides)}.`,
    })) {
      for (const slide of group.slides) {
        setBackground(slide.doc, SOFT_BACKGROUND);
        ctx.pkg.touch(slide.path);
      }
    }
  }
}

// --- Slide titles and reading order ---------------------------------------------------

function titleShape(slide: Slide): ShapeInfo | undefined {
  return shapes(slide.doc, { intoGroups: false }).find((s) => s.role === 'title');
}

export function suggestTitle(ctx: Context, slide: Slide): string {
  for (const shape of shapes(slide.doc)) {
    if (shape.role !== 'body' && shape.role !== 'subtitle') continue;
    const body = kid(shape.el, NS.p, 'txBody');
    if (!body) continue;
    for (const p of kids(body, NS.a, 'p')) {
      if (runs(p).some((r) => ctx.hiddenText.has(r))) continue;
      const text = paragraphText(p).replace(/^\s*[•◦▪‣●■–\-*]\s+/u, '').trim();
      if (!text || LEFTOVER_TEXT.test(text)) continue;
      // A bare web address makes a poor title: name the site instead.
      const link = text.match(/^(?:https?:\/\/)?(?:www\.)?([a-z0-9-]+(?:\.[a-z0-9-]+)+)(?:[/?#]\S*)?$/i);
      if (link) return `Link to ${link[1]}`;
      const words = text.split(/\s+/);
      const short = words.slice(0, 8).join(' ').replace(/[.,;:!?]+$/, '');
      return words.length > 8 ? `${short}…` : short;
    }
  }
  return `Slide ${slide.number}`;
}

const normalise = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

/** The language used most on a slide, else in the deck, else the deck's default, else ''. Used for text the engine writes from the slide's own words (titles) and for reading direction. */
export function mainLanguage(ctx: Context, slide: Slide, rest = () => deckLanguage(ctx)): string {
  return commonestLanguage([slide]) || rest();
}

function deckLanguage(ctx: Context): string {
  const defaults = ctx.presentation ? path(ctx.presentation.documentElement, NS.p, 'defaultTextStyle') : null;
  return commonestLanguage(ctx.pkg.slides) || (defaults ? desc(defaults, NS.a, 'defRPr').map((d) => d.getAttribute('lang')).find(Boolean) ?? '' : '');
}

function commonestLanguage(slides: Slide[]): string {
  const counts = new Map<string, number>();
  // Text the engine added is English whatever the deck, so it is not counted.
  for (const slide of slides.filter((s) => !isAddedSlide(s))) for (const shape of shapes(slide.doc, { intoGroups: true })) {
    if (isAddedSlideNumber(shape.name)) continue;
    for (const rPr of desc(shape.el, NS.a, 'rPr')) {
      const lang = rPr.getAttribute('lang');
      if (lang && !isContinuedLabel(rPr.parentNode as Element)) counts.set(lang, (counts.get(lang) ?? 0) + 1);
    }
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
}

/** Prompts and filler that templates leave behind. */
const LEFTOVER_TITLE = /^(click|tap) to (add|edit) (the )?(title|text|master title style)$|^(your )?title (goes )?here$|^lorem ipsum\b/i;

/** The same in the rest of a slide: a whole paragraph that is a prompt, or the start of the usual Latin filler. */
const LEFTOVER_TEXT = /^(double[- ])?(click|tap)( here| icon)? to (add|edit|insert|enter)( (a|an|the|your|master))?( (text|subtitle|content|notes|picture|image|caption|text styles))?[.…]*$|^((add|insert|type|enter|put) )?(your |some )?(sub)?(text|title|content) (goes )?here[.…]*$|^slide bullet text$|^lorem ipsum\b|\bdolor sit amet\b/i;

export function checkLeftoverText(ctx: Context): void {
  for (const slide of ctx.slides()) {
    if (isAddedSlide(slide)) continue;
    // Titles are left to checkTitles, which replaces them.
    const found = textBodies(slide.doc)
      .filter(({ shape }) => shape.role !== 'title')
      .flatMap(({ body }) => kids(body, NS.a, 'p').map((p) => ({ p, text: paragraphText(p).trim() })))
      .filter(({ text }) => LEFTOVER_TEXT.test(text));
    if (!found.length) continue;
    const examples = [...new Set(found.map(({ text }) => text))].slice(0, 3).map((t) => `“${t.length > 40 ? `${t.slice(0, 40).trimEnd()}…` : t}”`).join(', ');
    ctx.mark(`leftover-text:${slide.number}`, slide, found.map(({ p }) => p));
    ctx.report('leftover-text', slide.number, {
      count: found.length,
      severity: 'suggestion',
      canFix: false,
      detail: `${plural(found.length, 'paragraph')} that ${found.length === 1 ? 'looks' : 'look'} left over from a template: ${examples}. Replace or delete ${found.length === 1 ? 'it' : 'them'} in PowerPoint, unless ${found.length === 1 ? 'it is' : 'they are'} there on purpose.`,
    });
  }
}

/** Slide numbers in words, with runs joined: "2 to 5, 9". */
const numberRanges = (numbers: number[]): string =>
  numbers
    .filter((n, i) => numbers[i - 1] !== n - 1)
    .map((from) => {
      let to = from;
      while (numbers.includes(to + 1)) to++;
      return to > from ? `${from} to ${to}` : `${from}`;
    })
    .join(', ');

/** Good practice, not a WCAG criterion. One entry for the whole deck, because many decks have no notes at all. */
export function checkSpeakerNotes(ctx: Context): void {
  const missing: number[] = [];
  // The deck's first slide counts as a title slide: decks from Keynote do not mark theirs.
  const first = ctx.pkg.slides.find((s) => !isAddedSlide(s));
  for (const slide of ctx.slides()) {
    // Slides EverySlide added, including those that carry on from the one before, and title slides.
    if (isAddedSlide(slide) || slide === first || slide.layout?.documentElement?.getAttribute('type') === 'title') continue;
    const title = titleShape(slide);
    if (title?.placeholder?.type === 'ctrTitle' || (title && desc(title.el, NS.a, 'r').some(isContinuedLabel))) continue;
    const part = slide.rels.find((r) => r.type.endsWith('/notesSlide'))?.target;
    const notes = part ? ctx.pkg.xml(part) : null;
    if (!notes || !shapes(notes).some((s) => s.role !== 'footer' && shapeText(s.el))) missing.push(slide.number);
  }
  if (!missing.length) return;
  ctx.report('speaker-notes', 0, {
    count: missing.length,
    severity: 'suggestion',
    canFix: false,
    detail: `${plural(missing.length, 'slide')} with no speaker notes. In the original: ${missing.length === 1 ? 'slide' : 'slides'} ${numberRanges(missing)}. If you share the presentation, notes give the words you say to people who missed them or could not hear or follow them. This is good practice, not a WCAG requirement.`,
  });
}

export function checkTitles(ctx: Context): void {
  const seen = new Map<string, number>();
  // Every title already in the deck, so a written title never copies a later slide's.
  const taken = new Set(ctx.pkg.slides.map((s) => titleShape(s)).filter((t): t is ShapeInfo => !!t).map((t) => normalise(shapeText(t.el).replace(/\n/g, ' '))).filter(Boolean));
  for (const slide of ctx.slides()) {
    const shape = titleShape(slide);
    // A title that is an equation has no plain words, but writing one over it would lose it.
    if (shape && equations(shape.el).length) continue;
    const current = shape ? shapeText(shape.el).replace(/\n/g, ' ').trim() : '';
    const decision = ctx.options.titles?.[String(slide.number)];
    let problem: string | null = null;
    let suggestion = '';
    if (current && LEFTOVER_TITLE.test(current)) {
      problem = `The title is still the template’s “${current}”.`;
      suggestion = suggestTitle(ctx, slide);
    } else if (!current) {
      problem = shape ? 'The title placeholder is empty.' : 'This slide has no title.';
      suggestion = suggestTitle(ctx, slide);
    } else {
      const key = normalise(current);
      const times = (seen.get(key) ?? 0) + 1;
      seen.set(key, times);
      if (times > 1) {
        problem = `The title “${current}” is used on more than one slide.`;
        suggestion = `${current} (${times})`;
      }
    }
    if (!problem) continue;
    let text = decision?.text?.trim() || suggestion;
    // A written title must not repeat another slide's title (for example
    // several untitled slides that start with the same words). A title the
    // person checked is kept as they wrote it.
    if (!decision?.reviewed) text = uniqueTitle(text, seen, taken);
    else seen.set(normalise(text), (seen.get(normalise(text)) ?? 0) + 1);
    // With no one to check it (Shortcuts), an unchecked title is suggested
    // in a comment and the slide is listed, not changed.
    const commentOnly = !!ctx.options.suggestAsComments && !decision?.reviewed;
    if (shape) ctx.mark(`slide-titles:${slide.number}`, slide, [shape.el]);
    const fix = ctx.report('slide-titles', slide.number, {
      count: 1,
      severity: 'fail',
      detail: `${problem} Suggested title: “${text}”.`,
      suggestion: text,
      reviewed: decision?.reviewed ?? false,
      ...(commentOnly ? { canFix: false } : {}),
    });
    if (commentOnly && ctx.mode === 'apply' && ctx.enabled('slide-titles') && !ctx.options.excluded?.includes(`slide-titles:${slide.number}`)) {
      addSlideComment(ctx.pkg, slide, `${problem} Suggested title, not yet checked: “${text}”. If it fits, add it as the slide’s title. Screen readers use slide titles to move between slides.`, ctx.options.commentDate ?? '2026-01-01T00:00:00.000');
      ctx.pkg.touch(slide.path);
    }
    if (!fix) continue;
    if (shape) {
      const body = kid(shape.el, NS.p, 'txBody');
      if (body) setBodyText(body, text, mainLanguage(ctx, slide));
    } else {
      insertHiddenTitle(ctx, slide, text);
    }
    ctx.pkg.touch(slide.path);
  }
}

/**
 * The title, or "Title (2)", "Title (3)" and so on if a slide before this one
 * already uses it (or another slide's current title). Records the result.
 */
function uniqueTitle(text: string, seen: Map<string, number>, taken: Set<string>): string {
  const base = text.replace(/ \(\d+\)$/, '');
  let candidate = text;
  for (let n = 2; seen.has(normalise(candidate)) || taken.has(normalise(candidate)); n++) candidate = `${base} (${n})`;
  seen.set(normalise(candidate), 1);
  return candidate;
}

/** Size of titles added above the slide for screen readers, in hundredths of a point. */
export const HIDDEN_TITLE_SIZE = 800;

function insertHiddenTitle(ctx: Context, slide: Slide, text: string): void {
  const tree = spTree(slide.doc);
  if (!tree) return;
  const id = maxShapeId(slide.doc) + 1;
  const height = 685800; // 0.75 inch, placed above the slide so it is not seen in the show
  const xml = `<p:sp xmlns:p="${NS.p}" xmlns:a="${NS.a}"><p:nvSpPr><p:cNvPr id="${id}" name="Title ${id}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="0" y="-${height * 2}"/><a:ext cx="${ctx.pkg.slideWidth}" cy="${height}"/></a:xfrm></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p/></p:txBody></p:sp>`;
  const fragment = slide.doc.importNode(parseFragment(xml), true) as Element;
  const body = kid(fragment, NS.p, 'txBody')!;
  setBodyText(body, text, mainLanguage(ctx, slide));
  // The title is there for screen readers and the outline, not to be seen:
  // 8 pt, one line, anchored to the bottom of its box above the slide, so it
  // can never spill down onto the slide whatever the template's title size.
  // Its own height is left free under it: Quick Look ignores the box's inset
  // and draws the line 3 px below the box, which showed at the slide's edge.
  const bodyPr = kid(body, NS.a, 'bodyPr')!;
  bodyPr.setAttribute('anchor', 'b');
  bodyPr.setAttribute('wrap', 'square');
  for (const el of [...desc(body, NS.a, 'rPr'), ...desc(body, NS.a, 'endParaRPr')]) el.setAttribute('sz', String(HIDDEN_TITLE_SIZE));
  for (const run of desc(body, NS.a, 'r')) if (!kid(run, NS.a, 'rPr')) ensureRunProps(run).setAttribute('sz', String(HIDDEN_TITLE_SIZE));
  insertFirstShape(tree, fragment);
}

function parseFragment(xml: string): Element {
  return parseXml(xml).documentElement!;
}

function insertFirstShape(tree: Element, shape: Element): void {
  const after = kids(tree).filter((k) => k.localName === 'nvGrpSpPr' || k.localName === 'grpSpPr').pop();
  tree.insertBefore(shape, after ? after.nextSibling : tree.firstChild);
}

const RTL_LANGUAGES = /^(ar|he|fa|ur|ps|sd|ug|yi|dv|ckb)(-|$)/i;

type Box = { x: number; y: number; cx: number; cy: number };

/** True when one box is above the other: they share over a tenth of the narrower one's width. */
const inOneColumn = (a: Box, b: Box) => Math.min(a.x + a.cx, b.x + b.cx) - Math.max(a.x, b.x) > Math.min(a.cx, b.cx) / 10;

/**
 * Which of two boxes must be read first. 'either' when one is lower but
 * nearer the start of the line, so columns and rows give different answers.
 */
function readFirst(a: Box, b: Box, tolerance: number, rtl: boolean): 'a' | 'b' | 'either' | null {
  const lower = a.y - b.y;
  if (inOneColumn(a, b)) return Math.abs(lower) <= tolerance ? null : lower < 0 ? 'a' : 'b';
  const aStarts = rtl ? a.x + a.cx > b.x + b.cx : a.x < b.x;
  if (aStarts) return lower <= tolerance ? 'a' : 'either';
  return -lower <= tolerance ? 'b' : 'either';
}

/**
 * Full reading order: the title first, then the content from top to bottom
 * and in reading direction across each row, then date, footer and slide
 * number last. The order of shapes in the file is also their stacking order,
 * so two shapes that overlap (or whose position is unknown) always keep their
 * original order: text never ends up hidden behind a shape. That includes the
 * title: it goes first unless that would put it behind a shape it overlaps.
 * Content already in a sensible order, by column or by row, is left alone.
 */
export function checkReadingOrder(ctx: Context): void {
  const rowTolerance = ctx.pkg.slideHeight * 0.05;
  // Moving shapes changes no language, so the deck's is worked out once.
  let deck: string | undefined;
  for (const slide of ctx.slides()) {
    // A person's own order is applied at the end (see reading.ts).
    if (ctx.mode === 'apply' && ctx.options.readingOrder?.[String(slide.number)]) continue;
    const tree = spTree(slide.doc);
    if (!tree) continue;
    const content = kids(tree).filter((k) => k.nodeType === 1 && !['nvGrpSpPr', 'grpSpPr', 'extLst'].includes(k.localName ?? ''));
    if (content.length < 2) continue;
    const entries = content.map((el, index) => {
      const info = shapeInfo(el);
      const box = el.localName === 'AlternateContent' ? null : drawnBox(info, slide);
      const band = info.role === 'title' ? 0 : info.role === 'footer' ? 2 : 1;
      return { el, index, info, box, band, rank: 0, text: desc(el, NS.a, 't').some((t) => t.textContent?.trim()) };
    });

    const overlaps = (a: (typeof entries)[number], b: (typeof entries)[number]) => {
      if (!a.box || !b.box) return true;
      return a.box.x < b.box.x + b.box.cx && b.box.x < a.box.x + a.box.cx && a.box.y < b.box.y + b.box.cy && b.box.y < a.box.y + a.box.cy;
    };

    // Desired order, ignoring stacking: band, then rows top to bottom, then
    // across each row. Shapes with no known position keep their place.
    const placed = entries.filter((e) => e.band === 1 && e.box).sort((a, b) => a.box!.y - b.box!.y);
    const rows: (typeof entries)[] = [];
    for (const e of placed) {
      const row = rows[rows.length - 1];
      if (row && e.box!.y - row[0]!.box!.y <= rowTolerance) row.push(e);
      else rows.push([e]);
    }
    let rank = 0;
    // Reading direction only matters where shapes sit side by side.
    const rtl = placed.some((a, i) => placed.slice(i + 1).some((b) => !inOneColumn(a.box!, b.box!)))
      && RTL_LANGUAGES.test(mainLanguage(ctx, slide, () => (deck ??= deckLanguage(ctx))));
    for (const row of rows) {
      row.sort((a, b) => (rtl ? b.box!.x + b.box!.cx - (a.box!.x + a.box!.cx) : a.box!.x - b.box!.x));
      for (const e of row) e.rank = ++rank;
    }

    // Side-by-side text can be read down each column or across each row, and
    // only the author knows which. An order that works either way is kept. A
    // wrong one is sorted into rows when that is the one possible order;
    // otherwise only shapes above and below each other are put right.
    const read = placed.filter((e) => e.text || !['sp', 'cxnSp'].includes(e.el.localName!)).sort((a, b) => a.index - b.index);
    const first = (a: (typeof entries)[number], b: (typeof entries)[number]) => (overlaps(a, b) ? null : readFirst(a.box!, b.box!, rowTolerance, rtl));
    const isWrong = (list: typeof entries) => list.some((a, i) => list.slice(i + 1).some((b) => first(a, b) === 'b'));
    const inRows = read.every((e, i) => i === 0 || read[i - 1]!.rank < e.rank);
    const wrong = !inRows && isWrong(read);
    const keep = !inRows && (!wrong || read.some((a, i) => read.slice(i + 1).some((b) => (a.text || b.text) && first(a, b) === 'either')));
    let sorted = read;
    if (keep && wrong) {
      sorted = [];
      for (const e of read) {
        const at = sorted.findIndex((other) => inOneColumn(e.box!, other.box!) && first(e, other) === 'a');
        sorted.splice(at < 0 ? sorted.length : at, 0, e);
      }
    }
    const ask = keep && isWrong(sorted);
    if (keep) {
      for (const e of placed) e.rank = e.index;
      sorted.forEach((e, i) => { e.rank = read[i]!.index; });
    }

    for (const e of entries) {
      if (e.band === 0) e.rank = -1e6 + e.index;
      else if (e.band === 2) e.rank = 1e6 + e.index;
      else if (!e.box) e.rank = e.index; // refined below by constraints
    }

    // Constrained ordering: a shape cannot move in front of an earlier shape
    // it overlaps, or past one whose position is unknown. This holds for the
    // title too: moving it earlier would draw it under a banner or picture
    // that sits behind it, and hide it.
    // Each shape waits for the earlier shapes it overlaps. Counting them once
    // keeps this quadratic, so slides with thousands of shapes stay quick.
    const waitingFor = entries.map(() => 0);
    const holds: number[][] = entries.map(() => []);
    for (let i = 0; i < entries.length; i++) {
      for (let j = i + 1; j < entries.length; j++) {
        if (overlaps(entries[i]!, entries[j]!)) {
          waitingFor[j]!++;
          holds[i]!.push(j);
        }
      }
    }
    const placedYet = entries.map(() => false);
    const order: typeof entries = [];
    while (order.length < entries.length) {
      let next = -1;
      for (let i = 0; i < entries.length; i++) {
        if (placedYet[i] || waitingFor[i]! > 0) continue;
        if (next < 0 || entries[i]!.rank < entries[next]!.rank) next = i; // ties keep file order
      }
      placedYet[next] = true;
      order.push(entries[next]!);
      for (const j of holds[next]!) waitingFor[j]!--;
    }
    const moved = order.some((e, i) => e.index !== i);
    if (!moved && !ask) continue;

    const titleMoved = entries.some((e) => e.band === 0 && order.indexOf(e) < e.index);
    const footerMoved = entries.some((e) => e.band === 2 && order.indexOf(e) !== e.index);
    const parts = [titleMoved ? 'the title first' : null, !keep ? 'the content from top to bottom' : sorted.some((e, i) => e !== read[i]) ? 'each column from top to bottom' : null, footerMoved ? 'the date, footer and slide number last' : null].filter(Boolean);
    const detail = [
      moved && `Screen readers will read ${parts.join(', then ')}.`,
      ask && 'The order of the side-by-side content looks wrong, but it could be read down each column or across each row, so the columns have not been moved. Check it under Reading order in Preview, or in PowerPoint’s Reading Order pane.',
    ].filter(Boolean).join(' ');
    if (ctx.report('reading-order', slide.number, { count: 1, severity: moved ? 'fail' : 'review', canFix: moved, detail, ...(ask ? { reviewed: !!ctx.options.reviewed?.includes(`reading-order:${slide.number}`) } : {}) })) {
      const anchor = kids(tree).find((k) => k.localName === 'extLst') ?? null;
      for (const e of order) tree.insertBefore(e.el, anchor);
      ctx.pkg.touch(slide.path);
    }
  }
}

// --- Alternative text -------------------------------------------------------------------

export interface ImageInfo {
  key: string;
  slide: number;
  shapeId: number;
  name: string;
  kind: 'picture' | 'chart' | 'diagram' | 'video' | 'equation';
  mediaPath: string | null;
  altText: string;
  decorative: boolean;
  needsAltText: boolean;
  chartTitle?: string;
  /** The video file, for a video in the deck that has no captions yet. Linked and online videos cannot be given any here. */
  videoPath?: string;
  /** A draft worked out from a chart's data or an equation, for a person to check. */
  suggestion?: string;
}

const POOR_ALT = [/description automatically generated/i, /AI[- ]generated content may be incorrect/i, /^(picture|image|graphic|photo|chart|diagram)\s*\d*$/i, /\.(png|jpe?g|gif|bmp|tiff?|svg|emf|wmf)$/i];

function graphicKind(el: Element): ImageInfo['kind'] | null {
  if (el.localName === 'pic') return desc(el, NS.a, 'videoFile').length > 0 ? 'video' : 'picture';
  if (el.localName === 'graphicFrame') {
    const uri = desc(el, NS.a, 'graphicData')[0]?.getAttribute('uri') ?? '';
    if (uri.endsWith('/chart') || uri.includes('chartex')) return 'chart';
    if (uri.endsWith('/diagram')) return 'diagram';
    if (isOldEquation(el)) return 'equation';
  }
  if (el.localName === 'sp' && equations(el).length) return 'equation';
  return null;
}

function chartPart(slide: Slide, el: Element): string | null {
  const chart = desc(el, NS.c, 'chart')[0] ?? desc(el, NS.cx, 'chart')[0];
  const rid = chart?.getAttributeNS(NS.r, 'id');
  return slide.rels.find((r) => r.id === rid)?.target ?? null;
}

export function listImages(ctx: Context, slide: Slide): ImageInfo[] {
  return slideImages(ctx, slide).map(({ info, shape }) => {
    if (!info.needsAltText) return info;
    const part = info.kind === 'chart' ? chartPart(slide, shape.el) : null;
    const doc = part ? ctx.pkg.xml(part) : null;
    const suggestion = doc ? describeChart(doc) : info.kind === 'equation' ? describeEquations(shape.el) : null;
    return suggestion ? { ...info, suggestion } : info;
  });
}

/**
 * Images with the shape each belongs to. The key is s{slide}:{shape id}.
 * Copied slides and some apps repeat shape ids, so a repeated id gets a
 * suffix (s2:5.2 for the second shape 5) and every image keeps its own key.
 */
export function slideImages(ctx: Context, slide: Slide): { info: ImageInfo; shape: ShapeInfo }[] {
  const out: { info: ImageInfo; shape: ShapeInfo }[] = [];
  const seen = new Map<number, number>();
  for (const shape of shapes(slide.doc)) {
    const kind = graphicKind(shape.el);
    if (!kind || !shape.cNvPr) continue;
    const times = (seen.get(shape.id) ?? 0) + 1;
    seen.set(shape.id, times);
    const blip = desc(shape.el, NS.a, 'blip')[0];
    const rid = blip?.getAttributeNS(NS.r, 'embed');
    const mediaPath = slide.rels.find((r) => r.id === rid)?.target ?? null;
    const altText = (shape.cNvPr.getAttribute('descr') ?? '').trim();
    const decorative = isDecorative(shape.cNvPr);
    const info: ImageInfo = {
      key: ctx.imageKeys.get(shape.cNvPr) ?? (times === 1 ? `s${slide.number}:${shape.id}` : `s${slide.number}:${shape.id}.${times}`),
      slide: slide.number,
      shapeId: shape.id,
      name: shape.name,
      kind,
      mediaPath,
      altText,
      decorative,
      needsAltText: !decorative && (!altText || POOR_ALT.some((re) => re.test(altText))),
    };
    if (kind === 'chart') {
      const part = chartPart(slide, shape.el);
      const doc = part ? ctx.pkg.xml(part) : null;
      const title = doc ? chartTitle(doc) : '';
      if (title) info.chartTitle = title;
    }
    if (kind === 'video' && !hasCaptions(shape.el)) {
      const path = videoPath(slide, shape.el);
      if (path) info.videoPath = path;
    }
    out.push({ info, shape });
  }
  return out;
}

/**
 * Fixes every image's key before any check changes the slides, so that the
 * keys apply() uses are the ones analyse() gave out.
 */
export function rememberImageKeys(ctx: Context): void {
  for (const slide of ctx.pkg.slides) {
    for (const { info, shape } of slideImages(ctx, slide)) if (shape.cNvPr) ctx.imageKeys.set(shape.cNvPr, info.key);
  }
}

/** Longest alt text that is still a short description, in characters. */
export const LONG_ALT_TEXT = 250;

const squash = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/**
 * Notes on alt text that is already there but may not help: too long, or a
 * copy of words already on the slide (so a screen reader reads them twice).
 * Never changed automatically; listed for the person to check. The shapes
 * they are about are added to `listed`.
 */
export function altTextNotes(slide: Slide, images: { info: ImageInfo; shape: ShapeInfo }[], listed: Element[] = []): string[] {
  const slideText = squash(textBodies(slide.doc).flatMap(({ body }) => kids(body, NS.a, 'p').map(paragraphText)).join(' '));
  const notes: string[] = [];
  const long = images.filter(({ info: i }) => !i.needsAltText && !i.decorative && i.altText.length > LONG_ALT_TEXT);
  if (long.length) notes.push(`${plural(long.length, 'image')} with alt text over ${LONG_ALT_TEXT} characters. Keep alt text short and put detail on the slide or in the notes.`);
  const repeats = images.filter(({ info: i }) => {
    if (i.needsAltText || i.decorative) return false;
    const alt = squash(i.altText);
    return alt.split(' ').length >= 3 && slideText.includes(alt);
  });
  if (repeats.length) notes.push(`${plural(repeats.length, 'image')} with alt text that repeats words already on the slide, so a screen reader reads them twice. Describe what the image adds instead, or mark it as decorative.`);
  const diagrams = undescribedDiagrams(slide);
  if (diagrams.size) notes.push(`${plural(diagrams.size, 'group')} of shapes with no alt text, which may be a diagram. Screen readers do not say how the shapes relate. Give ${diagrams.size === 1 ? 'the group' : 'each group'} alt text that says what it shows, or mark it as decorative if it has no words and adds nothing.`);
  const unspoken = shapes(slide.doc).filter((s) => mayCarryMeaning(s, diagrams));
  const undescribed = unspoken.length;
  listed.push(...[...long, ...repeats].map((i) => i.shape.el), ...diagrams, ...unspoken.map((s) => s.el));
  if (undescribed) notes.push(`${plural(undescribed, 'shape')} with no words or alt text, such as an arrow or drawing, which screen readers skip. Describe ${undescribed === 1 ? 'it if it means' : 'any that mean'} something, or mark ${undescribed === 1 ? 'it' : 'the rest'} as decorative.`);
  return notes;
}

/** Shapes used as panels, lines and frames, which seldom mean anything themselves. */
const PLAIN_SHAPE = /^(rect|line|ellipse|round\w*Rect|snip\w*Rect|\w*Connector\d*|\w*(Bracket|Brace)|frame|actionButton\w*)$/;

/** True when the shape, or a group it is in, is described, marked as decorative or already listed as a diagram. */
function spokenFor(shape: ShapeInfo, diagrams: Set<Element>): boolean {
  for (let el = shape.el as Element | null; el && (el === shape.el || el.localName === 'grpSp'); el = el.parentNode as Element | null) {
    const { cNvPr } = shapeInfo(el);
    if (diagrams.has(el) || (cNvPr && (cNvPr.getAttribute('descr')?.trim() || isDecorative(cNvPr)))) return true;
  }
  return false;
}

/** True when a shape has a fill or an outline of its own, unlike a plain text box. */
function isDrawn({ el }: ShapeInfo): boolean {
  const styled = !!kid(el, NS.p, 'style');
  const painted = (props: Element | null) => {
    const fill = props && kids(props, NS.a).find((k) => k.localName!.endsWith('Fill'));
    return fill ? fill.localName !== 'noFill' : styled;
  };
  const spPr = kid(el, NS.p, 'spPr');
  return painted(spPr) || painted(kid(spPr, NS.a, 'ln'));
}

/**
 * Groups that look like a diagram and that nobody has described: three or more
 * drawn shapes, or two circles (a Venn diagram). Fewer is usually a panel
 * behind text. The numbers are this tool's choice. A group inside a listed one
 * is not listed again. Groups with a picture, chart or table are left out:
 * most are a picture with marks on it, and the picture needs its own alt text.
 */
function undescribedDiagrams(slide: Slide): Set<Element> {
  const found = new Set<Element>();
  for (const group of shapes(slide.doc)) {
    if (group.kind !== 'grpSp' || spokenFor(group, found)) continue;
    if (desc(group.el, NS.p, 'pic').length || desc(group.el, NS.p, 'graphicFrame').length) continue;
    const drawn = [...desc(group.el, NS.p, 'sp'), ...desc(group.el, NS.p, 'cxnSp')].map(shapeInfo).filter((s) => isDrawn(s) && !spokenFor(s, found));
    const circles = drawn.filter((s) => desc(s.el, NS.a, 'prstGeom')[0]?.getAttribute('prst') === 'ellipse');
    if (drawn.length > 2 || circles.length > 1) found.add(group.el);
  }
  return found;
}

/** An arrow, symbol or drawing with no words that nobody has described or marked as decorative. */
function mayCarryMeaning(shape: ShapeInfo, diagrams: Set<Element>): boolean {
  if (shape.kind !== 'sp' || shape.placeholder || !shape.cNvPr) return false;
  if (shapeText(shape.el).trim() || equations(shape.el).length) return false;
  const spPr = kid(shape.el, NS.p, 'spPr');
  const preset = spPr ? kid(spPr, NS.a, 'prstGeom') : null;
  if (!spPr || (preset ? PLAIN_SHAPE.test(preset.getAttribute('prst') ?? '') : !kid(spPr, NS.a, 'custGeom'))) return false;
  return !spokenFor(shape, diagrams);
}

export function checkAltText(ctx: Context): void {
  for (const slide of ctx.slides()) {
    const found = slideImages(ctx, slide).filter((i) => i.info.needsAltText);
    const missing = found.map((i) => i.info);
    const listed: Element[] = [];
    const notes = altTextNotes(slide, slideImages(ctx, slide), listed);
    if (missing.length || notes.length) ctx.mark(`alt-text:${slide.number}`, slide, [...found.map((i) => i.shape.el), ...listed]);
    for (const { info, shape } of found) ctx.mark(info.key, slide, [shape.el]);
    if (!missing.length) {
      if (notes.length) ctx.report('alt-text', slide.number, { count: notes.length, severity: 'review', canFix: false, detail: notes.join(' ') });
      continue;
    }
    // With no one to check them (Shortcuts), unchecked suggestions go in a
    // comment on the slide instead of the image's alt text.
    const commentOnly = !!ctx.options.suggestAsComments;
    const usable = (d: AltTextDecision | undefined) => !!d && (!commentOnly || d.reviewed);
    const decisions = missing.map((i) => { const d = ctx.options.altText?.[i.key]; return usable(d) ? d : undefined; });
    const answered = decisions.filter((d) => d && (d.decorative || d.text.trim()));
    const allReviewed = decisions.every((d) => d?.reviewed);
    const left = decisions.filter((d) => !d?.reviewed || !(d.decorative || d.text.trim())).length;
    const sums = missing.filter((i) => i.kind === 'equation').length;
    const images = missing.length - sums;
    const fix = ctx.report('alt-text', slide.number, {
      count: missing.length,
      // Some screen readers read PowerPoint's own equations, so one without words is not a certain failure.
      severity: images ? 'fail' : 'review',
      detail:
        [images && `${plural(images, 'image')} without useful alt text.`, sums && `${plural(sums, 'equation')} with no description in words, which not every screen reader can read.`].filter(Boolean).join(' ') +
        (ctx.mode === 'apply' ? ` ${answered.length} ${answered.length === 1 ? 'has' : 'have'} alt text now${allReviewed ? '' : '; automatic suggestions still need checking'}.` : '') +
        (notes.length ? ` ${notes.join(' ')}` : ''),
      // Nothing changes until someone (or the Mac's suggester) gives alt
      // text: until then the images are listed, not counted as changed.
      canFix: answered.length > 0,
      changes: answered.length,
      reviewed: !left,
      left,
    });
    if (commentOnly && ctx.mode === 'apply' && ctx.enabled('alt-text') && !ctx.options.excluded?.includes(`alt-text:${slide.number}`)) {
      const unchecked = missing.filter((i) => { const d = ctx.options.altText?.[i.key]; return d && !d.reviewed && !d.decorative && d.text.trim(); });
      for (const image of unchecked) {
        const text = ctx.options.altText![image.key]!.text.trim();
        addSlideComment(ctx.pkg, slide, `Suggested alt text for the ${image.kind === 'equation' ? 'equation' : 'image'} “${image.name}”, not yet checked: “${text}”. Compare it with the slide, correct it, then add it as its Alt Text in PowerPoint.`, ctx.options.commentDate ?? '2026-01-01T00:00:00.000');
      }
      if (unchecked.length) ctx.pkg.touch(slide.path);
    }
    if (!fix) continue;
    for (const { info: image, shape } of found) {
      const decision = decisions[missing.indexOf(image)];
      if (!decision || !shape.cNvPr) continue;
      if (decision.decorative) {
        shape.cNvPr.setAttribute('descr', '');
        setDecorative(shape.cNvPr, true);
      } else if (decision.text.trim()) {
        shape.cNvPr.setAttribute('descr', decision.text.trim());
        setDecorative(shape.cNvPr, false);
      }
    }
    ctx.pkg.touch(slide.path);
  }
}

// --- Link text ----------------------------------------------------------------------------

const VAGUE_LINK = /^(click here|here|click|link|this link|more|read more|learn more|this|go|website|web site)$/i;

export function checkLinkText(ctx: Context): void {
  const destinations = new Map<string, Set<string>>();
  for (const slide of ctx.slides()) {
    const found: Element[] = [];
    const vague: string[] = [];
    const shared: string[] = [];
    for (const link of desc(slide.doc, NS.a, 'hlinkClick')) {
      const rPr = link.parentNode as Element;
      if (rPr.localName !== 'rPr') continue;
      const text = (kid(rPr.parentNode as Element, NS.a, 't')?.textContent ?? '').trim();
      if (VAGUE_LINK.test(text) || /^(https?:\/\/|www\.)/i.test(text)) { vague.push(text); found.push(link); }
      else if (ctx.settings.wcagLevel === 'AAA' && text) {
        const rid = link.getAttributeNS(NS.r, 'id');
        const target = slide.rels.find((r) => r.id === rid)?.target ?? link.getAttribute('action') ?? '';
        const places = destinations.get(normalise(text)) ?? new Set<string>();
        destinations.set(normalise(text), places.add(target));
        if (places.size > 1 && [...places][0] !== target) { shared.push(text); found.push(link); }
      }
    }
    if (found.length) ctx.mark(`link-text:${slide.number}`, slide, found);
    if (shared.length) {
      ctx.report('link-text', slide.number, {
        count: shared.length, severity: 'fail', canFix: false,
        detail: `Links with the same words as an earlier link that goes somewhere else: ${[...new Set(shared)].slice(0, 3).map((t) => `“${t.slice(0, 40)}”`).join(', ')}.`,
      });
    }
    if (!vague.length) continue;
    ctx.report('link-text', slide.number, {
      count: vague.length,
      severity: 'fail',
      canFix: false,
      detail: `Links that do not say where they go: ${vague.slice(0, 3).map((t) => `“${t.length > 40 ? `${t.slice(0, 40)}…` : t}”`).join(', ')}.`,
    });
  }
}

// --- Colour-only charts, captions and flashing -------------------------------------------

export function checkCharts(ctx: Context): void {
  for (const slide of ctx.slides()) {
    const unlabelled: Element[] = [];
    for (const shape of shapes(slide.doc)) {
      if (graphicKind(shape.el) !== 'chart') continue;
      const part = chartPart(slide, shape.el);
      const doc = part ? ctx.pkg.xml(part) : null;
      if (!doc) continue;
      const labelled = ['showVal', 'showCatName', 'showPercent', 'showSerName'].some((name) =>
        desc(doc, NS.c, name).some((el) => el.getAttribute('val') === '1' || el.getAttribute('val') === 'true'),
      ) || desc(doc, NS.cx, 'dataLabels').length > 0;
      if (!labelled) unlabelled.push(shape.el);
    }
    if (!unlabelled.length) continue;
    ctx.mark(`colour-only:${slide.number}`, slide, unlabelled);
    ctx.report('colour-only', slide.number, {
      count: unlabelled.length,
      severity: 'review',
      canFix: false,
      detail: `${plural(unlabelled.length, 'chart')} with no data labels. Check that the chart makes sense without colour, and add labels or patterns if not.`,
    });
  }
}

export function checkMedia(ctx: Context): void {
  for (const slide of ctx.slides()) {
    const images = slideImages(ctx, slide);
    const videos = images.filter((i) => i.info.kind === 'video');
    const bare = videos.filter((i) => !hasCaptions(i.shape.el));
    if (bare.length) {
      const written = bare.map(({ info, shape }) => {
        const decision = info.videoPath ? ctx.options.captions?.[info.key] : undefined;
        // With no one to check them (Shortcuts), captions nobody has checked are left out.
        const cues = decision && (decision.reviewed || !ctx.options.suggestAsComments) ? readCaptions(decision.text).cues : [];
        return { shape, cues, lang: decision?.lang ?? '', reviewed: !!decision?.reviewed && cues.length > 0 };
      });
      const added = written.filter((w) => w.cues.length);
      const left = ctx.options.reviewed?.includes(`captions:${slide.number}`) ? 0 : written.filter((w) => !w.reviewed).length;
      ctx.mark(`captions:${slide.number}`, slide, bare.map((i) => i.shape.el));
      for (const { info, shape } of bare) ctx.mark(info.key, slide, [shape.el]);
      if (ctx.report('captions', slide.number, {
        count: bare.length,
        severity: 'review',
        canFix: added.length > 0,
        changes: added.length,
        reviewed: !left,
        left,
        detail: `${plural(bare.length, 'video')} with no caption track.` +
          (added.length ? ` Captions added to ${added.length}${added.some((w) => !w.reviewed) ? '; automatic captions still need checking against the video' : ''}.` : '') +
          (added.length < bare.length ? ' Add captions, or check that they are part of the picture.' : ''),
      })) {
        for (const { shape, cues, lang } of added) addCaptions(ctx.pkg, slide, shape.el, cues, /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(lang) ? lang : mainLanguage(ctx, slide) || ENGINE_TEXT_LANGUAGE);
        ctx.pkg.touch(slide.path);
      }
    }
    const gifs = images.filter(({ info: i }) => i.mediaPath?.toLowerCase().endsWith('.gif') && isAnimatedGif(ctx.pkg.bytes(i.mediaPath)));
    if (gifs.length || videos.length) {
      const parts = [gifs.length ? plural(gifs.length, 'animated GIF') : '', videos.length ? plural(videos.length, 'video') : ''].filter(Boolean);
      ctx.mark(`flashing:${slide.number}`, slide, [...gifs, ...videos].map((i) => i.shape.el));
      ctx.report('flashing', slide.number, { count: gifs.length + videos.length, severity: 'review', canFix: false, detail: `${parts.join(' and ')}. Check that nothing flashes more than three times a second${ctx.settings.wcagLevel === 'AAA' ? ', however small or faint the flash' : ''}.` });
    }
  }
}

export function isAnimatedGif(bytes: Uint8Array | undefined): boolean {
  if (!bytes) return false;
  let frames = 0;
  // indexOf is built in, so a large picture is searched quickly.
  for (let i = bytes.indexOf(0x21); i >= 0 && i < bytes.length - 3; i = bytes.indexOf(0x21, i + 1)) {
    // Graphic Control Extension: 0x21 0xF9 0x04
    if (bytes[i + 1] === 0xf9 && bytes[i + 2] === 0x04) {
      frames++;
      if (frames > 1) return true;
    }
  }
  return false;
}

// --- Busy slides ---------------------------------------------------------------------------

/**
 * Objects a reader has to take in: text boxes with text, filled shapes,
 * pictures, charts, tables and groups (a group counts once). Titles, footers,
 * slide numbers, lines and hidden shapes are not counted.
 */
export function objectCount(slide: Slide): number {
  let count = 0;
  for (const shape of shapes(slide.doc, { intoGroups: false })) {
    if (shape.role === 'title' || shape.role === 'footer' || shape.kind === 'cxnSp') continue;
    if (shape.cNvPr?.getAttribute('hidden') === '1') continue;
    if (shape.kind === 'sp') {
      const hasText = !!shapeText(shape.el).trim();
      const fill = kid(kid(shape.el, NS.p, 'spPr'), NS.a, 'noFill') ? null : fillOf(kid(shape.el, NS.p, 'spPr'), slide) ?? (path(shape.el, NS.p, 'style', 'fillRef') ? 'themed' : null);
      if (!hasText && (!fill || (typeof fill === 'object' && fill.kind === 'none'))) continue;
    }
    count++;
  }
  return count;
}

export function checkBusySlides(ctx: Context): void {
  const limit = ctx.settings.busySlideWords;
  const objectLimit = ctx.settings.busySlideObjects;
  for (const slide of ctx.slides()) {
    if (isAddedSlide(slide)) continue;
    let words = 0;
    for (const shape of shapes(slide.doc)) {
      if (shape.role === 'title' || shape.role === 'footer') continue;
      if (shape.kind === 'sp') words += wordCount(shapeText(shape.el));
      if (shape.kind === 'graphicFrame') words += wordCount(desc(shape.el, NS.a, 't').map((t) => t.textContent ?? '').join(' '));
    }
    const objects = objectCount(slide);
    if (words <= limit && objects <= objectLimit) continue;
    const parts = [words > limit ? `${words} words, more than ${limit}` : '', objects > objectLimit ? `${objects} objects, more than ${objectLimit}` : ''].filter(Boolean);
    ctx.mark(`busy-slides:${slide.number}`, slide, 'slide');
    ctx.report('busy-slides', slide.number, { count: 1, severity: 'suggestion', canFix: false, detail: `${parts.join('; ')}. Consider splitting this slide.` });
  }
}

// --- Slide numbers ------------------------------------------------------------------------

const NUMBER_SHAPE_NAME = ADDED_SLIDE_NUMBER;

/**
 * True when the slide already shows a slide number: a slide-number
 * placeholder, or a slide-number field typed into any text. (A number on the
 * layout or master only shows when the slide has its own placeholder.)
 */
function showsSlideNumber(slide: Slide): boolean {
  if (shapes(slide.doc).some((s) => isAddedSlideNumber(s.name) || s.placeholder?.type === 'sldNum')) return true;
  return desc(slide.doc, NS.a, 'fld').some((f) => f.getAttribute('type') === 'slidenum');
}

export function checkSlideNumbers(ctx: Context): void {
  // The review slide is meant to be deleted, so it is neither numbered nor
  // counted. An overview slide added on this run becomes slide 1.
  const reviewSlides = ctx.pkg.slides.filter(isReviewSlide).length;
  const shift = ctx.overview ? 1 : 0;
  const total = ctx.pkg.slides.length - reviewSlides + shift;
  for (const slide of ctx.slides()) {
    if (isReviewSlide(slide) || showsSlideNumber(slide)) continue;
    const shown = slide.number - reviewSlides + shift;
    if (!ctx.report('slide-numbers', slide.number, { count: 1, severity: 'suggestion', detail: `Adds “Slide ${shown} of ${total}”.` })) continue;
    const tree = spTree(slide.doc);
    if (!tree) continue;
    const bg = slideBackground(slide).fill;
    const colour = bg.kind === 'solid' ? bestTextColour(bg.rgb, ctx.contrastNeeded(true)) : DARK_TEXT;
    const inch = 914400 * ctx.pkg.scale;
    const cx = Math.round(2.6 * inch);
    const cy = Math.round(0.5 * inch);
    const x = ctx.pkg.slideWidth - cx - Math.round(0.2 * inch);
    const y = ctx.pkg.slideHeight - cy - Math.round(0.1 * inch);
    const font = ctx.enabled('dyslexia-font') ? `<a:latin typeface="${escapeXml(ctx.settings.font)}"/>` : '';
    const rPr = `<a:rPr lang="${ENGINE_TEXT_LANGUAGE}" sz="${Math.round(1800 * ctx.pkg.scale)}" dirty="0"><a:solidFill><a:srgbClr val="000000"/></a:solidFill>${font}</a:rPr>`;
    // Plain text, numbered as in the finished deck: a "Slides to review"
    // slide added at the start is meant to be deleted. (A slide-number field
    // would follow later edits, but viewers that ignore the deck's first
    // slide number, such as some previews, would then show the wrong number.)
    const xml =
      `<p:sp xmlns:p="${NS.p}" xmlns:a="${NS.a}"><p:nvSpPr><p:cNvPr id="${maxShapeId(slide.doc) + 1}" name="${NUMBER_SHAPE_NAME}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>` +
      `<p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>` +
      `<p:txBody><a:bodyPr wrap="none" anchor="b"/><a:lstStyle/><a:p><a:pPr algn="r"/>` +
      `<a:r>${rPr}<a:t>Slide ${shown} of ${total}</a:t></a:r>` +
      `</a:p></p:txBody></p:sp>`;
    const el = slide.doc.importNode(parseFragment(xml), true) as Element;
    for (const props of desc(el, NS.a, 'rPr')) props.replaceChild(solidFill(slide.doc, colour), kid(props, NS.a, 'solidFill')!);
    tree.appendChild(el); // last in reading order
    ctx.mark(`slide-numbers:${slide.number}`, slide, [el]);
    ctx.pkg.touch(slide.path);
  }
}

const escapeXml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// --- Non-text contrast --------------------------------------------------------------------

export function checkNonTextContrast(ctx: Context): void {
  for (const slide of ctx.slides()) {
    const weak: { spPr: Element; ln: Element | null; colour: RGB }[] = [];
    let lowest = 21;
    for (const shape of shapes(slide.doc)) {
      if (shape.kind !== 'sp' && shape.kind !== 'cxnSp') continue;
      const spPr = kid(shape.el, NS.p, 'spPr');
      if (!spPr) continue;
      const ln = kid(spPr, NS.a, 'ln');
      let lineColour: RGB | null = null;
      const lineFill = ln ? fillOf(ln, slide) : undefined;
      if (lineFill?.kind === 'solid') lineColour = lineFill.rgb;
      else if (!lineFill) {
        const lnRef = path(shape.el, NS.p, 'style', 'lnRef');
        if (lnRef && Number(lnRef.getAttribute('idx') ?? 0) > 0) lineColour = resolveColour(kids(lnRef, NS.a)[0], slide);
      }
      if (!lineColour) continue;
      // A line on a band or panel is seen against that, not the slide.
      const bg = fillBehind(shape, slide);
      if (bg.kind !== 'solid') continue;
      const ownFill = fillOf(spPr, slide);
      if (ownFill?.kind === 'solid' && contrast(ownFill.rgb, bg.rgb) >= 3) continue; // the fill marks the shape
      if (ownFill?.kind === 'complex') continue;
      if (!ownFill && shape.kind === 'sp' && Number(path(shape.el, NS.p, 'style', 'fillRef')?.getAttribute('idx') ?? 0) > 0) continue; // themed fill
      const ratio = contrast(lineColour, bg.rgb);
      if (ratio >= 3) continue;
      lowest = Math.min(lowest, ratio);
      weak.push({ spPr, ln, colour: contrast(DARK_TEXT, bg.rgb) >= 3 ? DARK_TEXT : LIGHT_TEXT });
    }
    if (!weak.length) continue;
    ctx.mark(`non-text-contrast:${slide.number}`, slide, weak.map((w) => w.spPr));
    if (ctx.report('non-text-contrast', slide.number, { count: weak.length, severity: 'fail', detail: `${plural(weak.length, 'line or outline', 'lines or outlines')} below 3:1. Lowest ratio ${lowest.toFixed(1)}:1.` })) {
      for (const { spPr, ln, colour } of weak) setFill(ln ?? insertOrdered(spPr, make(spPr.ownerDocument!, NS.a, 'a:ln'), SPPR_ORDER), colour, LN_ORDER);
      ctx.pkg.touch(slide.path);
    }
  }
}

const LN_ORDER: (string | string[])[] = [['noFill', 'solidFill', 'gradFill', 'pattFill'], ['prstDash', 'custDash'], ['round', 'bevel', 'miter'], 'headEnd', 'tailEnd', 'extLst'];
