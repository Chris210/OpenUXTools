// SPDX-License-Identifier: GPL-3.0-or-later
// Text that nobody can see on the slide, but that a screen reader, a search or
// a copy and paste still finds: forgotten drafts, answers and speaker prompts.

import { NS, desc, kid, kids, path, remove, textOf } from './xml.ts';
import type { Element } from './xml.ts';
import { paragraphText, runs, shapeInfo, shapes, textBodies } from './pptx.ts';
import type { ShapeInfo, Slide } from './pptx.ts';
import { contrast, fillOf, hasInvisibleEdges, ownFill, runStyle, textBackground } from './style.ts';
import { Context, plural } from './context.ts';
import { drawnBox, overlapping, withDrawing } from './geometry.ts';
import { highlightOf } from './checks-text.ts';
import { isAddedSlide } from './review-notes.ts';

// Our own limits: no published figure says when text stops being visible.
/** Share of a text box an object in front must cover. */
const COVERED = 0.98;
/** Contrast at or below which text cannot be told from its background. */
const SAME_COLOUR = 1.05;
const SEE_THROUGH = 0.05;
const TINY_POINTS = 2;

/** Zero-width characters with no use between Latin letters. Joiners and direction marks change how other scripts are drawn, so they are kept. */
const INVISIBLE = /(\u{1F3F4}[\u{E0020}-\u{E007F}]+)|[\u200B\u2060-\u2064\u180E\uFEFF\u{E0000}-\u{E007F}]/gu;
/** Scripts with no spaces between words, where a zero-width space marks where a line may break. */
const NO_SPACES = /[\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;

const visible = (text: string): string =>
  text.replace(INVISIBLE, (found, flag: string | undefined) => flag ?? (found === '\u200B' && NO_SPACES.test(text) ? found : ''));

const isHidden = (el: Element): boolean => ['1', 'true'].includes(shapeInfo(el).cNvPr?.getAttribute('hidden') ?? '');

/** Why nobody can see the whole object, or null when it can be seen. */
function whyHidden(ctx: Context, slide: Slide, shape: ShapeInfo, animated: Set<string>): string | null {
  for (let el = shape.el as Element | null; el && el.localName !== 'spTree'; el = el.parentNode as Element | null) {
    if ((el === shape.el || el.localName === 'grpSp') && isHidden(el)) return 'hidden in the Selection Pane';
  }
  const box = drawnBox(shape, slide);
  if (!box) return null;
  if (box.x + box.cx <= 0 || box.y + box.cy <= 0 || box.x >= ctx.pkg.slideWidth || box.y >= ctx.pkg.slideHeight) return 'off the slide';
  const covered = overlapping(shape, slide).inFront.some(({ info, share, exact }) => share >= COVERED && exact && !isHidden(info.el) && !animated.has(String(info.id)) && isOpaque(info, slide));
  return covered ? 'behind another object' : null;
}

/** True for a plain rectangle that lets nothing show through. shortcut: other shapes are not measured, add them if text is found behind one. */
function isOpaque({ el, kind }: ShapeInfo, slide: Slide): boolean {
  if (kid(kid(el, NS.p, 'spPr'), NS.a, 'prstGeom')?.getAttribute('prst') !== 'rect') return false;
  if (kind === 'sp') return ownFill(el, slide)?.kind === 'solid';
  const blip = kind === 'pic' ? desc(el, NS.a, 'blip')[0] : undefined;
  // A photo has no see-through parts. Other kinds of picture can.
  const target = slide.rels.find((r) => r.id === blip?.getAttributeNS(NS.r, 'embed'))?.target;
  return !!blip && !kid(blip, NS.a, 'alphaModFix') && /\.jpe?g$/i.test(target ?? '');
}

/** Why a run cannot be seen although its text box can, or null. */
function whyRunHidden(ctx: Context, slide: Slide, shape: ShapeInfo, body: Element, paragraph: Element, run: Element): string | null {
  const warp = path(body, NS.a, 'bodyPr', 'prstTxWarp')?.getAttribute('prst') ?? 'textNoShape';
  const style = runStyle(run, paragraph, shape, slide, ctx.presentation);
  // WordArt is stretched to its box, whatever its size.
  if (warp === 'textNoShape' && style.sizeHundredths !== null && style.sizeHundredths / 100 / ctx.pkg.scale <= TINY_POINTS) return `${TINY_POINTS} pt or smaller`;
  const rPr = kid(run, NS.a, 'rPr');
  // An outline or a shadow shows the letters whatever their fill. An unfilled shape gives its shadow to its text.
  const drawn = (el: Element | null) => !!el && kids(el, NS.a).some((k) => (k.localName === 'ln' && !kid(k, NS.a, 'noFill') && kids(k).length > 0) || (/^effect/.test(k.localName!) && kids(k).length > 0));
  const spPr = kid(shape.el, NS.p, 'spPr');
  if (drawn(rPr) || (spPr && kids(spPr, NS.a).some((k) => /^effect/.test(k.localName!) && kids(k).length > 0))) return null;
  if (style.alpha <= SEE_THROUGH || fillOf(rPr, slide, true)?.kind === 'none') return 'see-through';
  // PowerPoint draws links in the theme's own colour.
  if (!style.colour || kid(rPr, NS.a, 'hlinkClick')) return null;
  const highlight = highlightOf(run, slide);
  const background = highlight ?? textBackground(body, shape, slide);
  if (background.kind !== 'solid' || contrast(style.colour, background.rgb) > SAME_COLOUR) return null;
  if (!highlight && shape.kind === 'sp' && (ownFill(shape.el, slide)?.kind ?? 'none') === 'none') {
    // The words may sit on something that is behind only part of the box.
    const nearest = overlapping(shape, slide).behind.find(({ info }) => info.kind === 'pic' || info.kind === 'graphicFrame' || (ownFill(info.el, slide)?.kind ?? 'none') !== 'none');
    if (nearest && (nearest.share < 0.9 || !nearest.exact)) return null;
  }
  return 'the same colour as its background';
}

/** Takes out a text box, the wrapper and groups it leaves empty, and the ends of lines joined to it. */
function removeShape(slide: Slide, shape: ShapeInfo): void {
  let el = shape.el;
  for (;;) {
    const parent = el.parentNode as Element;
    remove(el);
    if (parent.localName === 'Choice' && !kids(parent).length) el = parent.parentNode as Element;
    else if (parent.localName === 'grpSp' && !kids(parent).some((k) => !['nvGrpSpPr', 'grpSpPr', 'extLst'].includes(k.localName!))) el = parent;
    else break;
  }
  if (shapes(slide.doc).some((s) => s.id === shape.id)) return;
  for (const end of [...desc(slide.doc, NS.a, 'stCxn'), ...desc(slide.doc, NS.a, 'endCxn')]) if (end.getAttribute('id') === String(shape.id)) remove(end);
}

function removeRuns(slide: Slide, shape: ShapeInfo, body: Element, hidden: Set<Element>): void {
  for (const p of kids(body, NS.a, 'p')) {
    const found = runs(p).filter((r) => hidden.has(r));
    for (const run of found) remove(run);
    // A text body needs at least one paragraph.
    if (found.length && !paragraphText(p).trim() && kids(body, NS.a, 'p').length > 1) remove(p);
  }
  if (shape.kind === 'sp' && !kids(body, NS.a, 'p').some((p) => kids(p).some((k) => k.localName !== 'pPr' && k.localName !== 'endParaRPr')) && hasInvisibleEdges(shape, slide)) return removeShape(slide, shape);
  // Older versions of PowerPoint show a second copy, which holds the same words.
  const choice = shape.el.parentNode as Element;
  if (choice.localName === 'Choice') for (const copy of kids(choice.parentNode as Element, NS.mc, 'Fallback')) remove(copy);
}

/**
 * Finds hidden text and takes it out of the copy, for a person to check. Runs
 * first, so that no later check brings the text into view (see
 * Context.hiddenText) or uses it, for example as a title. The analysis takes
 * it out too, of a deck that is never saved.
 */
export function checkHiddenText(ctx: Context): void {
  for (const slide of ctx.pkg.slides) {
    if (isAddedSlide(slide)) continue;
    const timing = kid(slide.doc.documentElement!, NS.p, 'timing');
    // An animation can bring its object, or what is behind it, into view.
    const animated = new Set((timing ? [...desc(timing, NS.p, 'spTgt'), ...desc(timing, NS.p, 'bldP')] : []).map((t) => t.getAttribute('spid') ?? ''));
    const found: { text: string; why: string; take: () => void }[] = [];
    withDrawing(slide, () => {
      const whole = new Set<Element>();
      for (const { body, shape } of textBodies(slide.doc)) {
        // A title out of sight is an accepted way to name a slide for screen readers.
        if (shape.role === 'title' || shape.role === 'footer' || animated.has(String(shape.id)) || whole.has(shape.el)) continue;
        const bodies = shape.kind === 'sp' ? [body] : desc(shape.el, NS.a, 'txBody');
        const all = bodies.flatMap((b) => kids(b, NS.a, 'p')).flatMap((paragraph) => runs(paragraph).map((run) => ({ paragraph, run })));
        const words = (list: typeof all) => list.map(({ run }) => textOf(kid(run, NS.a, 't'))).join(' ').replace(/\s+/g, ' ').trim();
        const why = words(all) && whyHidden(ctx, slide, shape, animated);
        if (why) {
          whole.add(shape.el);
          for (const { run } of all) ctx.hiddenText.add(run);
          found.push({ text: words(all), why, take: () => removeShape(slide, shape) });
          continue;
        }
        const own = all.filter(({ run, paragraph }) => paragraph.parentNode === body && textOf(kid(run, NS.a, 't')).trim());
        const reasons = own.map((r) => ({ ...r, why: whyRunHidden(ctx, slide, shape, body, r.paragraph, r.run) })).filter((r) => r.why);
        if (!reasons.length) continue;
        for (const { run } of reasons) ctx.hiddenText.add(run);
        found.push({
          text: words(reasons), why: [...new Set(reasons.map((r) => r.why))].join(' or '),
          take: () => removeRuns(slide, shape, body, new Set(reasons.map((r) => r.run))),
        });
      }
    });
    const marked = desc(slide.doc, NS.a, 't').filter((t) => visible(textOf(t)) !== textOf(t));
    if (!found.length && !marked.length) continue;
    const characters = marked.reduce((n, t) => n + [...textOf(t)].length - [...visible(textOf(t))].length, 0);
    const quotes = found.slice(0, 5).map(({ text, why }) => `“${text.length > 80 ? `${text.slice(0, 80).trimEnd()}…` : text}” (${why})`).join(', ');
    const id = `hidden-text:${slide.number}`;
    const detail = [
      found.length ? `${plural(found.length, 'piece')} of text that cannot be seen on the slide, but that screen readers and copying can still find: ${quotes}${found.length > 5 ? ` and ${found.length - 5} more` : ''}. Check that nobody needs ${found.length === 1 ? 'it' : 'them'}.` : '',
      characters ? `${plural(characters, 'invisible character')} in the text, which can stop searches and screen readers finding the right words.` : '',
    ].filter(Boolean).join(' ');
    const fix = ctx.report('hidden-text', slide.number, {
      count: found.length + (marked.length ? 1 : 0), severity: 'suggestion', detail,
      // With no one to check it (Shortcuts), words are listed, never taken out.
      canFix: !found.length || !ctx.options.suggestAsComments,
      reviewed: !found.length || !!ctx.options.reviewed?.includes(id),
    });
    if (!fix && ctx.mode === 'apply') continue;
    for (const t of marked) t.textContent = visible(textOf(t));
    for (const { take } of found) take();
    if (fix) ctx.pkg.touch(slide.path);
  }
}
