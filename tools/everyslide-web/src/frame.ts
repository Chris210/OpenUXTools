// SPDX-License-Identifier: GPL-3.0-or-later
// What is around every screen: the header, the four steps and the bar at the bottom.

import logo from '../../../site/everyslide/app-icon.svg';
import { app, go, onMac, startAgain } from './app.ts';
import type { View } from './app.ts';
import { button, confirmChoice, h, icon, outsideLink } from './dom.ts';
import { count, sizeWords } from './model.ts';

export const GITHUB = 'https://github.com/Chris210/OpenUXTools';
/** The page's own link, so Gumroad's totals show how many people came from here without any tracking on this page. */
export const macApp = (place: string) =>
  `https://openuxtools.gumroad.com/l/EverySlide?utm_source=everyslide-web&utm_medium=referral&utm_campaign=everyslide_web&utm_content=${place}`;

export const STAYS_HERE = 'Your slides stay in this browser. They are not uploaded.';
const STEPS = ['Open', 'Choose fixes', 'Your checks', 'Download'];
const CHECKS_STEP = 3;

const HOME = 'https://everyslide.co.uk/';

/** Going to the home page closes the deck, so ask first unless its copy is already downloaded. */
async function leave(event: MouseEvent): Promise<void> {
  // These open a new tab or window, so the deck stays open here.
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (!app.deck || (app.copies.length && !app.unsaved)) return;
  event.preventDefault();
  if (!(await confirmChoice(
    'Leave this presentation?',
    'The EverySlide home page will open, and this page will forget your presentation and your changes. Your original file is safe.',
    'Keep Working', 'Leave'))) return;
  // They have answered, so the browser should not ask again.
  app.unsaved = false;
  location.assign(HOME);
}

function header(): HTMLElement {
  return h('header', { class: 'top' },
    h('p', { class: 'top__name h3' },
      h('a', { class: 'top__home', href: HOME, 'aria-label': 'EverySlide home page', onclick: (event: MouseEvent) => void leave(event) },
        h('img', { src: logo, alt: '', width: 36, height: 36 }), 'EverySlide'),
      h('span', { class: 'chip' }, 'Web')),
    h('nav', { class: 'top__links', 'aria-label': 'EverySlide' },
      button('quiet', 'Compare Web and Mac', () => go('compare')),
      onMac
        ? outsideLink('quiet', 'EverySlide for Mac', macApp('header'), 'monitor')
        : outsideLink('quiet', 'Follow on GitHub', GITHUB)));
}

function side(current: number): HTMLElement {
  const deck = app.deck;
  return h('aside', { class: 'side', 'aria-label': 'Your presentation' },
    h('ol', { class: 'steps', 'aria-label': 'Steps' }, ...STEPS.map((name, index) => {
      const state = index + 1 < current ? (index + 1 === CHECKS_STEP && !app.checksSeen ? 'skipped' : 'done') : index + 1 === current ? 'current' : 'todo';
      return h('li', { class: `step step--${state}`, 'aria-current': state === 'current' && 'step' },
        h('span', { class: 'step__mark', 'aria-hidden': 'true' }, state === 'done' ? icon('check') : String(index + 1)),
        h('span', { class: 'step__words' }, h('span', { class: 'strong' }, name), h('span', { class: 'small step__state' }, { done: 'Done', skipped: 'Skipped', current: 'Current step', todo: 'To do' }[state])));
    })),
    h('div', { class: 'file' },
      icon('file'),
      h('p', { class: 'small file__name' },
        h('span', { class: 'strong' }, deck?.name ?? app.opening),
        deck && h('span', { class: 'muted' }, `${count(deck.result.slideCount, 'slide')} · ${sizeWords(deck.size)}`)),
      button('quiet', 'Start Again', () => void startAgain())),
    h('p', { class: 'small muted lock' }, icon('lock'), STAYS_HERE));
}

export function draw(view: View): void {
  if (view.step === CHECKS_STEP) app.checksSeen = true;
  const main = h('main', { id: 'main', class: view.step ? 'work' : 'page', tabindex: -1 }, h('div', { class: 'column handoff' }, ...view.content));
  document.querySelector('#app')!.replaceChildren(
    header(),
    view.step
      ? h('div', { class: 'frame' }, side(view.step), h('div', { class: 'frame__main' }, main, view.actions && h('section', { class: 'actions', 'aria-label': 'Go back or continue' }, h('div', { class: 'actions__row' }, ...view.actions))))
      : main,
    h('footer', { class: 'foot small muted' },
      h('p', {}, 'EverySlide on the web is free and open source (GPL 3.0). It cannot prove that a presentation meets WCAG.'),
      h('p', {}, h('a', { href: GITHUB }, 'Source code'), ' · ',
        h('a', { href: `${HOME}privacy/` }, 'Privacy'), ' · ',
        h('a', { href: './licences.txt' }, 'Licences'), ' · ',
        h('a', { href: `${GITHUB}/issues` }, 'Report a problem'))));
  document.title = `${view.title} · EverySlide on the web`;
}

/** The small line, heading and introduction at the top of a screen. */
export function heading(over: string, title: string, lead = ''): HTMLElement {
  return h('div', { class: 'heading' },
    over && h('p', { class: 'small strong muted' }, over),
    h('h1', { class: 'h1', tabindex: -1 }, title),
    lead && h('p', { class: 'muted' }, lead));
}
