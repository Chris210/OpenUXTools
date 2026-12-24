// SPDX-License-Identifier: GPL-3.0-or-later
// Shared state for one run of the checks, and the result types.

import { CHECK_BY_ID, DEFAULT_SETTINGS } from './catalogue.ts';
import type { CheckId, Settings } from './catalogue.ts';
import type { Package } from './pptx.ts';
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
  /**
   * True when no one will check the copy before it is saved (the Shortcuts,
   * Siri and Quick Action route). Alt text and slide titles that nobody has
   * checked are then left as comments on their slides, never written into
   * the file, so a screen reader never reads an unchecked guess as fact.
   */
  suggestAsComments?: boolean;
  /** The reading order a person chose, by slide number: object keys from the reading list. Slides not named keep the automatic order. */
  readingOrder?: Record<string, string[]>;
}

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
  severity: Severity;
  detail: string;
  status: ItemStatus;
  suggestion?: string;
}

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
  /** Entries for the overview slide, set when one will be added at the end of the run. */
  overview: string[] | null = null;
  readonly options: RunOptions;
  readonly settings: Settings;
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
    };
    this.settings = { ...DEFAULT_SETTINGS, ...(options.settings ?? {}) };
    this.presentation = pkg.xml('ppt/presentation.xml');
  }

  enabled(checkId: CheckId): boolean {
    return this.options.enabled?.[checkId] ?? CHECK_BY_ID[checkId].defaultOn;
  }

  /**
   * Records a finding and says whether the caller should change the file.
   * `reviewed` overrides the default review state for checks whose changes
   * need a person to confirm them. `changes` is how many of the things found
   * the caller will change, when that is not all of them. `chosen` marks what
   * a person asked for themselves, which is done even if the check is off.
   */
  report(
    checkId: CheckId,
    slide: number,
    finding: { count: number; detail: string; severity: Severity; canFix?: boolean; changes?: number; suggestion?: string; reviewed?: boolean; chosen?: boolean },
  ): boolean {
    const id = `${checkId}:${slide}`;
    const behaviour = CHECK_BY_ID[checkId].behaviour;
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
    const existing = this.items.find((i) => i.id === id);
    if (existing) {
      // A second finding for the same place, such as another slide master:
      // the entry says both, and counts as changed if either was.
      existing.count += finding.count;
      existing.changed += changed;
      if (!existing.detail.includes(finding.detail)) existing.detail += ` ${finding.detail}`;
      if (existing.status === 'flag' || status === 'needs-review') existing.status = status;
    } else {
      this.items.push({
        id,
        checkId,
        slide,
        count: finding.count,
        changed,
        severity: finding.severity,
        detail: finding.detail,
        status,
        ...(finding.suggestion !== undefined ? { suggestion: finding.suggestion } : {}),
      });
    }
    return fix;
  }
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
