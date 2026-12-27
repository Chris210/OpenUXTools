// SPDX-License-Identifier: GPL-3.0-or-later
// "Who is this for?": the one question that picks a preset. Asked before a
// deck is added, and again on Choose fixes, which also asks where it is used.

import { PRESETS, presetFor } from '@openuxtools/accessible-slides/engine/presets.ts';
import type { Preset } from '@openuxtools/accessible-slides/engine/presets.ts';
import { h } from '../dom.ts';

export const presetName = ({ need, audience }: Preset) => (audience ? `${need}, ${audience.toLowerCase()}` : need);

/** The question, its follow-up for the needs that have one, and what the answer does. `inFull` false leaves out the follow-up and the advice. `show` sets the answer without asking `choose`. */
export function audienceQuestion(now: Preset, choose: (preset: Preset) => void, inFull = true): { content: HTMLElement; show: (preset: Preset) => void } {
  const about = h('ul', { id: 'preset-about', class: 'preset__about' });
  const picked = (preset: Preset) => { show(preset); choose(preset); };
  // The place is remembered across needs that have none, such as Low vision.
  const who = h('select', { id: 'who', class: 'field', 'aria-describedby': 'preset-about', onchange: () => picked(presetFor(who.value, where.value)) },
    ...[...new Set(PRESETS.map((p) => p.need))].map((need) => h('option', {}, need)));
  const where = h('select', { id: 'where', class: 'field', 'aria-describedby': 'preset-about', onchange: () => picked(presetFor(who.value, where.value)) },
    ...[...new Set(PRESETS.map((p) => p.audience).filter(Boolean))].map((name) => h('option', {}, name)));
  const followUp = h('div', { class: 'preset__field' }, h('label', { class: 'strong', for: 'where' }, 'Where will they use it?'), where);
  where.value = now.audience || PRESETS.find((p) => p.audience && p.first)!.audience;

  const show = ({ need, audience, description, note }: Preset) => {
    who.value = need;
    if (audience) where.value = audience;
    followUp.hidden = !inFull || !audience;
    about.replaceChildren(h('li', {}, description), ...(note ? [h('li', {}, note)] : []));
  };
  show(now);

  return {
    show,
    content: h('div', { class: 'preset' },
      h('div', { class: 'preset__menus' }, h('div', { class: 'preset__field' }, h('label', { class: 'strong', for: 'who' }, 'Who is this for?'), who), followUp),
      about,
      inFull && h('p', { class: 'small muted' }, 'A preset is a starting point. What helps differs from person to person, so ask your audience where you can.')),
  };
}
