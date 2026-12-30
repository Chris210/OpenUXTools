// SPDX-License-Identifier: GPL-3.0-or-later
// What the web page and the Mac app each do, so people can choose.

import { app, go } from '../app.ts';
import type { View } from '../app.ts';
import { button, h, outsideLink } from '../dom.ts';
import { heading, macApp } from '../frame.ts';

const ROWS = [
  ['Check and fix presentations', 'Yes', 'Yes'],
  ['Download a new copy and a report', 'Yes', 'Yes'],
  ['Keep slides on your computer', 'Yes', 'Yes'],
  ['See slides before and after', 'Yes, before you download', 'Yes, as you work'],
  ['Undo one change on one slide', 'Yes', 'Yes'],
  ['Hidden text', 'Found and removed', 'Found and removed'],
  ['Chart and equation descriptions', 'It drafts them and you check', 'It drafts them and you check'],
  ['Picture descriptions', 'You write them', 'It drafts them and you check'],
  ['Video captions', 'You write them or add a file', 'It writes them from speech and you check (macOS 26 or later)'],
  ['Words inside pictures', 'Not checked', 'Checked'],
  ['Keynote files', 'Save as PowerPoint first', 'Yes, with Keynote installed'],
  ['What you need', 'A computer with a web browser', 'A Mac with macOS 14 or later'],
] as const;
const COLUMNS = ['What you can do', 'EverySlide on the web', 'EverySlide for Mac'] as const;

export function compareView(): View {
  // The roles are written out because the phone layout stops the table being
  // drawn as one, and some browsers then stop announcing it as one.
  return {
    title: 'Web or Mac?',
    content: [
      heading('', 'Web or Mac?', 'Both are free and open source. Both fix your presentation. Use the web page for a quick job on any computer. Use EverySlide for Mac when you want drafts of picture descriptions and captions, or have Keynote files.'),
      h('table', { class: 'card compare', role: 'table' },
        h('thead', { role: 'rowgroup' }, h('tr', { role: 'row' }, ...COLUMNS.map((name) => h('th', { scope: 'col', role: 'columnheader' }, name)))),
        h('tbody', { role: 'rowgroup' }, ...ROWS.map(([what, web, mac]) => h('tr', { role: 'row' },
          h('th', { scope: 'row', role: 'rowheader' }, what),
          h('td', { role: 'cell', 'data-column': COLUMNS[1] }, web),
          h('td', { role: 'cell', 'data-column': COLUMNS[2] }, mac))))),
      h('div', { class: 'row' },
        outsideLink('secondary', 'Get EverySlide for Mac', macApp('compare')),
        button('secondary', 'Stay on the Web', () => (app.deck ? history.back() : go('start', 'replace')))),
      h('p', { class: 'small muted' }, 'EverySlide for Mac is free on Gumroad.'),
    ],
  };
}
