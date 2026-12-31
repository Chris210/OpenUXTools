// SPDX-License-Identifier: GPL-3.0-or-later
// Reads the pictures behind text as a few coloured squares, for the engine to
// measure contrast against. The Mac app does the same (PictureColours.swift).

import { encodeBase64 } from '@openuxtools/accessible-slides/engine/base64.ts';
import type { PictureColours } from '@openuxtools/accessible-slides/engine/backdrop.ts';

/** The longest side in squares: each is about as large as a letter when the picture fills the slide. */
const SQUARES = 64;

async function coloursOf(bytes: Uint8Array<ArrayBuffer>): Promise<PictureColours> {
  const whole = await createImageBitmap(new Blob([bytes]));
  const scale = Math.min(1, SQUARES / Math.max(whole.width, whole.height)); // a small one stays as it is
  const [width, height] = [Math.max(1, Math.round(whole.width * scale)), Math.max(1, Math.round(whole.height * scale))];
  // Halved until it is small, so every part of the picture counts in its square.
  let from: ImageBitmap | OffscreenCanvas = whole;
  while (true) {
    const last: boolean = from.width <= width * 2 && from.height <= height * 2;
    const to: OffscreenCanvas = new OffscreenCanvas(last ? width : Math.max(width, Math.ceil(from.width / 2)), last ? height : Math.max(height, Math.ceil(from.height / 2)));
    const pen = to.getContext('2d', { willReadFrequently: last })!;
    pen.drawImage(from, 0, 0, to.width, to.height);
    if (last) {
      whole.close();
      return { width, height, rgba: encodeBase64(new Uint8Array(pen.getImageData(0, 0, width, height).data)) };
    }
    from = to;
  }
}

/** One picture at a time, as a large deck has hundreds of megabytes of them. One the browser cannot open is left out, and its text is listed to check by eye. */
export async function pictureColours(paths: string[], read: (path: string) => Promise<Uint8Array<ArrayBuffer> | null>): Promise<Record<string, PictureColours>> {
  const out: Record<string, PictureColours> = {};
  for (const path of paths) {
    try {
      const bytes = await read(path);
      if (bytes?.length) out[path] = await coloursOf(bytes);
    } catch {
      // Not a picture this browser can read.
    }
  }
  return out;
}
