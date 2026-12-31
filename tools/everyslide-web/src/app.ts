// SPDX-License-Identifier: GPL-3.0-or-later
// What the page is holding, and how it moves between screens.

import { announce } from '@openuxtools/common';
import { ask, EngineError, stop } from './engine.ts';
import type { Answer } from './engine.ts';
import type { Preset } from '@openuxtools/accessible-slides/engine/presets.ts';
import { confirmChoice } from './dom.ts';
import { helpForError, helpForName, imagesToDescribe, isMac, newDeck, runOptions, titlesToCheck, videosToCaption } from './model.ts';
import type { Deck, FileHelp } from './model.ts';
import { forgetSlides } from './slide.ts';
import { PRESETS } from '@openuxtools/accessible-slides/engine/presets.ts';

export type Screen = 'start' | 'help' | 'checking' | 'fixes' | 'images' | 'captions' | 'titles' | 'order' | 'download' | 'done' | 'compare';

export interface View {
  /** For the browser tab. */
  title: string;
  /** Which of the four steps is current. 5 means all are done. Without it, there is no side panel. */
  step?: number;
  content: Node[];
  /** The bar at the bottom: the way back, then the way on. */
  actions?: Node[];
}

export type Copy = Answer<'fix'> & { preset: Preset; name: string; reports: { name: string; type: string; text: string }[]; noAltText: number };

export const onMac = isMac(navigator);

export const app = {
  deck: null as Deck | null,
  /** Kept for the next deck until the page is closed. */
  preset: PRESETS[0]!,
  /** The file being opened, shown while it is checked. */
  opening: '',
  help: null as FileHelp | null,
  /** Who else to make a copy for, by need. */
  others: [] as string[],
  /** What was made last: one copy, or one for each profile. */
  copies: [] as Copy[],
  /** Several copies and their reports in one file. Null for one copy, or when they are too large together. */
  zip: null as { name: string; file: Blob } | null,
  /** Profiles whose copy could not be made. */
  failed: [] as string[],
  /** True when there are choices that are not in a downloaded copy yet. */
  unsaved: false,
  /** True once a screen of step 3 has been seen, so the steps never say that skipped checks are done. */
  checksSeen: false,
  image: 0,
  reports: { html: true, csv: false },
};

/** Set by main.ts, which knows every screen. */
let show: (screen: Screen) => void = () => {};
export const onShow = (draw: typeof show) => { show = draw; };

export function go(screen: Screen, how: 'push' | 'replace' = 'push'): void {
  history[how === 'push' ? 'pushState' : 'replaceState']({ screen }, '', screen === 'start' ? location.pathname + location.search : `#${screen}`);
  show(screen);
}

/** The person changed something that a copy made earlier does not have. */
export function changed(): void {
  app.unsaved = true;
}

const CHECKING_AT_LEAST = 500;
const COPY_UP_TO = 100_000_000;
let lastDeck = 0;

/** Checks a file, or says what to do when the page cannot read it. */
export async function openFile(file: File): Promise<void> {
  if (app.deck && app.unsaved && !(await confirmChoice(
    'Open a different presentation?',
    `Your choices for “${app.deck.name}” are not saved. Download your copy first if you want to keep them.`,
    'Keep Working', 'Open New Presentation'))) return;
  stop();
  forgetSlides();
  Object.assign(app, { deck: null, others: [], copies: [], zip: null, failed: [], unsaved: false, checksSeen: false, image: 0, opening: file.name });
  app.help = helpForName(file.name);
  if (app.help) return go('help', 'replace');
  go('checking', 'replace');
  const id = ++lastDeck;
  const { preset } = app;
  try {
    // The page's own copy, so nothing breaks if the file is moved or saved while the page is open.
    // A large deck is read from the disk as it is needed instead, and the engine checks it is still the same file.
    const blob = file.size > COPY_UP_TO ? file : new Blob([await file.arrayBuffer()]);
    const [{ result, colours }] = await Promise.all([
      ask({ id, file: blob }, 'check', [{ settings: preset.settings }], (progress) => dispatchEvent(new CustomEvent('checking', { detail: progress }))),
      // Most decks take a fraction of a second. A screen that flashes past is hard to follow.
      new Promise((done) => setTimeout(done, CHECKING_AT_LEAST)),
    ]);
    if (id !== lastDeck) return;
    app.deck = newDeck(id, file.name, blob, result, preset, colours);
    announce('Your slides are checked.');
    go('fixes', 'replace');
  } catch (error) {
    const { code, message } = error instanceof EngineError ? error : { code: 'moved', message: (error as Error).message };
    if (code === 'cancelled' || id !== lastDeck) return;
    app.help = helpForError(code, message, file.name);
    go('help', 'replace');
  }
}

/** Forgets the deck and everything chosen for it. */
export async function startAgain(ask = true): Promise<void> {
  if (ask && !(await confirmChoice(
    'Start again?',
    'This page will forget this presentation, your fix choices and your image descriptions. Your original file is safe.',
    'Keep Working', 'Start Again'))) return;
  lastDeck++;
  stop();
  forgetSlides();
  Object.assign(app, { deck: null, others: [], copies: [], zip: null, failed: [], unsaved: false, checksSeen: false, image: 0, opening: '' });
  go('start', 'replace');
}

/** The screens for this deck, in order. Screens with nothing to do are left out. */
export function path(): Screen[] {
  const deck = app.deck!;
  return [
    'fixes',
    ...(imagesToDescribe(deck).length ? ['images' as const] : []),
    ...(videosToCaption(deck).length ? ['captions' as const] : []),
    ...(titlesToCheck(deck).length ? ['titles' as const] : []),
    'order', 'download',
  ];
}

export function step(from: Screen, by: 1 | -1): Screen {
  const screens = path();
  return screens[screens.indexOf(from) + by]!;
}

/** The choices made so far, without the time, so the same choices always read the same. */
export function choicesOf(deck: Deck) {
  const { commentDate: _, ...options } = runOptions(deck);
  return options;
}

/** A deck that holds one slide of the copy these choices would make. */
export const fixedSlide = (deck: Deck, slide: number) => ask(deck, 'fixedSlide', [choicesOf(deck), slide]);

let previewed: { key: string; answer: Promise<Answer<'preview'>> } | null = null;

/** The reading order and what will be left to check, with the choices made so far. Worked out once for the same choices. */
export function preview(): Promise<Answer<'preview'>> {
  const deck = app.deck!;
  const options = choicesOf(deck);
  const key = JSON.stringify([deck.id, options]);
  if (previewed?.key !== key) {
    const answer = ask(deck, 'preview', [options]);
    previewed = { key, answer };
    answer.catch(() => { if (previewed?.answer === answer) previewed = null; });
  }
  return previewed.answer;
}
