// SPDX-License-Identifier: GPL-3.0-or-later
// Draws a slide from the opened deck, so people can see what a question is
// about. It is drawn in the browser: nothing is uploaded.

import { button, h, icon, openDialog } from './dom.ts';
import type { Area } from '@openuxtools/accessible-slides/engine/areas.ts';
import { ask } from './engine.ts';
import { joined } from './model.ts';
import type { Deck } from './model.ts';

/** Slides are drawn at this width, then scaled to fit, so a resized window needs no new drawing. */
const WIDTH = 960;

type Drawn = { frame: HTMLElement; dispose: () => void };
let drawn: Drawn[] = [];
/** The shape of the last slide drawn. Every slide in a deck has the same. */
let ratio = 16 / 9;

/** Lets go of every picture. */
export function forgetSlides(): void {
  for (const { dispose } of drawn) dispose();
  drawn = [];
}

/** Where a slide comes from: a deck that holds only that slide. */
type Source = (deck: Deck, slide: number) => Promise<ArrayBuffer>;
const original: Source = (deck, slide) => ask(deck, 'slide', [slide]);

async function draw(deck: Deck, slide: number, source: Source, frame: HTMLElement): Promise<void> {
  // The library is loaded only when a slide is about to be shown: it is larger than the rest of the page.
  // It gets a deck that holds only this slide, so a large deck is never opened whole.
  const [{ PptxViewer, parseZipLazyMedia, buildPresentation }, file] = await Promise.all([import('@aiden0z/pptx-renderer'), source(deck, slide)]);
  const presentation = buildPresentation(await parseZipLazyMedia(file), { lazySlides: true });
  if (!frame.isConnected) return;
  // Drawings that have left the page are let go here, so looking through a long deck does not fill the memory.
  drawn = drawn.filter((old) => old.frame.isConnected || void old.dispose());

  const viewer = new PptxViewer(document.createElement('div'), { pdfjs: false, externalMedia: 'block' });
  viewer.load(presentation);
  ratio = viewer.slideWidth / viewer.slideHeight;
  frame.style.aspectRatio = String(ratio);
  const sheet = h('span', { class: 'slide__sheet' });
  sheet.style.width = `${WIDTH}px`;
  frame.append(sheet);
  const handle = viewer.renderThumbnailToContainer(0, sheet, { width: WIDTH });
  if (!handle) throw new Error('the presentation has no such slide');
  const resize = new ResizeObserver(() => { sheet.style.transform = `scale(${frame.clientWidth / WIDTH})`; });
  resize.observe(frame);
  drawn.push({ frame, dispose: () => { resize.disconnect(); handle.dispose(); viewer.destroy(); } });
  await handle.ready;

  for (const el of sheet.querySelectorAll<HTMLElement>('[style*="font-family"]')) {
    // A font this device does not have would otherwise become the browser's serif font.
    if (!/(serif|monospace)$/.test(el.style.fontFamily)) el.style.fontFamily += ', Arial, sans-serif';
  }
  for (const video of sheet.querySelectorAll('video')) video.controls = false; // Only its still picture is needed.
  await Promise.all([...sheet.querySelectorAll('img')].map((img) => img.decode().catch(() => {})));
  frame.classList.add('slide__frame--ready');
}

/** The slide itself, with a placeholder until it is drawn. It waits until it is nearly in view. */
function drawing(deck: Deck, slide: number, source: Source, failed: () => void): HTMLElement {
  const frame = h('span', { class: 'slide__frame', inert: true });
  frame.style.aspectRatio = String(ratio);
  const seen = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    seen.disconnect();
    draw(deck, slide, source, frame).catch((error: Error) => {
      console.warn(`Slide ${slide} could not be drawn: ${error.message}`);
      failed();
    });
  }, { rootMargin: '300px' });
  seen.observe(frame);
  return frame;
}

const cannot = (name: string, source: Source) => h('p', { class: 'slide__none' }, icon('image'), `This page can’t draw ${name}. ${source === original ? 'Open the presentation beside this page to see it.' : 'Look at it in the copy after you download.'}`);

/** A picture of a slide that opens larger. With a `source` of its own, the slide is one of the copy's. */
export function slidePicture(deck: Deck, slide: number, caption = '', source = original): HTMLElement {
  const name = source === original ? `slide ${slide}` : `slide ${slide} of the copy`;
  const figure = h('figure', { class: 'slide' });
  const larger = h('button', { type: 'button', class: 'slide__open', 'aria-label': `See ${name} larger`, onclick: () => showLarger(deck, slide, source, name, larger, figure.querySelector('.slide__marks')) },
    h('span', { class: 'slide__larger' }, icon('larger')));
  // The button lies over the slide, not around it, so the slide's own words are not part of the button's name.
  figure.append(h('div', { class: 'slide__view' }, drawing(deck, slide, source, () => figure.replaceChildren(cannot(name, source))), h('div', { class: 'slide__marks', 'aria-hidden': 'true' }), larger), ...(caption ? [h('figcaption', { class: 'small muted' }, caption)] : []));
  return figure;
}

/** Outlines these places on a slide's picture, in place of any outlined before. */
export function outline(figure: HTMLElement, areas: Area[]): void {
  // No marks: the slide could not be drawn.
  figure.querySelector('.slide__marks')?.replaceChildren(...joined(areas).map(({ x, y, w, h: height }) => {
    const mark = h('i');
    for (const [name, share] of Object.entries({ x, y, right: 1 - x - w, bottom: 1 - y - height })) mark.style.setProperty(`--${name}`, `${share * 100}%`);
    return mark;
  }));
}

function showLarger(deck: Deck, slide: number, source: Source, name: string, from: HTMLElement, marks: Element | null): void {
  const dialog = h('dialog', { class: 'dialog dialog--slide', 'aria-labelledby': 'slide-title' },
    h('div', { class: 'dialog__top' },
      h('h2', { id: 'slide-title', class: 'h2' }, name[0]!.toUpperCase() + name.slice(1)),
      button('secondary', 'Close', () => dialog.close())));
  const picture = h('div', { class: 'slide slide__view', role: 'img', 'aria-label': `${name}, ${source === original ? 'before any fixes' : 'after the fixes'}` });
  picture.append(drawing(deck, slide, source, () => picture.replaceWith(cannot(name, source))));
  if (marks) picture.append(marks.cloneNode(true));
  dialog.append(picture);
  dialog.addEventListener('close', () => dialog.remove());
  openDialog(dialog, from.getBoundingClientRect());
}

/** Says what the pictures are. Shown once on each screen that has them. */
export const drawnNote = (both = false) => h('p', { class: 'small muted' }, `${both ? '' : 'The slides are shown as they were before any fixes. '}Your browser draws ${both ? 'these slides' : 'them'}, so they can look a little different in your presentation app.`);
