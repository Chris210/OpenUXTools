// SPDX-License-Identifier: GPL-3.0-or-later
// A slide of the deck beside the same slide in the copy that would be made.

import { announce } from '@openuxtools/common';
import { fixedSlide } from '../app.ts';
import type { Deck } from '../model.ts';
import { button, h } from '../dom.ts';
import type { Answer } from '../engine.ts';
import { drawnNote, slidePicture } from '../slide.ts';

/** Opens on the slide with the most changes. */
export function beforeAfter(deck: Deck, { slideMap, slideParts, changes }: Answer<'preview'>): HTMLElement {
  let index = changes.indexOf(Math.max(...changes));
  const where = h('p', { class: 'strong' });
  const made = h('p', { class: 'small muted' });
  const pictures = h('div', { class: 'both' });
  const before = button('secondary', 'Previous', () => move(-1), 'left');
  const after = button('secondary', 'Next', () => move(1), undefined, 'right');

  const show = () => {
    const slide = index + 1;
    const parts = slideParts[index]!;
    const n = changes[index]!;
    where.textContent = `Slide ${slide} of ${changes.length}`;
    made.textContent = `Changes made to this slide: ${n}.${parts > 1 ? ` Its text now runs over ${parts} slides.` : ''}`;
    before.setAttribute('aria-disabled', String(index === 0));
    after.setAttribute('aria-disabled', String(slide === changes.length));
    pictures.replaceChildren(
      h('div', { class: 'stack' }, h('h3', { class: 'h3' }, 'Before'), slidePicture(deck, slide)),
      h('div', { class: 'stack' }, h('h3', { class: 'h3' }, 'After'),
        ...Array.from({ length: parts }, (_, part) => slidePicture(deck, slideMap[index]! + part, '', fixedSlide))));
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
    h('div', { class: 'both__bar' }, before, h('div', {}, where, made), after),
    pictures,
    drawnNote(true));
}
