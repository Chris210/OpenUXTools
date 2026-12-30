// SPDX-License-Identifier: GPL-3.0-or-later
// Opening a file: the first screen, files the page cannot open, and checking.

import { app, onMac, openFile, startAgain } from '../app.ts';
import type { View } from '../app.ts';
import { button, h, icon, outsideLink } from '../dom.ts';
import type { Progress } from '../engine.ts';
import { GITHUB, macApp, STAYS_HERE } from '../frame.ts';
import { checksIn, count, lowerFirst } from '../model.ts';
import { audienceQuestion } from './audience.ts';

/** Files the page opens, and the ones it can explain what to do with. */
const ACCEPT = '.pptx,.ppsx,.potx,.pptm,.ppsm,.potm,.ppt,.pps,.pot,.key,.odp,.pdf';

function chooseFile(label: string): HTMLElement {
  const input = h('input', { type: 'file', accept: ACCEPT, hidden: true, onchange: () => {
    const file = input.files?.[0];
    input.value = ''; // so choosing the same file again still counts as a change
    if (file) void openFile(file);
  } });
  return h('div', {}, input, button('primary', label, () => input.click(), 'folder'));
}

export function startView(): View {
  const feature = (title: string, text: string) => h('li', {}, h('h2', { class: 'h3' }, title), h('p', { class: 'muted' }, text));
  return {
    title: 'Check a PowerPoint presentation',
    content: [
      h('div', { class: 'hero' },
        h('h1', { class: 'display', tabindex: -1 }, 'Clarity on', h('br'), ' every slide.'),
        h('p', { class: 'lead' }, 'Check a presentation, fix common accessibility problems and download a new copy. Free, with no account.')),
      // Before the file, because the deck is checked with this answer as soon as it is added.
      h('section', { class: 'card asks', 'aria-label': 'Who is this for?' }, audienceQuestion(app.preset, (preset) => { app.preset = preset; }, false).content),
      h('div', { class: 'drop' },
        h('span', { class: 'drop__mark' }, icon('file')),
        h('p', { class: 'h2 drop__ask' }, 'Drop a presentation here'),
        h('p', { class: 'h2 drop__over' }, 'Let go to open this file'),
        chooseFile('Choose a File'),
        h('p', { class: 'small muted' }, 'Opens .pptx, .ppsx and .potx files'),
        h('p', { class: 'small muted lock' }, icon('lock'), STAYS_HERE)),
      h('ul', { class: 'features' },
        feature(count(checksIn({ settings: {} }, 'wcag').length, 'accessibility check'), 'Contrast, titles, reading order, image descriptions and more, at WCAG 2.2 level AA.'),
        feature(count(checksIn({ settings: {} }, 'neurodivergent').length, 'easier-reading change'), 'Clear fonts, larger text and calmer slides. Say who your presentation is for, or choose each change yourself.'),
        feature('A new copy to download', 'Your original file stays as it was. Check the copy before you share it.')),
    ],
  };
}

export function helpView(): View {
  const help = app.help!;
  return {
    title: help.title,
    content: [
      h('div', { class: 'help' },
        h('div', { class: 'help__main' },
          icon('info', 'help__icon'),
          h('h1', { class: 'h1', tabindex: -1 }, help.title),
          help.why && h('p', {}, help.why),
          h('h2', { class: 'h3' }, help.stepsTitle),
          h('ol', { class: 'help__steps' }, ...help.steps.map((step) => h('li', {}, step))),
          h('div', { class: 'row' }, help.reload ? button('primary', 'Reload This Page', () => location.replace(location.pathname + location.search)) : chooseFile('Choose Another File'), help.title.startsWith('Something went wrong') && outsideLink('quiet', 'Report a Problem', `${GITHUB}/issues`))),
        // Only a Mac visitor can use it, and only after the way that needs no Mac.
        help.keynote && onMac && h('div', { class: 'card help__side' },
          h('h2', { class: 'h3' }, 'Work with Keynote often?'),
          h('p', {}, 'EverySlide for Mac opens Keynote files for you, if Keynote is installed. It is free.'),
          outsideLink('secondary', 'See EverySlide for Mac', macApp('keynote'), 'monitor'))),
    ],
  };
}

export function checkingView(): View {
  const bar = h('progress', { max: 1, value: 0, 'aria-label': 'Checking your slides' });
  const now = h('p', { class: 'small muted' }, `Opening ${app.opening}.`);
  const reading = h('p', { class: 'muted' }, 'Reading your slides on this computer. Nothing is uploaded.');
  const update = (event: Event) => {
    if (!bar.isConnected) return removeEventListener('checking', update);
    const { slide, total, pass, done } = (event as CustomEvent<Progress>).detail;
    bar.value = done;
    now.textContent = `Checking ${lowerFirst(pass)}. Slide ${slide} of ${total}.`;
    reading.textContent = `Reading ${count(total, 'slide')} on this computer. Nothing is uploaded.`;
  };
  addEventListener('checking', update);
  const skeleton = () => h('div', { class: 'card skeleton' }, h('span', { class: 'bone bone--title' }), h('span', { class: 'bone' }), h('span', { class: 'bone bone--badge' }), h('span', { class: 'bone bone--switch' }));
  return {
    title: 'Checking your slides',
    step: 1,
    content: [
      h('div', { class: 'heading' }, h('p', { class: 'small strong muted' }, 'Step 1 of 4'), h('h1', { class: 'h1', tabindex: -1 }, 'Checking your slides'), reading),
      h('div', { class: 'checking' }, bar, now),
      h('div', { class: 'stack', 'aria-hidden': 'true' }, skeleton(), skeleton(), skeleton(), skeleton()),
    ],
    actions: [button('quiet', 'Cancel', () => void startAgain(false))],
  };
}
