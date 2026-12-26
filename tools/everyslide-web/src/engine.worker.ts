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
import { DeckFile, FileChanged } from './deck-file.ts';

const post = (message: unknown, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(message, transfer);

/** What the page can ask for. The answer to each has the same key. */
const tasks = {
  check: ({ light }: DeckFile, options: RunOptions) => analyse(light, options),
  /** What the copy would hold, without the file: the reading order, how much is left to check, and how many slides were added. */
  preview: ({ light }: DeckFile, options: RunOptions) => {
    const copy = apply(light, options);
    return { reading: copy.reading, needsReview: copy.counts.needsReview, growth: growthNote(copy) };
  },
  fix: async (deck: DeckFile, options: RunOptions, names: ApplyNames) => {
    const { bytes: made, items, reportHtml, reportCsv, counts, slideMap, slideParts, commentedSlides, slidesAddedAtStart } = apply(deck.light, options, names);
    const review = commentedSlides.length ? (['review'] as const) : [];
    const added = slidesAddedAtStart > review.length ? [...review, 'overview' as const] : [...review];
    return { file: await deck.filled(made as Uint8Array<ArrayBuffer>), items, reportHtml, reportCsv, counts, slideMap, growth: growthNote({ slideParts, slidesAddedAtStart }), addedNote: added.length ? addedSlidesNote(added) : '' };
  },
  picture: (deck: DeckFile, path: string) => deck.part(path),
  /** A deck that holds only this slide, for drawing it. Video and sound are left out. */
  slide: async (deck: DeckFile, number: number) => {
    copier ??= new SlideCopier(deck.light);
    return (await deck.filled(copier.copy(number) as Uint8Array<ArrayBuffer>)).arrayBuffer();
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
