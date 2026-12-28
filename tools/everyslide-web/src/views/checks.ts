// SPDX-License-Identifier: GPL-3.0-or-later
// Step 3: the parts only a person can do. Image descriptions, slide titles
// and the reading order.

import { announce } from '@openuxtools/common';
import type { ImageInfo } from '@openuxtools/accessible-slides/engine/index.ts';
import type { ReadingItem } from '@openuxtools/accessible-slides/engine/reading.ts';
import { app, changed, go, onMac, preview, step } from '../app.ts';
import type { Screen, View } from '../app.ts';
import { button, h, icon, notice } from '../dom.ts';
import { ask } from '../engine.ts';
import { heading, macApp } from '../frame.ts';
import { drawnNote, slidePicture } from '../slide.ts';
import { imagesToDescribe, numberWord, placeWord, titleReason, titlesToCheck } from '../model.ts';
import type { Deck } from '../model.ts';

const NAMES: Partial<Record<Screen, string>> = { images: 'Go to Images', titles: 'Go to Titles', order: 'Go to Reading Order', download: 'Go to Download' };
const onward = (from: Screen) => {
  const next = step(from, 1);
  return button('primary', NAMES[next]!, () => go(next), undefined, 'arrow');
};
const back = (from: Screen) => button('quiet', 'Back', () => go(step(from, -1)));

// --- Images -----------------------------------------------------------------------

const TYPES: Record<string, string> = { svg: 'image/svg+xml', jpg: 'image/jpeg', png: 'image/png', gif: 'image/gif', bmp: 'image/bmp', webp: 'image/webp' };
let pictures = { deck: 0, urls: new Map<string, Promise<string | null>>() };

/** The address of a picture from the deck. Each is read once. */
function pictureUrl(deck: Deck, path: string): Promise<string | null> {
  if (pictures.deck !== deck.id) {
    for (const url of pictures.urls.values()) void url.then((u) => u && URL.revokeObjectURL(u));
    pictures = { deck: deck.id, urls: new Map() };
  }
  let url = pictures.urls.get(path);
  if (!url) {
    const type = TYPES[path.split('.').pop()!.toLowerCase().replace('jpeg', 'jpg')] ?? '';
    url = ask(deck, 'picture', [path]).then((bytes) => (bytes ? URL.createObjectURL(new Blob([bytes], { type })) : null)).catch(() => null);
    pictures.urls.set(path, url);
  }
  return url;
}

const KINDS = { picture: 'picture', chart: 'chart', diagram: 'diagram', video: 'video' };

/** The picture itself. `missing` runs when the browser cannot draw it (charts, diagrams, WMF and EMF drawings). */
function picture(deck: Deck, image: ImageInfo, large: boolean, missing = () => {}): HTMLElement {
  const holder = h('span', { class: large ? 'picture' : 'thumb' });
  const none = () => {
    holder.replaceChildren(icon('image'));
    missing();
  };
  if (!image.mediaPath) none();
  else {
    void pictureUrl(deck, image.mediaPath).then((url) => {
      if (!url) return none();
      // Described by the words around it: this is the picture that has no description yet.
      holder.replaceChildren(h('img', { src: url, alt: large ? `The image to describe, from slide ${image.slide}` : '', onerror: none }));
    });
  }
  return holder;
}

/** The image to describe beside the slide it is on, or only the slide when the image cannot be shown by itself. */
function imageOnSlide(deck: Deck, image: ImageInfo): HTMLElement {
  const alone = h('figure', { class: 'describe__image' });
  const both = h('div', { class: 'describe__see' }, alone, slidePicture(deck, image.slide, `On slide ${image.slide}`));
  alone.append(
    picture(deck, image, true, () => {
      both.classList.add('describe__see--slide');
      const name = `“${image.chartTitle || image.name}”`;
      // Without a media file it is a chart or diagram, which the slide shows. A file type the browser cannot draw is blank on the slide too.
      alone.replaceChildren(h('p', {}, image.mediaPath
        ? `Your browser can’t draw ${name}, so it may be missing from this slide. Open the presentation beside this page to see it.`
        : `This page can’t show this ${KINDS[image.kind]} by itself. Look for ${name} on the slide.`));
    }),
    h('figcaption', { class: 'small muted' }, 'The image'));
  return both;
}

export function imagesView(): View {
  const deck = app.deck!;
  const images = imagesToDescribe(deck);
  app.image = Math.min(app.image, images.length - 1);
  const isDone = (image: ImageInfo) => !!deck.altText[image.key];
  const label = (image: ImageInfo) => {
    const same = images.filter((i) => i.slide === image.slide);
    return same.length > 1 ? `Slide ${image.slide}, image ${same.indexOf(image) + 1}` : `Slide ${image.slide}`;
  };

  const progress = h('p', { class: 'small muted actions__note' });
  const states = images.map(() => h('span', { class: 'small image__state' }));
  const items = images.map((image, index) =>
    h('button', { type: 'button', class: 'image', onclick: () => select(index) },
      picture(deck, image, false), h('span', { class: 'image__words' }, h('span', { class: 'strong' }, label(image)), states[index]!)));
  const detail = h('div', { class: 'describe' });
  const next = h('div', { class: 'actions__next' });

  const update = () => {
    images.forEach((image, index) => {
      const done = isDone(image);
      const open = index === app.image;
      states[index]!.replaceChildren(...(done ? [icon('check'), 'Done'] : [open ? 'Open now' : 'To do']));
      states[index]!.className = `small image__state ${done ? 'success' : open ? 'accent' : 'muted'}`;
      items[index]!.setAttribute('aria-current', String(open));
    });
    progress.textContent = `${images.filter(isDone).length} of ${images.length} images done`;
    const last = app.image === images.length - 1;
    const wanted = last ? 'last' : isDone(images[app.image]!) ? 'next' : 'skip';
    if (next.dataset.wanted === wanted) return; // keep the keyboard where it is
    next.dataset.wanted = wanted;
    next.replaceChildren(last ? onward('images') : button(wanted === 'next' ? 'primary' : 'secondary', wanted === 'next' ? 'Next Image' : 'Skip for Now', () => select(app.image + 1), undefined, 'arrow'));
  };

  /** Keeps the open image in sight in a long list, without moving the page. */
  const reveal = () => {
    const [item, box] = [items[app.image]!.getBoundingClientRect(), list.getBoundingClientRect()];
    // The bar with Back and Next covers the end of the list in a low window.
    const bottom = Math.min(box.bottom, document.querySelector('.actions')!.getBoundingClientRect().top);
    if (item.top < box.top) list.scrollTop += item.top - box.top - 8;
    else if (item.bottom > bottom) list.scrollTop += item.bottom - bottom + 8;
  };
  const select = (index: number, focus = true) => {
    app.image = index;
    const image = images[index]!;
    const now = deck.altText[image.key];
    const added = h('p', { class: 'small strong success describe__added', role: 'status' });
    const save = () => {
      const text = words.value.trim();
      if (decorative.checked || text) deck.altText[image.key] = { text, decorative: decorative.checked, reviewed: true };
      else delete deck.altText[image.key];
      field.hidden = decorative.checked;
      const message = decorative.checked ? 'Marked as decorative' : text ? 'Description added' : '';
      if (added.textContent !== message) added.replaceChildren(...(message ? [icon('check'), message] : []));
      update();
    };
    const edit = () => { changed(); save(); };
    const decorative = h('input', { type: 'checkbox', class: 'checkbox', id: 'decorative', 'aria-describedby': 'decorative-help', onchange: edit });
    const words = h('textarea', { id: 'description', rows: 3, placeholder: 'Say what the image shows and why it is there', 'aria-describedby': 'description-help', oninput: edit });
    decorative.checked = !!now?.decorative;
    words.value = now?.text ?? '';
    const field = h('div', { class: 'describe__field' },
      h('label', { for: 'description', class: 'strong' }, 'Description'),
      words,
      h('p', { id: 'description-help', class: 'small muted' }, `One or two sentences are enough. Leave out “image of”.${image.altText ? ` The presentation says “${image.altText}” now.` : ''}`));
    const title = h('h2', { class: 'h3 describe__title', tabindex: -1 }, `${label(image)}`, h('span', { class: 'small muted' }, `Image ${index + 1} of ${images.length}`));
    detail.replaceChildren(
      title,
      imageOnSlide(deck, image),
      h('div', {},
        h('div', { class: 'tick' }, decorative, h('label', { for: 'decorative', class: 'strong' }, 'This image is decorative')),
        h('p', { id: 'decorative-help', class: 'small muted' }, 'Screen readers will skip it. Use this for backgrounds and patterns.')),
      field, added);
    save();
    if (focus) {
      reveal();
      title.focus({ preventScroll: true });
      // Beside the list it is in view already, and the page stays still.
      const { top } = title.getBoundingClientRect();
      if (top < 0 || top > innerHeight * 0.75) detail.scrollIntoView({ block: 'nearest' });
    }
  };
  // On a phone the list folds away, so the open image comes first.
  const list = h('details', { class: 'images__list' }, h('summary', { class: 'strong' }, 'All images'), h('ul', {}, ...items.map((item) => h('li', {}, item))));
  list.open = matchMedia('(min-width: 60rem)').matches;
  select(app.image, false);
  requestAnimationFrame(reveal); // once the list is on the page

  return {
    title: 'Describe your images',
    step: 3,
    content: [
      heading('Step 3 of 4 · Images', 'Describe your images', 'A description tells people who can’t see the image what it shows.'),
      h('div', { class: 'images' },
        h('div', { class: 'images__side' }, h('div', { class: 'images__fit' }, list, onMac && h('p', { class: 'small muted images__hint' }, h('a', { href: macApp('images'), target: '_blank', rel: 'noopener noreferrer' }, 'EverySlide for Mac'), ' can draft these for you to check.'))),
        detail),
      drawnNote(),
    ],
    actions: [
      button('quiet', 'Back', () => (app.image > 0 ? select(app.image - 1) : go(step('images', -1)))),
      progress, next,
    ],
  };
}

// --- Titles -----------------------------------------------------------------------

export function titlesView(): View {
  const deck = app.deck!;
  const titles = titlesToCheck(deck);
  const progress = h('p', { class: 'small muted actions__note' });
  const countAdded = () => { progress.textContent = `${titles.filter((t) => deck.titles[t.slide]).length} of ${titles.length} titles added`; };
  countAdded();

  const cards = titles.map(({ slide, suggestion }) => {
    const input = h('input', { type: 'text', id: `title-${slide}`, class: 'field', 'aria-describedby': `reason-${slide} error-${slide}`, oninput: () => problem('') });
    input.value = deck.titles[slide]?.text ?? suggestion;
    const error = h('p', { id: `error-${slide}`, class: 'small danger strong' });
    const problem = (text: string) => {
      error.textContent = text;
      input.toggleAttribute('aria-invalid', !!text);
    };
    const state = h('span', { class: 'small' });
    const use = button('secondary', '', () => {
      changed();
      if (deck.titles[slide]) {
        delete deck.titles[slide];
        update();
        input.focus();
        return;
      }
      const text = input.value.trim();
      if (!text) {
        problem('Type a title first.');
        input.focus();
        return;
      }
      deck.titles[slide] = { text, reviewed: true };
      update();
      announce(`Title added to slide ${slide}.`);
    });
    const update = () => {
      const added = !!deck.titles[slide];
      card.classList.toggle('card--done', added);
      input.readOnly = added;
      state.className = `small ${added ? 'success strong' : 'muted'}`;
      state.replaceChildren(...(added ? [icon('check'), 'Title added'] : ['Suggested title']));
      use.replaceChildren(h('span', {}, added ? 'Change Title' : 'Use This Title'), h('span', { class: 'oux-visually-hidden' }, ` for slide ${slide}`));
      countAdded();
    };
    const card = h('li', { class: 'card title' }, slidePicture(deck, slide), h('div', { class: 'title__form' },
      h('div', { class: 'title__top' }, h('h2', { class: 'h3' }, h('label', { for: input.id }, `Slide ${slide}`)), state),
      input, h('p', { id: `reason-${slide}`, class: 'small muted' }, titleReason(deck, slide)), error, use));
    update();
    return card;
  });

  return {
    title: 'Check slide titles',
    step: 3,
    content: [
      heading('Step 3 of 4 · Titles', `Check ${numberWord(titles.length)} slide ${titles.length === 1 ? 'title' : 'titles'}`,
        'Screen reader users move through a presentation by its titles. Edit a suggestion, or use it as it is. If you skip one, the suggestion is added and listed for you to check.'),
      h('ul', { class: 'stack' }, ...cards),
      drawnNote(),
    ],
    actions: [back('titles'), progress, onward('titles')],
  };
}

// --- Reading order ------------------------------------------------------------------

const ITEM_NAMES: Record<ReadingItem['kind'], string> = {
  title: 'Title', text: 'Text', footer: 'Footer', picture: 'Picture', chart: 'Chart', diagram: 'Diagram', video: 'Video', audio: 'Sound', table: 'Table', group: 'Group', shape: 'Object', object: 'Object',
};

export function orderView(): View {
  const deck = app.deck!;
  const body = h('div', { class: 'stack' }, h('p', { class: 'oux-visually-hidden' }, 'Getting the reading order.'), ...[1, 2, 3].map(() => h('div', { class: 'card skeleton', 'aria-hidden': 'true' }, h('span', { class: 'bone bone--title' }), h('span', { class: 'bone' }))));
  const progress = h('p', { class: 'small muted actions__note' });
  const countChanges = () => {
    const n = Object.keys(deck.readingOrder).length;
    progress.textContent = n ? `Order changed on ${n === 1 ? '1 slide' : `${n} slides`}` : 'No changes to reading order';
  };
  countChanges();

  void preview().then(({ reading }) => { if (body.isConnected) body.replaceChildren(...orderList(deck, reading, countChanges)); }, (error: Error) => {
    body.replaceChildren(notice('problem', 'The reading order could not be shown.', `You can still go on and make your copy. The problem was: ${error.message}`));
  });

  return {
    title: 'Check the reading order',
    step: 3,
    content: [
      heading('Step 3 of 4 · Reading order', 'Check the reading order', 'Screen readers read the items on a slide from top to bottom of this list. This step is optional.'),
      body,
    ],
    actions: [back('order'), progress, onward('order')],
  };
}

function orderList(deck: Deck, reading: ReadingItem[][][], onChange: () => void): Node[] {
  /** What is read on each slide. Where text ran onto a new slide, the first part holds the order. */
  const slides = reading.map((parts) => parts[0]!.filter((item) => !item.skipped));
  const automatic = new Map<number, string[]>();
  let slide = Math.max(0, slides.findIndex((items) => items.length > 1));
  let moved = '';

  const list = h('ol', { class: 'stack order' });
  const shown = h('div', { class: 'order__slide' });
  const message = h('div', { role: 'status' });
  const reset = button('quiet', 'Use the Automatic Order', () => {
    delete deck.readingOrder[slide + 1];
    const keys = automatic.get(slide)!;
    slides[slide]!.sort((a, b) => keys.indexOf(a.key) - keys.indexOf(b.key));
    moved = '';
    changed();
    show();
    announce('The automatic reading order is back.');
    picker.focus();
  });
  const title = (index: number) => deck.result.slides[index] && slides[index]!.find((i) => i.kind === 'title')?.text.replace(/\s+/g, ' ').slice(0, 60);
  const picker = h('select', { class: 'field', 'aria-label': 'Slide', onchange: () => choose(Number(picker.value)) },
    ...slides.map((_, index) => h('option', { value: index }, `Slide ${index + 1} of ${slides.length}${title(index) ? `: ${title(index)}` : ''}`)));
  const previous = h('button', { type: 'button', class: 'round', 'aria-label': 'Previous slide', onclick: () => choose(slide - 1) }, icon('left'));
  const following = h('button', { type: 'button', class: 'round', 'aria-label': 'Next slide', onclick: () => choose(slide + 1) }, icon('right'));
  const showSlide = () => shown.replaceChildren(slidePicture(deck, slide + 1), drawnNote());
  const choose = (index: number) => {
    slide = index;
    moved = '';
    show();
    showSlide();
    // The button pressed is unavailable at either end, so the keyboard moves on.
    if (document.activeElement === document.body) picker.focus();
  };

  const move = (from: number, by: 1 | -1) => {
    const items = slides[slide]!;
    if (!deck.readingOrder[slide + 1] && !automatic.has(slide)) automatic.set(slide, items.map((i) => i.key));
    const [item] = items.splice(from, 1);
    items.splice(from + by, 0, item!);
    deck.readingOrder[slide + 1] = items.map((i) => i.key);
    moved = item!.key;
    changed();
    show();
    const buttons = list.children[from + by]!.querySelectorAll<HTMLButtonElement>('button');
    (by < 0 ? [...buttons] : [...buttons].reverse()).find((b) => !b.disabled)?.focus();
  };

  const show = () => {
    const items = slides[slide]!;
    picker.value = String(slide);
    previous.disabled = slide === 0;
    following.disabled = slide === slides.length - 1;
    list.replaceChildren(...items.map((item, index) => {
      const words = item.text || (item.missing ? `${item.name} has no description, so a screen reader can’t say what it shows.` : item.name);
      const arrow = (by: 1 | -1) => h('button', {
        type: 'button', class: 'round', disabled: index + by < 0 || index + by >= items.length,
        'aria-label': `${by < 0 ? 'Move up' : 'Move down'}: ${ITEM_NAMES[item.kind]}, ${words.slice(0, 60)}`, onclick: () => move(index, by),
      }, icon(by < 0 ? 'up' : 'down'));
      return h('li', { class: `order__item ${item.key === moved ? 'order__item--moved' : ''}` },
        h('span', { class: 'h3 order__number', 'aria-hidden': 'true' }, String(index + 1)),
        h('div', { class: 'order__words' }, h('p', { class: 'small strong muted' }, ITEM_NAMES[item.kind]), h('p', { class: item.text ? '' : 'warning' }, words)),
        arrow(-1), arrow(1));
    }));
    if (!items.length) list.append(h('li', { class: 'order__item' }, 'Nothing on this slide is read.'));
    const at = items.findIndex((i) => i.key === moved);
    message.replaceChildren(at >= 0
      ? notice('done', `The ${ITEM_NAMES[items[at]!.kind].toLowerCase()} is now read ${placeWord(at)}.`, 'The slide looks the same, unless items on it overlap.')
      : notice('info', 'EverySlide sets this order for you.', 'Change it if something is read too early or too late. The slide looks the same, unless items on it overlap.'));
    // An order chosen before the list was made again has no automatic order to go back to here.
    reset.hidden = !deck.readingOrder[slide + 1] || !automatic.has(slide);
    onChange();
  };
  show();
  showSlide();
  return [h('div', { class: 'order__pick' }, previous, picker, following), h('div', { class: 'order__both' }, shown, h('div', { class: 'stack' }, list, reset, message))];
}
