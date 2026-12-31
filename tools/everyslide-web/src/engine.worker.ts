// SPDX-License-Identifier: GPL-3.0-or-later
// Runs EverySlide's engine away from the page, so the page never freezes.
// This is the engine the Mac app uses, imported as it is, not a copy: every
// change to tools/accessible-slides/engine is in the next web build.

import { analyse, apply } from '@openuxtools/accessible-slides/engine/index.ts';
import type { RunOptions } from '@openuxtools/accessible-slides/engine/index.ts';
import { OpenError } from '@openuxtools/accessible-slides/engine/pptx.ts';
import { addedSlidesNote, growthNote } from '@openuxtools/accessible-slides/engine/report.ts';
import { SlideCopier } from '@openuxtools/accessible-slides/engine/slidecopy.ts';
import type { ApplyNames } from '@openuxtools/accessible-slides/engine/index.ts';
import { DeckFile, FileChanged, zipFiles } from './deck-file.ts';
import { pictureColours } from './picture-colours.ts';

const post = (message: unknown, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(message, transfer);

/** What the page can ask for. The answer to each has the same key. */
const tasks = {
  /** What is wrong with the deck, and the colours of the pictures behind its text, which every later task needs too. */
  check: async (deck: DeckFile, options: RunOptions) => {
    const result = analyse(deck.light, options);
    const known = options.pictureColours ?? {};
    const read = await pictureColours(result.backdrops.filter((path) => !(path in known)), (path) => deck.part(path));
    const colours = { ...known, ...read };
    return { colours, result: Object.keys(read).length ? analyse(deck.light, { ...options, pictureColours: colours }) : result };
  },
  /** What the copy would hold, without the file: the reading order, how much is left to check, how many slides were added, and what was found and changed where. `found` holds what is about the whole deck first, then each slide. */
  preview: ({ light }: DeckFile, options: RunOptions) => {
    const { reading, counts, slideMap, slideParts, items, areas, ...copy } = trialCopy(light, options);
    const found = [...Array(slideParts.length + 1).keys()].map((slide) => items.filter((item) => item.slide === slide && item.status !== 'off')
      .map(({ id, checkId, status, changed, left, detail, offer, suggestion }) => ({ id, checkId, status, changed, left, detail, offer, suggestion, areas: areas[id] })));
    return { reading, needsReview: counts.needsReview, growth: growthNote({ slideParts, ...copy }), slideMap, slideParts, found };
  },
  fix: async (deck: DeckFile, options: RunOptions, names: ApplyNames) => {
    const { bytes: made, items, reportHtml, reportCsv, counts, slideMap, slideParts, commentedSlides, slidesAddedAtStart } = apply(deck.light, options, names);
    const review = commentedSlides.length ? (['review'] as const) : [];
    const added = slidesAddedAtStart > review.length ? [...review, 'overview' as const] : [...review];
    return { file: await deck.filled(made as Uint8Array<ArrayBuffer>), items, reportHtml, reportCsv, counts, slideMap, growth: growthNote({ slideParts, slidesAddedAtStart }), addedNote: added.length ? addedSlidesNote(added) : '' };
  },
  /** Several copies and their reports as one download. */
  zip: (_: DeckFile, files: { name: string; file: Blob }[]) => zipFiles(files),
  picture: (deck: DeckFile, path: string) => deck.part(path),
  /** A deck that holds only this slide, for drawing it. Video and sound are left out. */
  slide: async (deck: DeckFile, number: number) => {
    copier ??= new SlideCopier(deck.light);
    return (await deck.filled(copier.copy(number) as Uint8Array<ArrayBuffer>)).arrayBuffer();
  },
  /** The same for a slide of the copy, by its number there. */
  fixedSlide: async (deck: DeckFile, options: RunOptions, number: number) => {
    trialCopy(deck.light, options);
    trial!.copier ??= new SlideCopier(trial!.copy.bytes);
    return (await deck.filled(trial!.copier.copy(number) as Uint8Array<ArrayBuffer>)).arrayBuffer();
  },
};

export type Tasks = typeof tasks;
type Name = keyof Tasks;
export type Request = { id: number; deck: number; file: Blob; task: Name; args: unknown[] };
export type Reply =
  | { ready: true }
  | { id: number; progress: { slide: number; total: number; pass: string; done: number } }
  | { id: number; value: unknown }
  | { id: number; error: { code: string; message: string } };

let deck = 0;
let opened: Promise<DeckFile>;
let copier: SlideCopier | null = null;
/** The last copy made for looking at, kept while the choices stay the same. */
let trial: { key: string; copy: ReturnType<typeof apply>; copier?: SlideCopier } | null = null;

function trialCopy(light: Uint8Array, options: RunOptions): ReturnType<typeof apply> {
  const key = JSON.stringify(options);
  if (trial?.key !== key) trial = { key, copy: apply(light, options) };
  return trial.copy;
}

/** Browsers word a lack of memory differently, but it is always a RangeError. */
const codeOf = (error: unknown) =>
  error instanceof OpenError ? error.code
    : error instanceof RangeError && /alloc|memory|length|4 GB/i.test(error.message) ? 'crashed'
      // What a browser says when the file was moved, deleted or saved again.
      : error instanceof FileChanged || (error instanceof DOMException && /^Not(Found|Readable)Error$/.test(error.name)) ? 'moved'
        : 'internal';

self.onmessage = async ({ data }: MessageEvent<Request>) => {
  const { id, task, args } = data;
  try {
    if (data.deck !== deck) {
      deck = data.deck;
      copier = null;
      trial = null;
      opened = DeckFile.open(data.file);
    }
    const file = await opened;
    // A large deck is read from the disk as it is needed (see openFile).
    if (data.file instanceof File) await file.checkUnchanged();
    let last = 0;
    // The engine calls this for every slide of every check. The page needs
    // it a few times a second at most.
    (globalThis as { reportSlide?: unknown }).reportSlide = (slide: number, total: number, pass: string, done: number) => {
      if (performance.now() - last < 60) return;
      last = performance.now();
      post({ id, progress: { slide, total, pass, done } });
    };
    const value = await (tasks[task] as (deck: DeckFile, ...args: unknown[]) => unknown)(file, ...args);
    post({ id, value });
  } catch (error) {
    post({ id, error: { code: codeOf(error), message: (error as Error).message } });
  }
};

post({ ready: true });
