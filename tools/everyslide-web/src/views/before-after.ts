// SPDX-License-Identifier: GPL-3.0-or-later
// A slide of the deck beside the same slide in the copy that would be made,
// with what changed on it and what a person has to check.

import { announce } from '@openuxtools/common';
import { changed, fixedSlide, go, path, preview } from '../app.ts';
import type { Screen } from '../app.ts';
import { OFFERS, checkTitle, count, tickOf } from '../model.ts';
import type { Deck } from '../model.ts';
import { button, h, working } from '../dom.ts';
import type { Answer } from '../engine.ts';
import { drawnNote, outline, slidePicture } from '../slide.ts';

type Found = Answer<'preview'>['found'][number][number];

/** Where these are answered. A tick here would not say what an image shows. */
const ANSWERED: Record<string, Screen> = { 'alt-text': 'images', 'slide-titles': 'titles', captions: 'captions' };
/** Which table on its slide a missing heading is in, from 0. */
const tableIn = ({ key }: { key: string }) => Number(key.split(':')[1]);
const isUndone = ({ status }: Found) => status === 'excluded';

/** Opens on the slide with the most changes. `update` gets each new answer, and how many items are left to check. */
export function beforeAfter(deck: Deck, first: Answer<'preview'>, update: (answer: Answer<'preview'>, left: number) => void): HTMLElement {
  let answer = first;
  const ticked = (item: Found) => deck.reviewed.includes(tickOf(item));
  /** Ticks do not change how a slide looks, so they are counted here and the copy is not made again for them. */
  const leftOf = (item: Found) => (ticked(item) ? 0 : item.left || Number(tickedAtFirst.has(tickOf(item))));
  let tickedAtFirst = new Set(deck.reviewed);
  const changesTo = (items: Found[]) => items.reduce((n, item) => n + item.changed, 0);
  const leftIn = (items: Found[]) => items.reduce((n, item) => n + leftOf(item), 0);

  const total = () => answer.slideParts.length;
  const most = Math.max(...answer.found.slice(1).map(changesTo));
  let slide = 1 + answer.found.slice(1).findIndex((items) => changesTo(items) === most);
  let open = '';

  const pictures = h('div', { class: 'both' });
  const whole = h('div', {});
  const previous = button('secondary', 'Previous', () => move(slide - 1), 'left');
  const next = button('secondary', 'Next', () => move(slide + 1), undefined, 'right');
  const picker = h('select', { class: 'field', 'aria-label': 'Slide', onchange: () => move(picker.selectedIndex + 1, false) });

  const words = (n: number) => {
    const items = answer.found[n]!;
    const left = leftIn(items);
    const parts = answer.slideParts[n - 1]!;
    return `Slide ${n} of ${total()}: ${count(changesTo(items), 'change')}${left ? `, ${left} to check` : ''}${parts > 1 ? `, now ${parts} slides` : ''}`;
  };
  const recount = () => {
    picker.replaceChildren(...answer.slideParts.map((_, i) => h('option', { selected: i + 1 === slide }, words(i + 1))));
    update(answer, answer.found.reduce((n, items) => n + leftIn(items), 0));
  };

  /** Makes the copy again with another choice, and draws the After slide again to show it. `from` is the button that was pressed. */
  const remake = async (item: Found, from: HTMLButtonElement, doing: string, said: string, choice: Partial<Pick<Deck, 'excluded' | 'offers' | 'headings'>>) => {
    if (pictures.hasAttribute('aria-busy')) return;
    const label = [...from.childNodes];
    from.replaceChildren(...working(doing));
    pictures.setAttribute('aria-busy', 'true');
    const { excluded, offers, headings } = deck;
    Object.assign(deck, choice);
    changed();
    try {
      answer = await preview();
      tickedAtFirst = new Set(deck.reviewed);
    } catch {
      Object.assign(deck, { excluded, offers, headings });
      from.replaceChildren(...label);
      announce('That did not work. Nothing has changed.');
      return;
    } finally {
      pictures.removeAttribute('aria-busy');
    }
    open = item.id;
    show();
    (document.getElementById(from.id) ?? document.getElementById(`undo-${item.id}`))?.focus({ preventScroll: true });
    announce(`${said}: ${checkTitle(item.checkId)}.`);
  };

  const toggled = (list: string[], id: string) => (list.includes(id) ? list.filter((other) => other !== id) : [...list, id]);
  const undo = (item: Found, from: HTMLButtonElement) =>
    remake(item, from, isUndone(item) ? 'Redoing' : 'Undoing', isUndone(item) ? 'Made again' : 'Undone', { excluded: toggled(deck.excluded, item.id) });

  /** The bigger change offered with an item, or the headings its table needs. */
  const more = (item: Found): HTMLElement | null => {
    if (isUndone(item)) return null;
    if (item.offer) {
      const taken = deck.offers.includes(item.id);
      const words = OFFERS[item.offer];
      const take: HTMLButtonElement = button('secondary', taken ? words.undo : words.take, () => void remake(item, take, 'Working', taken ? 'Taken back' : 'Done', { offers: toggled(deck.offers, item.id) }));
      take.id = `offer-${item.id}`;
      return h('div', { class: 'changed__more' }, take);
    }
    const gaps = item.checkId === 'table-headers' ? deck.result.headings.filter((g) => g.slide === slide) : [];
    if (!gaps.length) return null;
    const written = { ...deck.headings };
    const use: HTMLButtonElement = button('secondary', 'Use These Headings', () => {
      const named = gaps.map((g) => !!written[g.key]?.trim());
      // A row only becomes a header row when every column of its table has a name. Another table can be left as it is.
      const empty = gaps.findIndex((g, i) => !named[i] && (named.every((n) => !n) || gaps.some((other, j) => named[j] && tableIn(other) === tableIn(g))));
      if (empty >= 0) {
        problem.textContent = 'Write a heading for each column listed here.';
        inputs[empty]!.setAttribute('aria-invalid', 'true');
        inputs[empty]!.focus();
      } else void remake(item, use, 'Working', 'Headings added', { headings: written });
    });
    use.id = `headings-${item.id}`;
    const problem = h('p', { class: 'small danger strong', role: 'alert', id: `problem-${item.id}` });
    const inputs = gaps.map((gap) => {
      const input: HTMLInputElement = h('input', { type: 'text', class: 'field', id: `heading-${gap.key}`, 'aria-describedby': `about-${gap.key} ${problem.id}`, oninput: () => {
        written[gap.key] = input.value;
        input.removeAttribute('aria-invalid');
        problem.textContent = '';
      } });
      input.value = written[gap.key] ?? '';
      return input;
    });
    return h('div', { class: 'changed__more' },
      ...gaps.map((gap, i) => h('div', { class: 'describe__field' },
        h('label', { class: 'strong', for: inputs[i]!.id }, `Heading for column ${gap.column}${new Set(gaps.map(tableIn)).size > 1 ? ` of table ${tableIn(gap) + 1}` : ''}`),
        inputs[i],
        h('p', { class: 'small muted', id: `about-${gap.key}` }, gap.values.length ? `In this column: ${gap.values.slice(0, 3).join(', ')}` : 'This column is empty.'))),
      problem, use);
  };

  const tick = (item: Found) => {
    const screen = ANSWERED[item.checkId];
    if (screen && path().includes(screen)) {
      return h('div', { class: 'changed__check' }, h('p', {}, h('span', { class: 'strong' }, checkTitle(item.checkId)), h('span', { class: 'small muted' }, item.detail)),
        button('quiet', { images: 'Go to Images', titles: 'Go to Titles', captions: 'Go to Captions' }[screen as 'images'], () => go(screen)));
    }
    const input = h('input', { type: 'checkbox', checked: ticked(item), onchange: () => {
      deck.reviewed = input.checked ? [...deck.reviewed, tickOf(item)] : deck.reviewed.filter((id) => id !== tickOf(item));
      changed();
      recount();
    } });
    return h('div', {}, h('label', { class: 'changed__one' }, input, h('span', {}, h('span', { class: 'strong' }, checkTitle(item.checkId)), h('span', { class: 'small muted' }, item.detail))), more(item));
  };
  const toCheck = (items: Found[], legend: string) => {
    const list = items.filter((item) => leftOf(item) > 0 || ticked(item));
    return list.length ? h('fieldset', { class: 'plain changed' }, h('legend', { class: 'h3' }, legend), h('p', { class: 'small muted' }, 'Tick each one when you have looked at it.'), ...list.map(tick)) : null;
  };

  /** The speaking prompts for the slide shown, to edit. */
  const prompts = ({ suggestion = '' }: Found) => {
    const n = slide;
    const box = h('textarea', { id: 'prompts', rows: 4, 'aria-describedby': 'prompts-help', oninput: () => {
      if (box.value.trim()) deck.speakingPrompts[n] = box.value;
      else delete deck.speakingPrompts[n];
      changed();
    }, onchange: () => void preview().then((made) => {
      // With none written, EverySlide's own come back. The rest of the slide looks the same, so it is not drawn again.
      answer = made;
      if (!deck.speakingPrompts[n]) box.value = made.found[n]!.find((item) => item.checkId === 'speaking-prompts')?.suggestion ?? '';
    }, () => undefined) });
    box.value = deck.speakingPrompts[n] ?? suggestion;
    return h('div', { class: 'preset__field' }, h('label', { class: 'small strong', for: 'prompts' }, `Speaking prompts for slide ${n}`), box,
      h('p', { id: 'prompts-help', class: 'small muted' }, 'Write each prompt on its own line. They go at the top of this slide’s speaker notes, above your own.'));
  };

  /** The changes made to a slide. The chosen one is outlined on `after`, the pictures of that slide in the copy. */
  const whatChanged = (items: Found[], after: HTMLElement[]) => {
    const list = items.filter((item) => item.changed > 0 || isUndone(item));
    if (!list.length) return null;
    const mark = (item: Found) => {
      open = item.id;
      after.forEach((figure, part) => outline(figure, isUndone(item) ? [] : (item.areas ?? []).filter((area) => area.part === part)));
    };
    const start = list.find((item) => item.id === open) ?? list.find((item) => item.areas?.length) ?? list[0]!;
    mark(start);
    return h('fieldset', { class: 'plain changed' },
      h('legend', { class: 'h3' }, 'What changed on this slide'),
      h('p', { class: 'small muted' }, 'Choose a change to outline it on the After slide.'),
      ...list.flatMap((item) => {
        const undone = isUndone(item);
        const take: HTMLButtonElement = button('quiet', undone ? 'Redo' : 'Undo', () => void undo(item, take));
        take.id = `undo-${item.id}`;
        take.append(h('span', { class: 'oux-visually-hidden' }, `: ${checkTitle(item.checkId)}`));
        const where = undone ? ' Undone.' : item.areas?.length ? '' : item.areas ? ' Its place on the slide is not known.' : ' It is not visible on the slide.';
        // One that is also left to check has its other choices there.
        const row = h('div', {}, h('div', { class: 'changed__row' },
          h('label', { class: 'changed__one' },
            h('input', { type: 'radio', name: 'changed', checked: item === start, onchange: () => mark(item) }),
            h('span', {}, h('span', { class: 'strong' }, checkTitle(item.checkId)), h('span', { class: 'small muted' }, `${item.detail}${where}`))),
          take), leftOf(item) > 0 || ticked(item) ? null : more(item));
        return item.checkId === 'speaking-prompts' && !undone ? [row, prompts(item)] : [row];
      }));
  };

  const show = () => {
    recount();
    previous.setAttribute('aria-disabled', String(slide === 1));
    next.setAttribute('aria-disabled', String(slide === total()));
    const items = answer.found[slide]!;
    const after = Array.from({ length: answer.slideParts[slide - 1]! }, (_, part) => slidePicture(deck, answer.slideMap[slide - 1]! + part, '', fixedSlide));
    pictures.replaceChildren(
      h('div', { class: 'stack' }, h('h3', { class: 'h3' }, 'Before'), slidePicture(deck, slide)),
      h('div', { class: 'stack' }, h('h3', { class: 'h3' }, 'After'), ...after),
      h('div', { class: 'stack' }, ...[whatChanged(items, after), toCheck(items, 'Check on this slide')].filter((n) => !!n)));
    whole.replaceChildren(...[toCheck(answer.found[0]!, 'Check in the whole presentation')].filter((n) => !!n));
  };
  const move = (to: number, say = true) => {
    if (to < 1 || to > total() || to === slide || pictures.hasAttribute('aria-busy')) return;
    slide = to;
    open = '';
    show();
    if (say) announce(words(slide));
  };
  show();

  return h('section', { class: 'stack', 'aria-labelledby': 'both-title' },
    h('h2', { class: 'h2', id: 'both-title' }, 'See your slides before and after'),
    h('div', { class: 'both__bar' }, previous, picker, next),
    pictures, whole,
    drawnNote(true));
}
