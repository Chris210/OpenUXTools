// SPDX-License-Identifier: GPL-3.0-or-later
// Draws a slide from the opened deck, so people can see what a question is
// about. It is drawn in the browser: nothing is uploaded.

import type { PptxViewer } from '@aiden0z/pptx-renderer';
import { button, h, icon, openDialog } from './dom.ts';
import type { Deck } from './model.ts';

/** Slides are drawn at this width, then scaled to fit, so a resized window needs no new drawing. */
const WIDTH = 960;

type Drawn = { frame: HTMLElement; dispose: () => void };
let open: { deck: number; viewer: Promise<PptxViewer>; ratio: number; drawn: Drawn[] } | null = null;

/** Lets go of the deck and its pictures. */
export function forgetSlides(): void {
  const old = open;
  open = null;
  if (!old) return;
  for (const { dispose } of old.drawn) dispose();
  old.viewer.then((viewer) => viewer.destroy(), () => {});
}

async function read(deck: Deck): Promise<PptxViewer> {
  // Loaded only when a slide is about to be shown: it is larger than the rest of the page.
  const { PptxViewer, parseZipLazyMedia, buildPresentation } = await import('@aiden0z/pptx-renderer');
  const files = await parseZipLazyMedia(await deck.file.arrayBuffer());
  const viewer = new PptxViewer(document.createElement('div'), { pdfjs: false, externalMedia: 'block' });
  viewer.load(buildPresentation(files, { lazySlides: true }));
  return viewer;
}

/** The deck, opened for drawing once. */
function opened(deck: Deck) {
  if (open?.deck !== deck.id) {
    forgetSlides();
    open = { deck: deck.id, viewer: read(deck), ratio: 16 / 9, drawn: [] };
  }
  return open!;
}

async function draw(deck: Deck, slide: number, frame: HTMLElement): Promise<void> {
  const deckOpen = opened(deck);
  const viewer = await deckOpen.viewer;
  if (open !== deckOpen || !frame.isConnected) return;
  // Drawings that have left the page are let go here, so looking through a long deck does not fill the memory.
  deckOpen.drawn = deckOpen.drawn.filter((old) => old.frame.isConnected || void old.dispose());
  deckOpen.ratio = viewer.slideWidth / viewer.slideHeight;
  frame.style.aspectRatio = String(deckOpen.ratio);

  const sheet = h('span', { class: 'slide__sheet' });
  sheet.style.width = `${WIDTH}px`;
  frame.append(sheet);
  const handle = viewer.renderThumbnailToContainer(slide - 1, sheet, { width: WIDTH });
  if (!handle) throw new Error('the deck has no such slide');
  const resize = new ResizeObserver(() => { sheet.style.transform = `scale(${frame.clientWidth / WIDTH})`; });
  resize.observe(frame);
  deckOpen.drawn.push({ frame, dispose: () => { resize.disconnect(); handle.dispose(); } });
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
function drawing(deck: Deck, slide: number, failed: () => void): HTMLElement {
  const frame = h('span', { class: 'slide__frame', inert: true });
  frame.style.aspectRatio = String(open?.deck === deck.id ? open.ratio : 16 / 9);
  const seen = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    seen.disconnect();
    draw(deck, slide, frame).catch((error: Error) => {
      console.warn(`Slide ${slide} could not be drawn: ${error.message}`);
      failed();
    });
  }, { rootMargin: '300px' });
  seen.observe(frame);
  return frame;
}

const cannot = (slide: number) => h('p', { class: 'slide__none' }, icon('image'), `This page can’t draw slide ${slide}. Open the deck beside this page to see it.`);

/** A picture of a slide that opens larger. */
export function slidePicture(deck: Deck, slide: number, caption = ''): HTMLElement {
  const figure = h('figure', { class: 'slide' });
  const larger = h('button', { type: 'button', class: 'slide__open', 'aria-label': `See slide ${slide} larger`, onclick: () => showLarger(deck, slide, larger) },
    h('span', { class: 'slide__larger' }, icon('larger')));
  // The button lies over the slide, not around it, so the slide's own words are not part of the button's name.
  figure.append(h('div', { class: 'slide__view' }, drawing(deck, slide, () => figure.replaceChildren(cannot(slide))), larger), ...(caption ? [h('figcaption', { class: 'small muted' }, caption)] : []));
  return figure;
}

function showLarger(deck: Deck, slide: number, from: HTMLElement): void {
  const dialog = h('dialog', { class: 'dialog dialog--slide', 'aria-labelledby': 'slide-title' },
    h('div', { class: 'dialog__top' },
      h('h2', { id: 'slide-title', class: 'h2' }, `Slide ${slide}`),
      button('secondary', 'Close', () => dialog.close())));
  const picture = h('div', { class: 'slide', role: 'img', 'aria-label': `Slide ${slide}, before any fixes` });
  picture.append(drawing(deck, slide, () => picture.replaceWith(cannot(slide))));
  dialog.append(picture);
  dialog.addEventListener('close', () => dialog.remove());
  openDialog(dialog, from.getBoundingClientRect());
}

/** Says what the pictures are. Shown once on each screen that has them. */
export const drawnNote = () => h('p', { class: 'small muted' }, 'The slides are shown as they were before any fixes. Your browser draws them, so they can look a little different in PowerPoint.');
