// SPDX-License-Identifier: GPL-3.0-or-later
// Step 2: turn each change on or off.

import { announce } from '@openuxtools/common';
import type { Preset } from '@openuxtools/accessible-slides/engine/presets.ts';
import { app, changed, go, step } from '../app.ts';
import type { View } from '../app.ts';
import { ask } from '../engine.ts';
import { button, h, icon, notice } from '../dom.ts';
import type { IconName } from '../icons.ts';
import { heading } from '../frame.ts';
import { LEVELS } from '@openuxtools/accessible-slides/engine/catalogue.ts';
import type { CheckDefinition, Level } from '@openuxtools/accessible-slides/engine/catalogue.ts';
import { changeCounts, checksIn, choicesFor, choosePreset, clear, count, editCount, helpsWords, levelOf, rows, set, setting } from '../model.ts';
import type { Row } from '../model.ts';
import { audienceQuestion, presetName } from './audience.ts';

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
    audience.update();
  };
  const draw = () => {
    // A new answer draws the list again, with the full list and the keyboard left as they were.
    const held = list.contains(document.activeElement) ? document.activeElement!.id : '';
    const open = TABS.filter(({ standard }) => list.querySelector<HTMLDetailsElement>(`#all-${standard}`)?.open);
    list.replaceChildren(...findings(update, () => void check()));
    for (const { standard } of open) list.querySelector<HTMLDetailsElement>(`#all-${standard}`)?.setAttribute('open', '');
    if (held) document.getElementById(held)?.focus({ preventScroll: true });
    update();
  };
  /** Checks again after an answer that decides what is found. If the engine fails, the earlier list stays, and making the copy says why. */
  const check = async () => {
    changed();
    const { settings } = deck;
    const answer = await ask(deck, 'check', [{ settings, pictureColours: deck.colours }]).catch(() => null);
    if (deck !== app.deck || deck.settings !== settings) return; // something else was chosen meanwhile
    if (answer) Object.assign(deck, answer);
    draw();
    const { found, on } = changeCounts(deck);
    announce(`${count(found, 'change')} found, ${on} on.`);
  };
  const audience = audienceCard(() => { draw(); void check(); });
  draw();

  return {
    title: 'Choose fixes',
    step: 2,
    content: [
      heading('Step 2 of 4', 'Choose fixes', 'Turn any change on or off. Nothing changes until you make your copy.'),
      audience.card,
      list,
    ],
    actions: [total, button('secondary', 'Skip to Download', () => go('download')), button('primary', 'Continue', () => go(step('fixes', 1)), undefined, 'arrow')],
  };
}

// --- Who it is for ----------------------------------------------------------------

const LEVEL_NOTES: Record<Level, string> = {
  A: 'The minimum. It leaves out checks such as colour contrast.',
  AA: 'The usual target. UK public sector websites and apps must meet this level.',
  AAA: 'The strictest level. Some checks need a person, and not every presentation can pass them all.',
};

/** One line with the answers, which opens to change them. `chosen` lists the changes again. */
function audienceCard(chosen: () => void): { card: HTMLElement; update: () => void } {
  const deck = app.deck!;
  const now = h('span', { class: 'strong' });
  const editsMade = h('p', { class: 'small strong' });
  const edited = h('div', { class: 'preset__edited' }, editsMade, button('quiet', 'Reset These Changes', () => {
    card.querySelector('select')!.focus(); // before this button goes
    choose(deck.preset);
  }));

  const choose = (preset: Preset) => {
    choosePreset(deck, preset);
    app.preset = preset;
    chosen();
  };
  const note = h('p', { class: 'small muted', id: 'level-note' });
  const level = h('select', { id: 'level', class: 'field', 'aria-describedby': 'level-note', onchange: () => {
    set(deck, 'wcagLevel', level.value as Level);
    chosen();
  } }, ...LEVELS.map((name) => h('option', {}, name)));

  const question = audienceQuestion(deck.preset, choose);
  const card = h('details', { class: 'card asks' },
    h('summary', { class: 'asks__line' }, h('span', {}, 'For: ', now), h('span', { class: 'asks__change' }, 'Change')),
    h('div', { class: 'preset' }, question.content,
      h('div', { class: 'preset__field' }, h('label', { class: 'strong', for: 'level' }, 'WCAG 2.2 level'), level, note), edited));
  const update = () => {
    now.textContent = presetName(deck.preset);
    question.show(deck.preset);
    level.value = levelOf(deck);
    note.textContent = LEVEL_NOTES[levelOf(deck)];
    const edits = editCount(deck);
    edited.hidden = !edits;
    editsMade.textContent = `You have changed ${count(edits, 'choice')}.`;
  };
  return { card, update };
}

// --- What was found ---------------------------------------------------------------

/** The choices beside a fix, shown while it is on. */
function choices(check: CheckDefinition, chosen: () => void): HTMLElement | null {
  const deck = app.deck!;
  const all = choicesFor(check);
  if (!all.length) return null;
  return h('div', { class: 'fix__choices' }, ...all.map((choice) => {
    const id = `set-${choice.setting}`;
    const now = setting(deck, choice.setting);
    const menu = h('select', { id, class: 'field', onchange: () => {
      set(deck, choice.setting, choice.options[menu.selectedIndex]!.value as never);
      chosen();
    } }, ...choice.options.map(({ value, label }) => h('option', { selected: value === now }, label)));
    return h('div', { class: 'preset__field' }, h('label', { class: 'small strong', for: id }, choice.label), menu);
  }));
}

/** The totals and the list of changes. `update` runs when a switch is pressed, and `chosen` when a choice beside one is made. */
function findings(update: () => void, chosen: () => void): HTMLElement[] {
  const deck = app.deck!;
  const { summary } = deck.result;

  const row = ({ check, where }: Row) => {
    const [mark, label] = BADGES[check.behaviour];
    const input = h('input', { type: 'checkbox', role: 'switch', class: 'switch', id: `fix-${check.id}`, 'aria-describedby': `about-${check.id}`, onchange: () => {
      deck.enabled[check.id] = input.checked;
      if (more) more.hidden = !input.checked;
      changed();
      update();
    } });
    input.checked = !!deck.enabled[check.id];
    const more = choices(check, () => { update(); chosen(); });
    if (more) more.hidden = !input.checked;
    return h('li', { class: 'fix' },
      h('div', { class: 'fix__words' },
        h('h2', { class: 'h3' }, h('label', { for: input.id }, check.title)),
        h('div', { id: `about-${check.id}`, class: 'fix__about' },
          h('p', { class: 'muted' }, check.description),
          h('p', { class: 'fix__facts' },
            h('span', { class: `badge badge--${check.behaviour}` }, icon(mark), label),
            h('span', { class: 'small muted' }, [where, helpsWords(check)].filter(Boolean).join(' ')))),
        more),
      input);
  };

  const wcag = rows(deck, 'wcag');
  const made = checksIn(deck, 'wcag').length;
  const panels = TABS.map(({ standard }, index) => {
    const found = index ? rows(deck, standard) : wcag;
    const rest = clear(deck, standard);
    return h('div', { role: 'tabpanel', id: `panel-${standard}`, 'aria-labelledby': `tab-${standard}`, class: 'handoff' },
      found.length ? h('ul', { class: 'card fixes' }, ...found.map(row)) : h('p', { class: 'card' }, 'Nothing was found here.'),
      rest.length > 0 && h('details', { class: 'card all', id: `all-${standard}` },
        h('summary', { class: 'strong', id: `more-${standard}` }, `Show all changes (${rest.length} more)`),
        h('ul', { class: 'fixes' }, ...rest.map((check) => row({ check, where: 'Found nothing in this presentation.' })))));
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

  return [
    h('ul', { class: 'totals' },
      card('fail', 'danger', summary.wcagFail, summary.wcagFail === 1 ? 'accessibility failure' : 'accessibility failures'),
      card('eye', 'warning', summary.wcagReview, summary.wcagReview === 1 ? 'possible issue' : 'possible issues'),
      card('bulb', 'accent', rows(deck, 'neurodivergent').length, 'suggestions for easier reading')),
    h('div', { class: 'stack' }, tabList, ...panels),
    notice('info', `${count(made, 'check')} made. ${made - wcag.length} found nothing to fix.`,
      'Pictures of text were not checked, because this page can’t read words inside pictures. Look for these yourself.'),
  ];
}
