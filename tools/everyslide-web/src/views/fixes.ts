// SPDX-License-Identifier: GPL-3.0-or-later
// Step 2: turn each change on or off.

import { app, changed, go, step } from '../app.ts';
import type { View } from '../app.ts';
import { button, h, icon, notice } from '../dom.ts';
import type { IconName } from '../icons.ts';
import { heading } from '../frame.ts';
import { changeCounts, checksIn, count, helpsWords, rows } from '../model.ts';
import type { Row } from '../model.ts';

const BADGES = {
  auto: ['wand', 'Fixes automatically'],
  review: ['eye', 'Needs your check'],
  flag: ['info', 'Listed for you'],
} as const;

const TABS = [
  { standard: 'wcag', name: 'Accessibility' },
  { standard: 'neurodivergent', name: 'Neurodivergent-friendly' },
] as const;

let chosenTab = 0;

export function fixesView(): View {
  const deck = app.deck!;
  const { summary } = deck.result;
  const total = h('p', { class: 'small muted actions__note' });
  const countChanges = () => {
    const { found, on } = changeCounts(deck);
    total.textContent = `${count(found, 'change')} found, ${on} on`;
  };
  countChanges();

  const row = ({ check, where }: Row) => {
    const [mark, label] = BADGES[check.behaviour];
    const input = h('input', { type: 'checkbox', role: 'switch', class: 'switch', id: `fix-${check.id}`, 'aria-describedby': `about-${check.id}`, onchange: () => {
      deck.enabled[check.id] = input.checked;
      changed();
      countChanges();
    } });
    input.checked = !!deck.enabled[check.id];
    return h('li', { class: 'fix' },
      h('div', { class: 'fix__words' },
        h('h2', { class: 'h3' }, h('label', { for: input.id }, check.title)),
        h('div', { id: `about-${check.id}`, class: 'fix__about' },
          h('p', { class: 'muted' }, check.description),
          h('p', { class: 'fix__facts' },
            h('span', { class: `badge badge--${check.behaviour}` }, icon(mark), label),
            h('span', { class: 'small muted' }, [where, helpsWords(check)].filter(Boolean).join(' '))))),
      input);
  };

  const wcag = rows(deck, 'wcag');
  const made = checksIn('wcag').length;
  const panels = TABS.map(({ standard }, index) => {
    const found = index ? rows(deck, standard) : wcag;
    return h('div', { role: 'tabpanel', id: `panel-${standard}`, 'aria-labelledby': `tab-${standard}`, class: 'handoff' },
      found.length ? h('ul', { class: 'card fixes' }, ...found.map(row)) : h('p', { class: 'card' }, 'Nothing was found here.'));
  });
  const glider = h('span', { class: 'tabs__pill', 'aria-hidden': 'true' });
  const tabs = TABS.map(({ standard, name }, index) =>
    h('button', { type: 'button', role: 'tab', id: `tab-${standard}`, 'aria-controls': `panel-${standard}`, class: 'tab', onclick: () => select(index) },
      `${name} (${index ? rows(deck, standard).length : wcag.length})`));
  const select = (index: number) => {
    chosenTab = index;
    tabs.forEach((tab, i) => { tab.setAttribute('aria-selected', String(i === index)); tab.tabIndex = i === index ? 0 : -1; });
    panels.forEach((panel, i) => { panel.hidden = i !== index; });
    glider.classList.toggle('tabs__pill--second', index === 1);
  };
  const tabList = h('div', { role: 'tablist', 'aria-label': 'Kind of change', class: 'tabs', onkeydown: (event: KeyboardEvent) => {
    const to = { ArrowLeft: 0, ArrowRight: 1, Home: 0, End: 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    select(to);
    tabs[to]!.focus();
  } }, glider, ...tabs);
  select(chosenTab);

  const card = (mark: IconName, kind: string, n: number, words: string) =>
    h('li', { class: 'card total' }, icon(mark, kind), h('span', { class: 'h2' }, String(n)), h('span', {}, words));
  const clear = made - wcag.length;

  return {
    title: 'Choose fixes',
    step: 2,
    content: [
      heading('Step 2 of 4', 'Choose fixes', 'Turn each change on or off. Nothing changes until you make your copy.'),
      h('ul', { class: 'totals' },
        card('fail', 'danger', summary.wcagFail, summary.wcagFail === 1 ? 'accessibility failure' : 'accessibility failures'),
        card('eye', 'warning', summary.wcagReview, summary.wcagReview === 1 ? 'item to check by eye' : 'items to check by eye'),
        card('bulb', 'accent', rows(deck, 'neurodivergent').length, 'suggestions for easier reading')),
      h('div', { class: 'stack' }, tabList, ...panels),
      notice('info', `${count(made, 'check')} made. ${clear} found nothing to fix.`,
        'Pictures of text were not checked, because this page can’t read words inside pictures. Look for these yourself.'),
    ],
    actions: [total, button('primary', 'Continue', () => go(step('fixes', 1)), undefined, 'arrow')],
  };
}
