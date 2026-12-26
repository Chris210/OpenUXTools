// SPDX-License-Identifier: GPL-3.0-or-later
// Runs EverySlide's engine away from the page, so the page never freezes.
// This is the engine the Mac app uses, imported as it is, not a copy: every
// change to tools/accessible-slides/engine is in the next web build.

import { analyse, apply } from '@openuxtools/accessible-slides/engine/index.ts';
import type { RunOptions } from '@openuxtools/accessible-slides/engine/index.ts';
import { OpenError, Package } from '@openuxtools/accessible-slides/engine/pptx.ts';
import { addedSlidesNote } from '@openuxtools/accessible-slides/engine/report.ts';
import type { ApplyNames } from '@openuxtools/accessible-slides/engine/index.ts';

const post = (message: unknown, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(message, transfer);

/** What the page can ask for. The answer to each has the same key. */
const tasks = {
  check: (bytes: Uint8Array, options: RunOptions) => analyse(bytes, options),
  /** What the copy would hold, without the file: the reading order, and how much is left to check. */
  preview: (bytes: Uint8Array, options: RunOptions) => {
    const { reading, counts } = apply(bytes, options);
    return { reading, needsReview: counts.needsReview };
  },
  fix: (bytes: Uint8Array, options: RunOptions, names: ApplyNames) => {
    const { bytes: file, items, reportHtml, reportCsv, counts, slideMap, commentedSlides, slidesAddedAtStart } = apply(bytes, options, names);
    const review = commentedSlides.length ? (['review'] as const) : [];
    const added = slidesAddedAtStart > review.length ? [...review, 'overview' as const] : [...review];
    return { file: file as Uint8Array<ArrayBuffer>, items, reportHtml, reportCsv, counts, slideMap, addedNote: added.length ? addedSlidesNote(added) : '' };
  },
  picture: (bytes: Uint8Array, path: string) => {
    parts ??= new Package(bytes);
    return (parts.bytes(path)?.slice() ?? null) as Uint8Array<ArrayBuffer> | null;
  },
};

export type Tasks = typeof tasks;
type Name = keyof Tasks;
export type Request = { id: number; deck: number; file: Blob; task: Name; args: unknown[] };
export type Reply =
  | { id: number; progress: { slide: number; total: number; pass: string; done: number } }
  | { id: number; value: unknown }
  | { id: number; error: { code: string; message: string } };

let deck = 0;
let bytes: Promise<Uint8Array> = Promise.resolve(new Uint8Array());
let parts: Package | null = null;

self.onmessage = async ({ data }: MessageEvent<Request>) => {
  const { id, task, args } = data;
  try {
    if (data.deck !== deck) {
      deck = data.deck;
      parts = null;
      bytes = data.file.arrayBuffer().then((buffer) => new Uint8Array(buffer));
    }
    const file = await bytes;
    let last = 0;
    // The engine calls this for every slide of every check. The page needs
    // it a few times a second at most.
    (globalThis as { reportSlide?: unknown }).reportSlide = (slide: number, total: number, pass: string, done: number) => {
      if (performance.now() - last < 60) return;
      last = performance.now();
      post({ id, progress: { slide, total, pass, done } });
    };
    const value = (tasks[task] as (bytes: Uint8Array, ...args: unknown[]) => unknown)(file, ...args);
    post({ id, value });
  } catch (error) {
    post({ id, error: { code: error instanceof OpenError ? error.code : 'internal', message: (error as Error).message } });
  }
};
