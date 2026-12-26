// SPDX-License-Identifier: GPL-3.0-or-later
// The page's side of the engine worker.

import type { Reply, Request, Tasks } from './engine.worker.ts';

export type Progress = { slide: number; total: number; pass: string; done: number };
type Rest<T> = T extends (deck: never, ...args: infer A) => unknown ? A : never;
export type Answer<K extends keyof Tasks> = Awaited<ReturnType<Tasks[K]>>;

export class EngineError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
  }
}

interface Waiting {
  resolve(value: unknown): void;
  reject(error: EngineError): void;
  onProgress?: (progress: Progress) => void;
}

let worker: Worker | null = null;
let lastId = 0;
const waiting = new Map<number, Waiting>();

function start(): Worker {
  const started = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' });
  let ready = false;
  started.onmessage = ({ data }: MessageEvent<Reply>) => {
    if ('ready' in data) {
      ready = true;
      return;
    }
    const caller = waiting.get(data.id);
    if (!caller) return;
    if ('progress' in data) {
      caller.onProgress?.(data.progress);
      return;
    }
    waiting.delete(data.id);
    if ('error' in data) caller.reject(new EngineError(data.error.code, data.error.message));
    else caller.resolve(data.value);
  };
  // Before it is ready, the engine could not be loaded: the site was updated
  // while the page was open, or the connection dropped. After that, the deck
  // most likely needs more memory than the browser allows.
  started.onerror = () => stop(ready ? 'crashed' : 'not-loaded');
  return started;
}

/** Stops whatever is running. Everything waiting is turned down with `code`. */
export function stop(code = 'cancelled'): void {
  worker?.terminate();
  worker = null;
  const callers = [...waiting.values()];
  waiting.clear();
  for (const caller of callers) caller.reject(new EngineError(code, 'The work was stopped.'));
}

export function ask<K extends keyof Tasks>(
  deck: { id: number; file: Blob },
  task: K,
  args: Rest<Tasks[K]>,
  onProgress?: (progress: Progress) => void,
): Promise<Answer<K>> {
  worker ??= start();
  const id = ++lastId;
  return new Promise((resolve, reject) => {
    waiting.set(id, { resolve: resolve as (value: unknown) => void, reject, onProgress });
    // A Blob or File is passed by reference, so a large deck is not copied each time.
    const request: Request = { id, deck: deck.id, file: deck.file, task, args };
    worker!.postMessage(request);
  });
}
