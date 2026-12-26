// SPDX-License-Identifier: GPL-3.0-or-later
// Step 2: turn each change on or off.

import { announce } from '@openuxtools/common';
import { PRESETS, presetFor } from '@openuxtools/accessible-slides/engine/presets.ts';
import type { Preset } from '@openuxtools/accessible-slides/engine/presets.ts';
import { app, changed, go, step } from '../app.ts';
import type { View } from '../app.ts';
import { ask } from '../engine.ts';
import { button, h, icon, notice } from '../dom.ts';
import type { IconName } from '../icons.ts';
import { heading } from '../frame.ts';
import { changeCounts, changedSwitches, checksIn, choosePreset, count, helpsWords, rows } from '../model.ts';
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
  const total = h('p', { class: 'small muted actions__note' });
  const list = h('div', { class: 'findings' });
  const update = () => {
    const { found, on } = changeCounts(deck);
    total.textContent = `${count(found, 'change')} found, ${on} on`;
    presets.update();
  };
  const draw = () => {
    list.replaceChildren(...findings(update));
    update();
  };
  const presets = presetCard(draw);
  draw();

  return {
    title: 'Choose fixes',
    step: 2,
    content: [
      heading('Step 2 of 4', 'Choose fixes', 'Pick a preset, then turn any change on or off. Nothing changes until you make your copy.'),
      presets.card,
      list,
    ],
    actions: [total, button('primary', 'Continue', () => go(step('fixes', 1)), undefined, 'arrow')],
  };
}

// --- Presets --------------------------------------------------------------------

const presetName = ({ need, audience }: Preset) => (audience ? `${need}: ${audience}` : need);

/** The menus of presets and what the chosen one does. `draw` shows the list of changes again. */
function presetCard(draw: () => void): { card: HTMLElement; update: () => void } {
  const deck = app.deck!;
  const about = h('div', { id: 'preset-about', class: 'preset__about' });
  const edits = h('p', { class: 'small strong' });
  const edited = h('div', { class: 'preset__edited' }, edits, button('quiet', 'Reset to Preset', () => {
    select.focus(); // before this button goes
    void choose(deck.preset);
  }));
  const needs = [...new Set(PRESETS.map((p) => p.need))];
  const select = h('select', { id: 'preset', class: 'field', 'aria-describedby': 'preset-about', onchange: () => {
    // Remembered across needs that have no audience, such as Low vision.
    void choose(presetFor(select.value, audience.value));
  } }, ...needs.map((need) => h('option', {}, need)));
  const audience = h('select', { id: 'audience', class: 'field', 'aria-describedby': 'preset-about', onchange: () => {
    void choose(presetFor(deck.preset.need, audience.value));
  } }, ...[...new Set(PRESETS.map((p) => p.audience).filter(Boolean))].map((name) => h('option', {}, name)));
  const audienceField = h('div', { class: 'preset__field' }, h('label', { class: 'strong', for: 'audience' }, 'Audience'), audience);
  audience.value = deck.preset.audience || PRESETS.find((p) => p.audience && p.first)!.audience;

  const update = () => {
    const { need, description, note } = deck.preset;
    select.value = need;
    audienceField.hidden = !deck.preset.audience;
    about.replaceChildren(h('p', {}, description), ...(note ? [h('p', {}, note)] : []));
    const switches = changedSwitches(deck);
    edited.hidden = !switches;
    edits.textContent = `You have changed ${count(switches, 'switch', 'switches')}.`;
  };

  const choose = async (preset: Preset) => {
    choosePreset(deck, preset);
    app.preset = preset;
    changed();
    draw();
    // A preset's limits decide which sentences and slides are listed. If the
    // engine fails, the earlier list stays, and making the copy says why.
    const result = await ask(deck, 'check', [{ settings: preset.settings }]).catch(() => null);
    if (deck !== app.deck || deck.preset !== preset) return; // something else was chosen meanwhile
    if (result) deck.result = result;
    draw();
    const { found, on } = changeCounts(deck);
    announce(`${presetName(preset)}. ${count(found, 'change')} found, ${on} on.`);
  };

  return {
    update,
    card: h('section', { class: 'card preset', 'aria-label': 'Preset' },
      h('div', { class: 'preset__menus' }, h('div', { class: 'preset__field' }, h('label', { class: 'strong', for: 'preset' }, 'Preset'), select), audienceField),
      about, edited,
      h('p', { class: 'small muted' }, 'A preset is a starting point. What helps differs from person to person, so ask your audience where you can.')),
  };
}

// --- What was found ---------------------------------------------------------------

/** The totals and the list of changes. `update` runs when a switch is pressed. */
function findings(update: () => void): HTMLElement[] {
  const deck = app.deck!;
  const { summary } = deck.result;

  const row = ({ check, where }: Row) => {
    const [mark, label] = BADGES[check.behaviour];
    const input = h('input', { type: 'checkbox', role: 'switch', class: 'switch', id: `fix-${check.id}`, 'aria-describedby': `about-${check.id}`, onchange: () => {
      deck.enabled[check.id] = input.checked;
      changed();
      update();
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

  return [
    h('ul', { class: 'totals' },
      card('fail', 'danger', summary.wcagFail, summary.wcagFail === 1 ? 'accessibility failure' : 'accessibility failures'),
      card('eye', 'warning', summary.wcagReview, summary.wcagReview === 1 ? 'item to check by eye' : 'items to check by eye'),
      card('bulb', 'accent', rows(deck, 'neurodivergent').length, 'suggestions for easier reading')),
    h('div', { class: 'stack' }, tabList, ...panels),
    notice('info', `${count(made, 'check')} made. ${clear} found nothing to fix.`,
      'Pictures of text were not checked, because this page can’t read words inside pictures. Look for these yourself.'),
  ];
}
