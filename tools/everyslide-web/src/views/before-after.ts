// SPDX-License-Identifier: GPL-3.0-or-later
// A slide of the deck beside the same slide in the copy that would be made.

import { announce } from '@openuxtools/common';
import { fixedSlide } from '../app.ts';
import { CHECKS } from '../model.ts';
import type { Deck } from '../model.ts';
import { button, h } from '../dom.ts';
import type { Answer } from '../engine.ts';
import { drawnNote, outline, slidePicture } from '../slide.ts';

type Change = Answer<'preview'>['changes'][number][number];

/** The changes made to a slide. The chosen one is outlined on `after`, the pictures of that slide in the copy. */
function whatChanged(changes: Change[], after: HTMLElement[]): HTMLElement | string {
  if (!changes.length) return '';
  const show = ({ areas = [] }: Change) => after.forEach((figure, part) => outline(figure, areas.filter((area) => area.part === part)));
  const first = Math.max(0, changes.findIndex((change) => change.areas?.length));
  show(changes[first]!);
  return h('fieldset', { class: 'plain changed' },
    h('legend', { class: 'h3' }, 'What changed on this slide'),
    h('p', { class: 'small muted' }, 'Choose a change to outline it on the After slide.'),
    ...changes.map((change, i) => h('label', { class: 'changed__one' },
      h('input', { type: 'radio', name: 'changed', checked: i === first, onchange: () => show(change) }),
      h('span', {}, h('span', { class: 'strong' }, CHECKS.find((c) => c.id === change.checkId)?.title ?? change.checkId),
        h('span', { class: 'small muted' }, `${change.detail}${change.areas?.length ? '' : change.areas ? ' Its place on the slide is not known.' : ' It is not visible on the slide.'}`)))));
}

/** Opens on the slide with the most changes. */
export function beforeAfter(deck: Deck, { slideMap, slideParts, changes }: Answer<'preview'>): HTMLElement {
  const counts = changes.map((list) => list.reduce((n, change) => n + change.changed, 0));
  let index = counts.indexOf(Math.max(...counts));
  const where = h('p', { class: 'strong' });
  const made = h('p', { class: 'small muted' });
  const pictures = h('div', { class: 'both' });
  const list = h('div');
  const previous = button('secondary', 'Previous', () => move(-1), 'left');
  const next = button('secondary', 'Next', () => move(1), undefined, 'right');

  const show = () => {
    const slide = index + 1;
    const parts = slideParts[index]!;
    const n = counts[index]!;
    where.textContent = `Slide ${slide} of ${changes.length}`;
    made.textContent = `Changes made to this slide: ${n}.${parts > 1 ? ` Its text now runs over ${parts} slides.` : ''}`;
    previous.setAttribute('aria-disabled', String(index === 0));
    next.setAttribute('aria-disabled', String(slide === changes.length));
    const after = Array.from({ length: parts }, (_, part) => slidePicture(deck, slideMap[index]! + part, '', fixedSlide));
    pictures.replaceChildren(
      h('div', { class: 'stack' }, h('h3', { class: 'h3' }, 'Before'), slidePicture(deck, slide)),
      h('div', { class: 'stack' }, h('h3', { class: 'h3' }, 'After'),
        ...after));
    list.replaceChildren(whatChanged(changes[index]!, after));
  };
  const move = (by: number) => {
    if (index + by < 0 || index + by >= changes.length) return;
    index += by;
    show();
    announce(`${where.textContent}. ${made.textContent}`);
  };
  show();

  return h('section', { class: 'stack', 'aria-labelledby': 'both-title' },
    h('h2', { class: 'h2', id: 'both-title' }, 'See your slides before and after'),
    h('div', { class: 'both__bar' }, previous, h('div', {}, where, made), next),
    pictures,
    list,
    drawnNote(true));
}
