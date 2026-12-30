// SPDX-License-Identifier: GPL-3.0-or-later
// Step 4: make the copy, download it, and say what is left to check.

import { announce } from '@openuxtools/common';
import { app, choicesOf, go, onMac, preview, startAgain } from '../app.ts';
import type { View } from '../app.ts';
import { button, h, icon, notice, outsideLink, saveFile, working } from '../dom.ts';
import { ask, EngineError, stop } from '../engine.ts';
import type { IconName } from '../icons.ts';
import { GITHUB, heading, macApp } from '../frame.ts';
import { beforeAfter } from './before-after.ts';
import { changeCounts, count, helpForError, imagesToDescribe, leftToCheck, needsChecking, outputName, reportName, runOptions, slideWords, titlesToCheck, videosToCaption, withoutAltText } from '../model.ts';

const PPTX = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

const saveDeck = () => saveFile(app.copy!.file, app.copy!.name, PPTX);
async function saveReports(): Promise<void> {
  const copy = app.copy!;
  const { name } = app.deck!; // kept now, as Start Again may be pressed while this waits
  for (const type of copy.reports) {
    // Browsers can drop a download that starts at the same moment as another.
    await wait(400);
    saveFile(type === 'html' ? copy.reportHtml : copy.reportCsv, reportName(name, type), `text/${type};charset=utf-8`);
  }
}

/** Said before and after the download, as a longer deck can overrun its time. */
const grown = (words: string) => notice('info', words, 'Look at the new slides, and allow for them when you present.');

export function downloadView(): View {
  const deck = app.deck!;
  const { found, on } = changeCounts(deck);
  const images = imagesToDescribe(deck);
  const answers = images.map((i) => deck.altText[i.key]).filter((d) => !!d);
  const described = answers.filter((d) => d.reviewed);
  const drafts = answers.length - described.length;
  const decorative = described.filter((d) => d.decorative).length;
  const titles = titlesToCheck(deck);
  const checked = titles.filter((t) => deck.titles[t.slide]).length;
  const videos = videosToCaption(deck);
  const captioned = videos.filter((v) => deck.captions[v.key]).length;
  const orders = Object.keys(deck.readingOrder).map(Number);

  const row = (mark: IconName, title: string | Node, text: string) => h('li', { class: 'line' }, icon(mark), h('p', {}, h('span', { class: 'strong' }, title), h('span', { class: 'small muted' }, text)));
  const left = h('span', {}, 'Counting what is left to check');
  const growth = h('div', { role: 'status' });
  const slides = h('div', { class: 'stack' }, h('p', { class: 'muted' }, 'Making a trial copy to show you…'));
  void preview().then((answer) => {
    slides.replaceChildren(beforeAfter(deck, answer, ({ growth: words }, needsReview) => {
      growth.replaceChildren(...(words ? [grown(words)] : []));
      left.textContent = needsReview ? `${count(needsReview, 'item is', 'items are')} left for you to check` : 'Nothing is left on the list to check';
    }));
  }, () => {
    slides.remove();
    left.textContent = 'Some items may be left for you to check';
  });

  const report = (type: 'html' | 'csv', title: string, text: string) => {
    const input = h('input', { type: 'checkbox', class: 'checkbox', id: `report-${type}`, 'aria-describedby': `report-${type}-help`, onchange: () => { app.reports[type] = input.checked; } });
    input.checked = app.reports[type];
    return h('div', { class: 'card tick' }, input, h('div', {}, h('label', { for: input.id, class: 'strong' }, title), h('p', { id: `report-${type}-help`, class: 'small muted' }, text)));
  };

  const note = h('p', { class: 'small muted actions__note' }, 'Your original file will not change');
  const choices = h('fieldset', { class: 'plain stack' }, h('legend', { class: 'h2' }, 'Add a report'),
    report('html', 'Report to read', 'A web page that lists every change and every item left to check (HTML)'),
    report('csv', 'Report for a spreadsheet', 'The same list, for Excel or Numbers (CSV)'));
  const problem = h('div', { role: 'alert' });
  let making = false;

  const make = button('primary', 'Fix and Download', () => void run(), 'download');
  const leave = button('quiet', 'Back', () => {
    if (!making) return history.back(); // to Choose fixes after Skip to Download, or to the last check
    stop();
  });
  const label = [...make.childNodes];

  const run = async () => {
    if (making) return;
    making = true;
    problem.replaceChildren();
    make.style.minWidth = `${make.offsetWidth}px`;
    make.replaceChildren(...working('Making Your Copy'));
    make.setAttribute('aria-disabled', 'true');
    choices.disabled = true;
    leave.lastElementChild!.textContent = 'Cancel';
    announce('Making your copy.');
    try {
      const noAltText = withoutAltText(deck);
      const names = { fileName: deck.name, outputName: outputName(deck.name), date: new Intl.DateTimeFormat('en-GB', { dateStyle: 'long' }).format(new Date()) };
      const chosen = JSON.stringify(choicesOf(deck));
      const answer = await ask(deck, 'fix', [runOptions(deck), names], ({ slide, total }) => { note.textContent = `Slide ${slide} of ${total}`; });
      app.copy = { ...answer, name: names.outputName, noAltText, reports: (['html', 'csv'] as const).filter((type) => app.reports[type]) };
      // A change made while this ran, such as Undo, is not in the copy.
      app.unsaved = JSON.stringify(choicesOf(deck)) !== chosen;
      saveDeck();
      if (make.isConnected) go('done');
      await saveReports();
    } catch (error) {
      const { code, message } = error as EngineError;
      if (code !== 'cancelled') {
        const help = helpForError(code, message, deck.name);
        problem.replaceChildren(notice('problem', 'Your copy was not made.', `${help.why} ${help.steps[0]}`));
      } else announce('Stopped. No copy was made.');
      making = false;
      make.replaceChildren(...label);
      make.removeAttribute('aria-disabled');
      choices.disabled = false;
      leave.lastElementChild!.textContent = 'Back';
      note.textContent = 'Your original file will not change';
    }
  };

  return {
    title: 'Make your copy',
    step: 4,
    content: [
      heading('Step 4 of 4', 'Make your copy', 'Your fixes go into a new file. Your original stays as it was.'),
      h('ul', { class: 'card lines' },
        row('wand', `${count(on, 'type of change is', 'types of change are')} on`, found > on ? `${found - on} ${found - on === 1 ? 'is' : 'are'} off` : 'Every change that was found is on'),
        images.length && row('image', `${described.length} of ${images.length} images ${images.length === 1 ? 'is' : 'are'} done`,
          [`${described.length - decorative} described, ${decorative} decorative`, drafts > 0 && `${count(drafts, 'draft')} you have not checked`, images.length > answers.length && `${images.length - answers.length} still ${images.length - answers.length === 1 ? 'needs' : 'need'} a description`].filter(Boolean).join('. ')),
        videos.length && row('eye', `${captioned} of ${videos.length} videos ${videos.length === 1 ? 'has' : 'have'} captions from you`, slideWords(videos.map((v) => v.slide))),
        titles.length && row('title', `${count(titles.length, 'slide title is', 'slide titles are')} added`,
          [slideWords(titles.map((t) => t.slide)), titles.length > checked && `${titles.length - checked} ${titles.length - checked === 1 ? 'is a suggestion' : 'are suggestions'} you have not checked`].filter(Boolean).join('. ')),
        orders.length && row('order', `The reading order is changed on ${count(orders.length, 'slide')}`, slideWords(orders)),
        row('eye', left, 'Listed after you download')),
      growth,
      slides,
      choices,
      notice('check', 'Check the layout before you share the copy.', 'This page draws the slides itself, and your presentation app may lay out some text differently. Open the copy there and look at each slide.'),
      problem,
    ].filter((n) => n instanceof HTMLElement),
    actions: [leave, note, make],
  };
}

// --- Done -------------------------------------------------------------------------

const HIDE_INVITATION = 'everyslide-hide-mac';

/** The one invitation, after the download, for Mac visitors who have not said Not Now. That is remembered on this device only. */
function invitation(): HTMLElement | false {
  let hidden = false;
  try { hidden = !!localStorage.getItem(HIDE_INVITATION); } catch { /* No storage: it can only be hidden for this visit. */ }
  if (!onMac || hidden) return false;
  const line = (text: string) => h('span', {}, text);
  const panel = h('section', { class: 'invite', 'aria-labelledby': 'invite-title' },
    h('div', { class: 'invite__top' },
      h('div', {},
        h('h2', { class: 'h2', id: 'invite-title' }, 'Watch each slide change as you fix it'),
        h('p', {}, 'EverySlide for Mac keeps before and after beside the list of changes while you work. It also reads words inside pictures, and drafts picture descriptions and video captions for you to check.'),
        h('p', { class: 'small muted' }, 'Free. Needs macOS 14 or later.')),
      h('div', { class: 'window', 'aria-hidden': 'true' },
        h('p', { class: 'window__bar' }, h('i'), h('i'), h('i'), h('b', {}, 'Slide 3 of 13')),
        h('div', {}, h('b', {}, 'Before'), h('p', { class: 'window__before' }, line('WHY RESEARCH MATTERS'), line('Research shows what people do, not what we hope they do. It costs less than fixing a finished product. It also settles arguments with evidence.'))),
        h('div', {}, h('b', {}, 'After'), h('p', { class: 'window__after' }, h('b', {}, 'Why research matters'), line('• Research shows what people do, not what we hope they do.'), line('• It costs less than fixing a finished product.'), line('• It also settles arguments with evidence.'))),
        h('p', { class: 'window__note' }, 'Text contrast, capitals, font and line spacing changed'))),
    h('div', { class: 'row' },
      outsideLink('secondary', 'Get EverySlide for Mac', macApp('after-download')),
      button('secondary', 'Not Now', () => {
        try { localStorage.setItem(HIDE_INVITATION, '1'); } catch { /* As above. */ }
        panel.remove();
        document.querySelector<HTMLElement>('h1')?.focus();
        announce('Hidden. EverySlide for Mac is still linked at the top of the page.');
      })));
  return panel;
}

export function doneView(): View {
  const { counts, items, slideMap, name, reports, growth, addedNote, noAltText } = app.copy!;
  const left = leftToCheck(items, slideMap);
  const title = needsChecking(items) ? 'Your copy still needs checking' : 'Your copy is ready';
  const total = (n: number, words: string) => h('li', { class: 'card total total--large' }, h('span', { class: 'h1' }, String(n)), h('span', { class: 'small strong muted' }, words));
  return {
    title,
    step: 5,
    content: [
      heading('Finished', title),
      h('div', { class: 'saved' }, icon('check', 'success'),
        h('p', {}, h('span', { class: 'strong' }, name), h('span', { class: 'small' }, `Look in your Downloads folder${reports.length ? `. ${reports.length === 1 ? 'The report is' : 'Both reports are'} there too` : ''}.`)),
        h('div', { class: 'saved__buttons' },
          button('quiet', 'Download Again', saveDeck, 'download'),
          reports.length > 0 && button('quiet', reports.length === 1 ? 'Download Report Again' : 'Download Reports Again', () => void saveReports(), 'download'))),
      noAltText > 0 && notice('check', `Images with no alt text: ${noAltText}.`, 'People who use a screen reader will not know what they show. Choose Change Fixes, keep Alternative text on, then describe each image or mark it as decorative.'),
      h('ul', { class: 'totals' },
        total(counts.changesApplied, counts.changesApplied === 1 ? 'change made' : 'changes made'),
        total(counts.slidesChanged, counts.slidesChanged === 1 ? 'slide changed' : 'slides changed'),
        total(counts.needsReview, counts.needsReview === 1 ? 'item to check' : 'items to check')),
      growth && grown(growth),
      addedNote && notice('info', addedNote, 'Slide numbers below are the numbers in the copy. Delete a “Slides to review” slide before you present.'),
      left.length > 0 && h('section', { class: 'stack', 'aria-labelledby': 'left-title' },
        h('div', { class: 'heading' }, h('h2', { class: 'h2', id: 'left-title' }, 'Check these in your copy'), h('p', { class: 'muted' }, `EverySlide can’t decide these for you.${reports.length ? ' They are in your report too.' : ''}`)),
        h('ul', { class: 'card lines' }, ...left.map((entry) => h('li', { class: 'line line--check' }, icon('eye', 'warning'),
          h('p', {}, h('span', { class: 'strong' }, entry.title), entry.detail && h('span', { class: 'small muted' }, entry.detail)),
          h('span', { class: 'small muted line__where' }, entry.where))))),
      notice('check', 'Before you share the copy, look at every slide and check the file with a screen reader.', 'Pictures of text were not checked. Automatic checks can’t prove that a presentation meets WCAG.'),
      invitation() || (!onMac && h('p', { class: 'muted' }, 'EverySlide is free and open source. ', h('a', { href: GITHUB, target: '_blank', rel: 'noopener noreferrer' }, 'Follow the project on GitHub'), ' to hear about new versions.')),
    ].filter((n): n is HTMLElement => !!n),
    actions: [button('quiet', 'Change Fixes', () => go('fixes')), button('primary', 'Fix Another Presentation', () => void startAgain(app.unsaved), 'file')],
  };
}
