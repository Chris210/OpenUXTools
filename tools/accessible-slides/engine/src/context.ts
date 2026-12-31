// SPDX-License-Identifier: GPL-3.0-or-later
// Shared state for one run of the checks, and the result types.

import { DEFAULT_SETTINGS, LEVELS, checksAt } from './catalogue.ts';
import type { CheckDefinition, CheckId, Settings } from './catalogue.ts';
import type { Package, Slide } from './pptx.ts';
import { decodePicture } from './backdrop.ts';
import type { PictureColours } from './backdrop.ts';
import { plainText } from './xml.ts';
import type { Document, Element } from './xml.ts';

export interface AltTextDecision {
  text: string;
  decorative: boolean;
  /** False when the text was written automatically and nobody has checked it. */
  reviewed: boolean;
}

export interface TitleDecision {
  text: string;
  reviewed: boolean;
}

export interface CaptionDecision {
  /** WebVTT or SRT. */
  text: string;
  /** The language spoken, as a code such as en-GB. '' uses the slide's. */
  lang: string;
  /** False when the captions were written automatically and nobody has checked them. */
  reviewed: boolean;
}

export interface RunOptions {
  /** Checks that are switched on. Missing ids use the catalogue default. */
  enabled?: Partial<Record<CheckId, boolean>>;
  settings?: Partial<Settings>;
  /** Item ids (checkId:slide) whose change the person undid in Preview. */
  excluded?: string[];
  /** Item ids the person has confirmed in Preview. */
  reviewed?: string[];
  /** Alt text by image key (s{slide}:{shape id}). */
  altText?: Record<string, AltTextDecision>;
  /** Captions for embedded videos, by image key. */
  captions?: Record<string, CaptionDecision>;
  /** Titles by slide number. */
  titles?: Record<string, TitleDecision>;
  /** Date and time for comments left on slides, as YYYY-MM-DDThh:mm:ss.sss. */
  commentDate?: string;
  /**
   * Language detected from each slide's own text (by slide number), from
   * Apple's Natural Language framework on the Mac. Only sent when the
   * detection was confident and the slide was not mixed. Used last, only
   * for text with no language where nothing in the deck says which it is.
   */
  languageHints?: Record<string, string>;
  /** Words read in pictures by Apple's Vision framework on the Mac, by the picture's path in the deck. */
  pictureText?: Record<string, string>;
  /**
   * True when no one will check the copy before it is saved (the Shortcuts,
   * Siri and Quick Action route). Alt text and slide titles that nobody has
   * checked are then left as comments on their slides, never written into
   * the file, so a screen reader never reads an unchecked guess as fact.
   */
  suggestAsComments?: boolean;
  /** The reading order a person chose, by slide number: object keys from the reading list. Slides not named keep the automatic order. */
  readingOrder?: Record<string, string[]>;
  /** Objects a person does not want read out, by slide number: keys from the reading list. They are marked as decorative. */
  readingSkipped?: Record<string, string[]>;
  /**
   * The checks whose findings a person is asked about, such as those of the
   * profile a person chose. The others are still made, and the report
   * lists what they found apart. Alt text and titles are always asked about.
   */
  listed?: string[];
  /** Plainer wording a person chose, by slide number: each paragraph as written, and its new words. */
  newWording?: Record<string, Record<string, string>>;
  /** The colours of the pictures behind text (AnalysisResult.backdrops), by path in the deck. */
  pictureColours?: Record<string, PictureColours>;
  /** Item ids (checkId:slide) whose offer the person took up (see Item.offer). */
  offers?: string[];
  /** Column headings a person wrote for tables with a gap in the first row, by TableHeading key. */
  headings?: Record<string, string>;
  /** Speaking prompts a person rewrote, by slide number, one on each line. Slides not named get the engine's own. */
  speakingPrompts?: Record<string, string>;
}

/** A gap in the first row of a table, for a person to fill. */
export interface TableHeading {
  /** s{slide}:{table on the slide, from 0}:{column, from 0} */
  key: string;
  slide: number;
  /** Counted from 1. */
  column: number;
  /** What is in the column, for a suggestion on the Mac. */
  values: string[];
  /** The headings the table has. */
  others: string[];
}

/**
 * The name of every option. The type makes sure none is missing, and
 * macos/Tests/EngineTypesTests.swift checks that the Mac app sends the same ones.
 */
export const RUN_OPTIONS: Record<keyof RunOptions, true> = {
  enabled: true,
  settings: true,
  excluded: true,
  reviewed: true,
  altText: true,
  captions: true,
  titles: true,
  commentDate: true,
  languageHints: true,
  pictureText: true,
  suggestAsComments: true,
  readingOrder: true,
  readingSkipped: true,
  listed: true,
  newWording: true,
  pictureColours: true,
  offers: true,
  headings: true,
  speakingPrompts: true,
};

export type Severity = 'fail' | 'review' | 'suggestion';

export type ItemStatus =
  | 'found' // analysis only
  | 'fixed' // changed automatically
  | 'needs-review' // changed, but a person should check it
  | 'flag' // cannot be fixed automatically; listed for the person
  | 'excluded' // the person undid this change
  | 'off'; // the check was switched off

export interface Item {
  id: string; // checkId:slide (slide 0 = whole deck)
  checkId: CheckId;
  slide: number;
  /** How many things were found. */
  count: number;
  /** How many of them were changed in the copy; the rest are listed for the person. */
  changed: number;
  /**
   * How many are left for a person to check: each picture without checked alt
   * text, or one for anything else on a slide. Every total of what is left to
   * check adds these up, so they agree.
   */
  left: number;
  severity: Severity;
  detail: string;
  status: ItemStatus;
  suggestion?: string;
  /** A bigger change than EverySlide makes by itself, for a person to choose: a plain panel behind the words, or a merged label repeated in each row. */
  offer?: Offer;
}

export type Offer = 'panel' | 'repeat';

declare const reportSlide: undefined | ((slide: number, total: number, pass: string, done: number) => void);

export class Context {
  pass = 'Preparing slides';
  /** Which pass over the slides is running (from 0), and how many there are, for the progress bar. */
  step = 0;
  steps = 1;

  *slides() {
    const total = this.pkg.slides.length;
    for (const slide of this.pkg.slides) {
      // How much of the whole run is done, from 0 to 1: every pass looks at
      // every slide, so each slide of each pass is one equal share.
      const done = Math.min(1, (this.step * total + slide.number - 1) / Math.max(1, this.steps * total));
      if (typeof reportSlide === 'function') reportSlide(slide.number, total, this.pass, done);
      yield slide;
    }
  }

  readonly items: Item[] = [];
  /** Gaps in the first rows of tables. */
  readonly headings: TableHeading[] = [];
  /** Pictures behind text, by path in the deck, whose colours are needed to measure contrast. */
  readonly backdrops = new Set<string>();
  private readonly decoded = new Map<string, ReturnType<typeof decodePicture>>();

  /** A picture's colours, or null when they were not sent. */
  pictureColours(path: string): ReturnType<typeof decodePicture> {
    const sent = this.options.pictureColours?.[path];
    if (sent && !this.decoded.has(path)) this.decoded.set(path, decodePicture(sent));
    return this.decoded.get(path) ?? null;
  }
  /** Entries for the overview slide, set when one will be added at the end of the run. */
  overview: string[] | null = null;
  readonly options: RunOptions;
  readonly settings: Settings;
  /** The checks at the WCAG level chosen in Settings, by id. A check above the level is not here, and is never made. */
  readonly checks: Map<CheckId, CheckDefinition>;
  readonly presentation: Document | null;
  /**
   * Each image's key (s{slide}:{shape id}), by its p:cNvPr, worked out from
   * the slides as they were opened. Later checks reorder shapes (reading
   * order), so keys worked out again afterwards could swap between images
   * that share a shape id, and alt text would land on the wrong image.
   */
  readonly imageKeys = new Map<Element, string>();
  /** Each object's key in the reading list (see reading.ts), kept while objects are moved. */
  readonly readingKeys = new Map<Element, string>();

  /** Runs nobody can see (see checks-hidden.ts). Later checks never bring them into view: they may be answers or notes. */
  readonly hiddenText = new Set<Element>();

  /** What each item, or picture by its key, was found on: the shapes, or 'slide' for the whole slide. */
  readonly marks = new Map<string, { slide: Slide; marks: Set<Element | 'slide'> }>();

  constructor(
    readonly pkg: Package,
    readonly mode: 'analyse' | 'apply',
    options: RunOptions,
  ) {
    // Words from outside the deck, made safe to write into it.
    this.options = {
      ...options,
      ...(options.altText ? { altText: Object.fromEntries(Object.entries(options.altText).map(([key, d]) => [key, { ...d, text: plainText(d.text ?? '') }])) } : {}),
      ...(options.titles ? { titles: Object.fromEntries(Object.entries(options.titles).map(([key, d]) => [key, { ...d, text: plainText(d.text ?? '').replace(/\s+/g, ' ') }])) } : {}),
      ...(options.speakingPrompts ? { speakingPrompts: Object.fromEntries(Object.entries(options.speakingPrompts).map(([slide, text]) => [slide, plainText(text)])) } : {}),
    };
    this.settings = { ...DEFAULT_SETTINGS, ...(options.settings ?? {}) };
    if (!LEVELS.includes(this.settings.wcagLevel)) this.settings.wcagLevel = DEFAULT_SETTINGS.wcagLevel;
    this.checks = new Map(checksAt(this.settings.wcagLevel).map((c) => [c.id, c]));
    this.presentation = pkg.xml('ppt/presentation.xml');
  }

  /** The smallest body text, in points on these slides: the size chosen in Settings, scaled up on slides larger than standard. */
  get minimumPoints(): number {
    return Math.round(this.settings.minimumPointSize * this.pkg.scale);
  }

  /** The least contrast text may have at the chosen level. */
  contrastNeeded(large: boolean): number {
    if (this.settings.wcagLevel === 'AAA') return large ? 4.5 : 7;
    return large ? 3 : 4.5;
  }

  /** True when the person took up the offer made with this item. */
  took(id: string): boolean {
    return !!this.options.offers?.includes(id);
  }

  enabled(checkId: CheckId): boolean {
    const check = this.checks.get(checkId);
    return !!check && (this.options.enabled?.[checkId] ?? check.defaultOn);
  }

  /**
   * True when a person has looked at something that was not changed and ticked
   * it. The mark is not the one for keeping a change, so a change that was
   * kept and later taken back still asks to be looked at.
   */
  private sawFlag(id: string): boolean {
    return !!this.options.reviewed?.includes(`${id}:flag`);
  }

  /** True when a person is asked about what this check found. */
  lists(checkId: CheckId): boolean {
    const { listed } = this.options;
    return !listed || listed.includes(checkId) || checkId === 'alt-text' || checkId === 'slide-titles';
  }

  private isLeft({ id, checkId, status }: Pick<Item, 'id' | 'checkId' | 'status'>): boolean {
    return this.lists(checkId) && (status === 'needs-review' || (status === 'flag' && !this.sawFlag(id)));
  }

  /** Marks a change that was taken back: nothing was fixed, so a person has to look. */
  flag(item: Item): void {
    item.status = 'flag';
    item.left = this.isLeft(item) ? Math.max(item.left, 1) : 0;
  }

  /**
   * Remembers where an item is, for the outline in Preview (see areas.ts).
   * Call before changing the file: the shape each element is in is kept, as
   * the change may replace the element.
   */
  mark(key: string, slide: Slide, found: (Element | null | undefined)[] | 'slide'): void {
    if (this.mode === 'analyse') return;
    const entry = this.marks.get(key) ?? { slide, marks: new Set<Element | 'slide'>() };
    this.marks.set(key, entry);
    if (found === 'slide') entry.marks.add('slide');
    else for (const el of found) {
      const shape = enclosingShape(el);
      if (shape) entry.marks.add(shape);
    }
  }

  /**
   * Marks a change to the background of `slides`. One made in the template is
   * listed under the first slide, so it is only marked if it can be seen there.
   */
  markBackground(checkId: CheckId, slideId: number, slides: Slide[]): void {
    const shown = slides.find((s) => s.number === (slideId || 1));
    if (shown) this.mark(`${checkId}:${slideId}`, shown, 'slide');
  }

  /**
   * Records a finding and says whether the caller should change the file.
   * `reviewed` overrides the default review state for checks whose changes
   * need a person to confirm them. `changes` is how many of the things found
   * the caller will change, when that is not all of them. `chosen` marks what
   * a person asked for themselves, which is done even if the check is off. `left` is how many are
   * left to check, when that can be more than one.
   */
  report(
    checkId: CheckId,
    slide: number,
    finding: { count: number; detail: string; severity: Severity; canFix?: boolean; changes?: number; suggestion?: string; reviewed?: boolean; chosen?: boolean; left?: number; offer?: Offer },
  ): boolean {
    const check = this.checks.get(checkId);
    if (!check) return false;
    const id = `${checkId}:${slide}`;
    const { behaviour } = check;
    // A change made for neurodivergent people is a WCAG check at AAA.
    const severity = finding.severity === 'suggestion' && check.standard === 'wcag' ? (behaviour === 'auto' ? 'fail' : 'review') : finding.severity;
    const canFix = finding.canFix ?? behaviour !== 'flag';
    let status: ItemStatus;
    let fix = false;
    if (this.mode === 'analyse') {
      status = 'found';
    } else if (!finding.chosen && !this.enabled(checkId)) {
      status = 'off';
    } else if (this.options.excluded?.includes(id)) {
      status = 'excluded';
    } else if (!canFix) {
      status = 'flag';
    } else {
      fix = true;
      const reviewed = finding.reviewed ?? (behaviour !== 'review' || !!this.options.reviewed?.includes(id));
      status = reviewed ? 'fixed' : 'needs-review';
    }
    const changed = fix ? finding.changes ?? finding.count : 0;
    const left = this.isLeft({ id, checkId, status }) ? finding.left ?? 1 : 0;
    const existing = this.items.find((i) => i.id === id);
    if (existing) {
      // A second finding for the same place, such as another slide master:
      // the entry says both, and counts as changed if either was.
      existing.count += finding.count;
      existing.changed += changed;
      if (!existing.detail.includes(finding.detail)) existing.detail += ` ${finding.detail}`;
      if ([existing.status, status].sort().join() === 'fixed,flag') {
        // Part was fixed and part needs a person, so it is asked about until it is ticked.
        existing.status = this.options.reviewed?.includes(id) ? 'fixed' : 'needs-review';
      } else if (existing.status === 'flag' || status === 'needs-review') existing.status = status;
      if (finding.offer) existing.offer = finding.offer;
      existing.left = this.isLeft(existing) ? Math.max(existing.left, left, 1) : 0;
    } else {
      this.items.push({
        id,
        checkId,
        slide,
        count: finding.count,
        changed,
        left,
        severity,
        detail: finding.detail,
        status,
        ...(finding.suggestion !== undefined ? { suggestion: finding.suggestion } : {}),
        ...(finding.offer ? { offer: finding.offer } : {}),
      });
    }
    return fix;
  }
}

/** The shape an element belongs to, or the element itself when it is one. */
function enclosingShape(el: Element | null | undefined): Element | null {
  let node = el ?? null;
  while (node && !['sp', 'pic', 'graphicFrame', 'cxnSp', 'grpSp'].includes(node.localName ?? '')) node = node.parentNode as Element | null;
  return node;
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
