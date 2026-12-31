// SPDX-License-Identifier: GPL-3.0-or-later
// Public interface of the EverySlide engine.
//
// Two ways in:
//   - TypeScript callers (the future Tauri app, tests) import analyse() and
//     apply(), which take and return bytes and objects.
//   - The Mac app loads dist/engine.js into JavaScriptCore and calls the
//     string versions on globalThis.AccessibleSlidesEngine, which take base64
//     and JSON and return JSON. JavaScriptCore has no Web APIs, so the engine
//     uses none.
//
// Nothing here reads or writes files or the network. The caller passes the
// presentation in and decides where the result goes.

import { CHECKS, DEFAULT_SETTINGS, FONT_CHOICES, GROUPS, IELTS_LIMITS, LEVELS, SOURCES, checksAt } from './catalogue.ts';
import type { CheckId } from './catalogue.ts';
import { PRESETS } from './presets.ts';
import { Context } from './context.ts';
import type { Item, RunOptions, TableHeading } from './context.ts';
import { isAddedSlideNumber, OpenError, Package, paragraphText, textBodies } from './pptx.ts';
import { NS, kids } from './xml.ts';
import { buildCsv, buildReport, leftToCheck } from './report.ts';
import type { AddedSlide, ReportInput } from './report.ts';
import { applyChosenOrder, readingKeys, readingList } from './reading.ts';
import type { ReadingItem } from './reading.ts';
import { SlideCopier } from './slidecopy.ts';
import { addOverviewSlide, addReviewSlide, isReviewSlide } from './review-notes.ts';
import { finalSlideOrder, insertContinuations, renumberAddedSlideNumbers, writeOutAutofit } from './split.ts';
import type { SplitPlan } from './split.ts';
import { ENGINE_TEXT_LANGUAGE } from './catalogue.ts';
import {
  checkCalmColours,
  checkConsistentLayout,
  checkFigurativeLanguage,
  checkLongSentences,
  checkOverviewSlide,
  checkPatternFills,
  checkSectionNames,
  checkSoundEffects,
} from './checks-calm.ts';
import { checkHiddenText } from './checks-hidden.ts';
import { readCaptions } from './captions.ts';
import { markedAreas } from './areas.ts';
import type { Area } from './areas.ts';
import { decodeBase64, encodeBase64 } from './base64.ts';
import { checkBackgroundColour, checkRewardSymbols, convertParagraphsToBullets } from './checks-neuro.ts';
import {
  checkAlignment,
  checkCapitals,
  checkEmphasis,
  checkFont,
  checkLanguage,
  slideLanguages,
  checkLineSpacing,
  checkPanelColour,
  checkTextContrast,
  checkTextSize,
  checkTypedBullets,
  checkTableHeaders,
  checkMergedCells,
  keepTextOnSlide,
  recheckContrast,
  replaceWording,
  snapshotText,
} from './checks-text.ts';
import { checkAbbreviations, checkLineLength, checkMediaAlternatives, checkReadingLevel, checkTargetSize, checkTextPictures } from './checks-level.ts';
import {
  checkAltText,
  checkBusySlides,
  checkCharts,
  checkLeftoverText,
  checkLinkText,
  checkMedia,
  checkMotion,
  checkNonTextContrast,
  checkPlainBackgrounds,
  checkReadingOrder,
  checkSlideNumbers,
  checkSoftBackground,
  checkSpeakerNotes,
  checkTiming,
  checkTitles,
  listImages,
  mainLanguage,
  rememberImageKeys,
  suggestTitle,
} from './checks-slide.ts';
import { checkSpeakingPrompts } from './speaking-prompts.ts';
import type { ImageInfo } from './checks-slide.ts';

export type { CheckId, Item, RunOptions, ImageInfo };
export { CHECKS, GROUPS, SOURCES, DEFAULT_SETTINGS };
export { RUN_OPTIONS } from './context.ts';
export { sentenceStarts } from './checks-neuro.ts';

export const VERSION = '0.1.0';

/**
 * Order matters: timing before motion (so 2.2.2 is reported even when motion
 * is removed), backgrounds (including the colour chosen in Settings) before contrast, and new text (titles, slide
 * numbers) before language and contrast so that it is checked too.
 */
const PIPELINE: ((ctx: Context) => void)[] = [
  checkTiming,
  checkMotion,
  checkSoundEffects,
  checkPlainBackgrounds,
  checkBackgroundColour,
  checkPatternFills,
  checkCalmColours,
  checkSoftBackground,
  checkFont,
  checkCapitals,
  checkEmphasis,
  checkAlignment,
  checkTypedBullets,
  checkTableHeaders,
  checkMergedCells,
  checkTextSize,
  checkLineSpacing, // After the size, which spacing set in points depends on.
  checkTitles,
  checkSectionNames, // After the titles, which it uses.
  checkConsistentLayout,
  checkReadingOrder,
  checkAltText,
  checkLinkText,
  checkCharts,
  checkMedia,
  checkMediaAlternatives,
  checkTextPictures,
  checkTargetSize,
  checkBusySlides,
  checkLongSentences,
  checkAbbreviations,
  checkReadingLevel,
  checkFigurativeLanguage,
  checkRewardSymbols,
  checkLeftoverText,
  checkSpeakerNotes,
  checkSpeakingPrompts, // After the alt text, which the prompts quote.
  checkOverviewSlide,
  checkSlideNumbers,
  checkLanguage,
  checkPanelColour,
  checkTextContrast,
  checkNonTextContrast,
  checkLineLength,
];

export interface Summary {
  wcagFail: number;
  wcagReview: number;
  neurodivergent: number;
  autoFixable: number;
  slidesWithIssues: number;
}

export interface AnalysisResult {
  slideCount: number;
  items: Item[];
  images: ImageInfo[];
  titles: { slide: number; current: string; suggestion: string }[];
  /** Each slide's paragraphs, for on-device suggestions and language detection on the Mac. */
  slides: SlideText[];
  /** Gaps in the first rows of tables, which a person can fill (RunOptions.headings). */
  headings: TableHeading[];
  /** Pictures behind text, by path in the deck. Sent back as RunOptions.pictureColours, their contrast is measured. */
  backdrops: string[];
  summary: Summary;
}

export interface SlideText {
  slide: number;
  paragraphs: string[];
}

function summarise(ctx: Context): Summary {
  const { items, checks } = ctx;
  const wcag = items.filter((i) => checks.get(i.checkId)?.standard === 'wcag');
  return {
    wcagFail: new Set(wcag.filter((i) => i.severity === 'fail').map((i) => i.checkId)).size,
    wcagReview: new Set(wcag.filter((i) => i.severity === 'review').map((i) => i.checkId)).size,
    neurodivergent: new Set(items.filter((i) => !wcag.includes(i)).map((i) => i.checkId)).size,
    autoFixable: new Set(items.filter((i) => checks.get(i.checkId)?.behaviour === 'auto').map((i) => i.checkId)).size,
    slidesWithIssues: new Set(items.filter((i) => i.slide > 0).map((i) => i.slide)).size,
  };
}

export function analyse(bytes: Uint8Array, options: RunOptions = {}): AnalysisResult {
  const pkg = new Package(bytes);
  // Analysis looks for everything, whatever is switched on.
  const ctx = new Context(pkg, 'analyse', options);
  // Passes for the progress bar: finding pictures, every check, final layout.
  ctx.steps = PIPELINE.length + 2;
  rememberImageKeys(ctx);
  checkHiddenText(ctx);
  PIPELINE.forEach((step, index) => {
    ctx.step = index + 1;
    ctx.pass = step.name.replace(/^check/, '').replace(/([A-Z])/g, ' $1').trim().toLowerCase();
    step(ctx);
  });
  ctx.pass = 'Final layout';
  ctx.step = PIPELINE.length + 1;
  convertParagraphsToBullets(ctx);
  const images = pkg.slides.flatMap((slide) => listImages(ctx, slide));
  const titles = ctx.items
    .filter((i) => i.checkId === 'slide-titles')
    .map((i) => {
      const slide = pkg.slides.find((s) => s.number === i.slide)!;
      return { slide: i.slide, current: '', suggestion: i.suggestion ?? suggestTitle(ctx, slide) };
    });
  const languages = slideLanguages(ctx);
  const slides = pkg.slides.map((slide) => ({
    slide: slide.number,
    // The slide's title as written, '' when it has none.
    title: textBodies(slide.doc)
      .filter(({ shape }) => shape.role === 'title')
      .flatMap(({ body }) => kids(body, NS.a, 'p').map(paragraphText))
      .join(' ').trim(),
    // The language the deck gives this slide's text, '' when unknown or mixed.
    lang: languages[slide.number] ?? '',
    paragraphs: textBodies(slide.doc)
      .filter(({ shape }) => !isAddedSlideNumber(shape.name))
      .flatMap(({ body }) => kids(body, NS.a, 'p').map(paragraphText))
      .map((t) => t.trim())
      .filter(Boolean),
  }));
  return { slideCount: pkg.slides.length, items: ctx.items, images, titles, slides, headings: ctx.headings, backdrops: [...ctx.backdrops], summary: summarise(ctx) };
}

export interface ApplyResult {
  bytes: Uint8Array;
  items: Item[];
  reportHtml: string;
  reportCsv: string;
  /** What is read on each original slide, in order: one list for each slide it became. */
  reading: ReadingItem[][][];
  counts: {
    changesApplied: number;
    altTextConfirmed: number;
    titlesConfirmed: number;
    needsReview: number;
    turnedOff: number;
    slidesChanged: number;
  };
  /** Slides added at the start: a "Slides to review" slide and an overview slide (0, 1 or 2). */
  slidesAddedAtStart: number;
  /** Original slide numbers that were given a comment to review. */
  commentedSlides: number[];
  /** For each original slide (index 0 = slide 1), its slide number in the copy. */
  slideMap: number[];
  /** For each original slide, how many slides it became (more than 1 when text was moved onto new slides). */
  slideParts: number[];
  /** Where each item can be seen in the copy, by item id or picture key (see areas.ts). */
  areas: Record<string, Area[]>;
}

export interface ApplyNames {
  fileName: string;
  outputName: string;
  date: string;
  /** Set when the deck was made from another kind of file, such as a PDF converted by LibreOffice. */
  convertedFrom?: 'pdf';
}

export function apply(bytes: Uint8Array, options: RunOptions = {}, names: ApplyNames = { fileName: 'presentation.pptx', outputName: 'presentation-accessible.pptx', date: '' }): ApplyResult {
  const pkg = new Package(bytes);
  const ctx = new Context(pkg, 'apply', options);
  // Passes for the progress bar: reading the slides, every check, fitting
  // text on the slides, and bullet points.
  ctx.steps = PIPELINE.length + 3;
  rememberImageKeys(ctx);
  for (const slide of pkg.slides) readingKeys(ctx, slide);
  // Before anything else reads or changes the text.
  checkHiddenText(ctx);
  const before = snapshotText(ctx);
  // First, so every other change is made to the new words.
  replaceWording(ctx);
  PIPELINE.forEach((step, index) => {
    ctx.step = index + 1;
    ctx.pass = step.name.replace(/^check/, '').replace(/([A-Z])/g, ' $1').trim().toLowerCase();
    step(ctx);
  });
  ctx.pass = 'Final layout';
  ctx.step = PIPELINE.length + 1;
  const plans: SplitPlan[] = [];
  const commented = keepTextOnSlide(ctx, before, plans);
  recheckContrast(ctx);
  // After the other text changes, so the room bullet points need is
  // measured with the final font, size and spacing.
  ctx.step = PIPELINE.length + 2;
  convertParagraphsToBullets(ctx);
  // Last, so it can move anything the other changes added, such as a slide number.
  applyChosenOrder(ctx);
  pkg.saveAsPresentation();
  // Slides continued onto a new slide get their copies now, after every
  // other change, so each copy matches its slide.
  const { added, copies } = insertContinuations(pkg, plans, ENGINE_TEXT_LANGUAGE);
  const addedBefore = (slide: number) => [...added].reduce((n, [s, count]) => n + (s < slide ? count : 0), 0);
  // Sizes and spacing written out in full, so Quick Look (the preview) and
  // PowerPoint draw the text the same.
  for (const slide of pkg.slides) if (writeOutAutofit(slide, slide.doc, ctx.presentation)) pkg.touch(slide.path);
  for (const copy of copies) writeOutAutofit(copy.source, copy.doc, ctx.presentation);
  // The overview slide goes first, then the review slide in front of it, as
  // the review slide is meant to be deleted.
  const numbered = ctx.items.some((i) => i.checkId === 'slide-numbers' && (i.status === 'fixed' || i.status === 'needs-review'));
  const reviewSlides = pkg.slides.filter(isReviewSlide).length;
  const willAddOverview = !!(ctx.overview && pkg.slides[0]);
  if (numbered && copies.length) {
    const order = finalSlideOrder(pkg).filter((p) => !pkg.slides.some((s) => s.path === p && isReviewSlide(s)));
    renumberAddedSlideNumbers(pkg, order, willAddOverview ? 1 : 0);
  }
  const overviewAdded = willAddOverview
    ? addOverviewSlide(pkg, ctx.overview!, ctx.settings, mainLanguage(ctx, pkg.slides[0]!) || 'en-GB', numbered ? { total: pkg.slides.length + copies.length - reviewSlides + 1 } : null)
    : 0;
  const reviewAdded = commented.length ? addReviewSlide(pkg, commented.map((n) => n + addedBefore(n)), ctx.settings, overviewAdded) : 0;
  const slidesAddedAtStart = overviewAdded + reviewAdded;
  // Where each original slide is in the copy, and how many slides it became.
  const slideMap = pkg.slides.map((s) => s.number + slidesAddedAtStart + addedBefore(s.number));
  const slideParts = pkg.slides.map((s) => 1 + (added.get(s.number) ?? 0));
  // The review slide goes in front of the overview slide.
  const addedSlides: AddedSlide[] = [...(reviewAdded ? ['review' as const] : []), ...(overviewAdded ? ['overview' as const] : [])];
  const output = pkg.save();
  const items = ctx.items;
  const report: ReportInput = {
    fileName: names.fileName,
    outputName: names.outputName,
    slideCount: pkg.slides.length + copies.length + slidesAddedAtStart,
    slidesAddedAtStart,
    slideParts,
    outputSlide: (slide) => slide + slidesAddedAtStart + addedBefore(slide),
    addedSlides,
    items,
    enabled: (id) => ctx.enabled(id),
    lists: (id) => ctx.lists(id),
    settings: ctx.settings,
    date: names.date,
    convertedFrom: names.convertedFrom,
  };
  const altDecisions = Object.values(options.altText ?? {});
  const titleDecisions = Object.values(options.titles ?? {});
  return {
    bytes: output,
    items,
    reportHtml: buildReport(report),
    reportCsv: buildCsv(report),
    reading: pkg.slides.map((slide) => [slide, ...copies.filter((c) => c.source === slide).map((c) => ({ ...slide, doc: c.doc }))].map((s) => readingList(ctx, s))),
    slidesAddedAtStart,
    commentedSlides: commented,
    slideMap,
    slideParts,
    areas: markedAreas(ctx, copies),
    counts: {
      changesApplied: items.reduce((n, i) => n + i.changed, 0),
      altTextConfirmed: altDecisions.filter((d) => d.reviewed).length,
      titlesConfirmed: titleDecisions.filter((d) => d.reviewed).length,
      needsReview: leftToCheck(items),
      turnedOff: [...ctx.checks.values()].filter((c) => !ctx.enabled(c.id)).length,
      slidesChanged: new Set(items.filter((i) => i.changed > 0 && i.slide > 0).map((i) => i.slide)).size,
    },
  };
}

/** Returns the bytes of one part of the package, for example an image. */
export function media(bytes: Uint8Array, partPath: string): Uint8Array | null {
  return new Package(bytes).bytes(partPath) ?? null;
}

// --- String interface for JavaScriptCore -----------------------------------------

function wrap<T>(fn: () => T): string {
  try {
    return JSON.stringify({ ok: true, value: fn() });
  } catch (error) {
    const code = error instanceof OpenError ? error.code : 'internal';
    return JSON.stringify({ ok: false, error: { code, message: (error as Error).message } });
  }
}

/**
 * Returns a copy of the deck that holds only slide `number` (1-based), for
 * previews that show one slide at a time. The slide keeps its own number
 * (firstSlideNum), so slide-number fields still read correctly. Other slide
 * parts stay in the package but are no longer listed, so viewers skip them.
 */
export function singleSlide(bytes: Uint8Array, number: number): Uint8Array {
  return new SlideCopier(bytes).copy(number);
}

const remembered = new Map<string, { version: string; deck: SlideCopier }>();

export const bridge = {
  version: VERSION,
  catalogue(): string {
    return wrap(() => ({ checks: checksAt(DEFAULT_SETTINGS.wcagLevel), levels: Object.fromEntries(LEVELS.map((l) => [l, checksAt(l)])), groups: GROUPS, sources: SOURCES, settings: DEFAULT_SETTINGS, fonts: FONT_CHOICES, ieltsLimits: IELTS_LIMITS, presets: PRESETS }));
  },
  analyse(base64: string, optionsJson: string): string {
    return wrap(() => analyse(decodeBase64(base64), JSON.parse(optionsJson || '{}') as RunOptions));
  },
  apply(base64: string, optionsJson: string, namesJson: string): string {
    return wrap(() => {
      const result = apply(decodeBase64(base64), JSON.parse(optionsJson || '{}') as RunOptions, JSON.parse(namesJson));
      return { fileBase64: encodeBase64(result.bytes), items: result.items, reportHtml: result.reportHtml, reportCsv: result.reportCsv, reading: result.reading, counts: result.counts, slidesAddedAtStart: result.slidesAddedAtStart, commentedSlides: result.commentedSlides, slideMap: result.slideMap, slideParts: result.slideParts, areas: result.areas };
    });
  },
  /** Checks captions as they are written: how many can be used, and the line of the first that cannot. */
  captions(text: string): string {
    return wrap(() => { const { cues, problem } = readCaptions(text); return { count: cues.length, problem }; });
  },
  slide(base64: string, number: number): string {
    return wrap(() => encodeBase64(singleSlide(decodeBase64(base64), number)));
  },
  /**
   * Keeps a deck in memory under a slot ('before' or 'after') so that slide
   * copies can be made without sending and decoding the whole file each time.
   */
  remember(slot: string, version: string, base64: string): string {
    return wrap(() => {
      remembered.set(slot, { version, deck: new SlideCopier(decodeBase64(base64)) });
      return true;
    });
  },
  /** A one-slide copy of a remembered deck. */
  rememberedSlide(slot: string, version: string, number: number): string {
    return wrap(() => {
      const kept = remembered.get(slot);
      if (!kept || kept.version !== version) throw new Error('The preview presentation is out of date.');
      return encodeBase64(kept.deck.copy(number));
    });
  },
  /** Returns several parts at once as { path: base64 }, opening the ZIP only once. */
  media(base64: string, pathsJson: string): string {
    return wrap(() => {
      const pkg = new Package(decodeBase64(base64));
      const out: Record<string, string> = {};
      for (const partPath of JSON.parse(pathsJson) as string[]) {
        const data = pkg.bytes(partPath);
        if (data) out[partPath] = encodeBase64(data);
      }
      return out;
    });
  },
};
// The IIFE build exposes every export as globalThis.AccessibleSlidesEngine,
// so the Mac app calls AccessibleSlidesEngine.bridge.analyse(...).
