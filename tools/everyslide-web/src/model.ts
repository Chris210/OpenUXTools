// SPDX-License-Identifier: GPL-3.0-or-later
// What the screens show, worked out from the engine's results. Nothing here
// touches the page, so it is tested with Node (test/model.test.ts).

import { CHECKS, DEFAULT_SETTINGS, FONT_CHOICES, IELTS_LIMITS, checksAt } from '@openuxtools/accessible-slides/engine/catalogue.ts';
import type { CheckDefinition, CheckId, Level, Settings, Standard } from '@openuxtools/accessible-slides/engine/catalogue.ts';
import type { Area } from '@openuxtools/accessible-slides/engine/areas.ts';
import { PRESETS, presetFor } from '@openuxtools/accessible-slides/engine/presets.ts';
import type { Preset } from '@openuxtools/accessible-slides/engine/presets.ts';
import type { AltTextDecision, CaptionDecision, Item, Offer, RunOptions, TitleDecision } from '@openuxtools/accessible-slides/engine/context.ts';
import type { AnalysisResult } from '@openuxtools/accessible-slides/engine/index.ts';

/**
 * What the page does with each thing the engine can be told. It lists every
 * one, so when the engine gains an option the type check fails here until
 * someone decides what the web version should do with it.
 */
export const OPTION_USE: Record<keyof RunOptions, 'used' | 'needs the Mac' | 'not offered'> = {
  enabled: 'used',
  altText: 'used',
  titles: 'used',
  readingOrder: 'used',
  readingSkipped: 'not offered', // the web version has no reading order list
  commentDate: 'used',
  pictureText: 'needs the Mac', // Apple's Vision reads the words
  languageHints: 'needs the Mac', // Apple's Natural Language guesses the language
  settings: 'used', // the limits and background colour that come with a preset, and the ones chosen beside a fix
  excluded: 'used',
  reviewed: 'used',
  captions: 'used',
  suggestAsComments: 'not offered',
  listed: 'not offered', // the person picks each fix here, so everything found is listed
  newWording: 'needs the Mac', // Apple Intelligence writes it
  pictureColours: 'used',
  offers: 'used',
  headings: 'used', // Apple Intelligence drafts them on the Mac; here the person writes them
  speakingPrompts: 'used',
};

/** Checks that need the Mac. They are reported as not made. */
const NEEDS_MAC: CheckId[] = ['text-pictures'];

type On = Pick<Deck, 'preset' | 'settings'>;
/** The level to check against. AA, as the Mac app starts with, until another is chosen. */
export const levelOf = ({ settings }: Pick<Deck, 'settings'>): Level => settings.wcagLevel ?? DEFAULT_SETTINGS.wcagLevel;
export const checksOf = (deck: Pick<Deck, 'settings'>): CheckDefinition[] => checksAt(levelOf(deck)).filter((c) => !NEEDS_MAC.includes(c.id));
export const checksIn = (deck: Pick<Deck, 'settings'>, standard: Standard) => checksOf(deck).filter((c) => c.standard === standard);
export const checkTitle = (id: CheckId) => CHECKS.find((c) => c.id === id)?.title ?? id;

export interface Deck {
  id: number;
  name: string;
  size: number;
  file: Blob;
  result: AnalysisResult;
  preset: Preset;
  /** The preset's limits, and what the person chose instead. */
  settings: Partial<Settings>;
  enabled: Partial<Record<CheckId, boolean>>;
  altText: Record<string, AltTextDecision>;
  titles: Record<string, TitleDecision>;
  readingOrder: Record<string, string[]>;
  captions: Record<string, CaptionDecision>;
  /** Bigger changes the person chose, by item id. */
  offers: string[];
  /** Headings the person wrote for gaps in the first rows of tables. */
  headings: Record<string, string>;
  /** The colours of the pictures behind text. */
  colours: NonNullable<RunOptions['pictureColours']>;
  /** Speaking prompts the person rewrote, by slide number, one on each line. */
  speakingPrompts: Record<string, string>;
  /** Changes the person took back, by item id. */
  excluded: string[];
  /** What the person has checked, as `tickOf` names it. */
  reviewed: string[];
}

const isOn = (on: On, check: CheckDefinition) => on.preset.on[levelOf(on)].includes(check.id);
const switches = (on: On): Deck['enabled'] => Object.fromEntries(checksOf(on).map((c) => [c.id, isOn(on, c)]));
/** Descriptions of charts and equations that the engine worked out, for a person to check. */
const drafts = ({ images = [] }: AnalysisResult): Deck['altText'] =>
  Object.fromEntries(images.filter((i) => i.needsAltText && i.suggestion).map((i) => [i.key, { text: i.suggestion!, decorative: false, reviewed: false }]));

export function newDeck(id: number, name: string, file: Blob, result: AnalysisResult, preset = PRESETS[0]!, colours: Deck['colours'] = {}): Deck {
  const { settings } = preset;
  return {
    id, name, file, result, preset, settings, size: file.size,
    enabled: switches({ preset, settings }),
    altText: drafts(result), titles: {}, readingOrder: {}, captions: {}, speakingPrompts: {}, offers: [], headings: {}, colours, excluded: [], reviewed: [],
  };
}

/** Sets every switch to the preset's, including any the person changed. A new answer keeps their font and WCAG level, which no preset sets. */
export function choosePreset(deck: Deck, preset: Preset): void {
  const { font, wcagLevel } = deck.preset === preset ? {} as Partial<Settings> : deck.settings;
  deck.preset = preset;
  deck.settings = { ...preset.settings, ...(font && { font }), ...(wcagLevel && { wcagLevel }) };
  deck.enabled = switches(deck);
}

/** Every need but the chosen one, for the same place of use where a need has one. */
export const otherPresets = ({ preset }: Pick<Deck, 'preset'>): Preset[] =>
  [...new Set(PRESETS.map((p) => p.need))].filter((need) => need !== preset.need).map((need) => presetFor(need, preset.audience));

/** The deck as another profile's copy needs it: with everything the person wrote, but that profile's switches, and nothing ticked as checked, as the copy looks different. */
export function deckFor(deck: Deck, preset: Preset): Deck {
  const other = { ...deck, reviewed: [] };
  choosePreset(other, preset);
  return other;
}

const editedSwitches = (deck: Deck) => checksOf(deck).filter((c) => deck.enabled[c.id] !== isOn(deck, c));

/** Changes one setting. Another WCAG level has other checks, and keeps the switches the person changed. */
export function set<K extends keyof Settings>(deck: Deck, name: K, value: Settings[K]): void {
  const edits = editedSwitches(deck).map(({ id }) => [id, deck.enabled[id]]);
  deck.settings = { ...deck.settings, [name]: value };
  if (name === 'wcagLevel') deck.enabled = { ...switches(deck), ...Object.fromEntries(edits) };
}
export const setting = <K extends keyof Settings>(deck: Deck, name: K): Settings[K] => deck.settings[name] ?? DEFAULT_SETTINGS[name];

/** How many switches and settings the person changed after choosing the preset. */
export const editCount = (deck: Deck) =>
  editedSwitches(deck).length + (Object.keys(deck.settings) as (keyof Settings)[]).filter((name) => deck.settings[name] !== (deck.preset.settings[name as keyof Preset['settings']] ?? DEFAULT_SETTINGS[name])).length;

export interface Choice {
  setting: keyof Settings;
  label: string;
  options: { value: string | number; label: string }[];
}
const numbers = (setting: keyof Settings, label: string, unit: string, from: number, to: number, by = 1): Choice =>
  ({ setting, label, options: Array.from({ length: (to - from) / by + 1 }, (_, i) => ({ value: from + i * by, label: `${from + i * by} ${unit}` })) });

/** The choices beside a fix. The same ones, with the same limits, as in the Mac app (ChooseFixesView.swift). */
const CHOICES: Partial<Record<CheckId, Choice[]>> = {
  'dyslexia-font': [{ setting: 'font', label: 'Font', options: FONT_CHOICES.map((value) => ({ value, label: value })) }],
  'larger-text': [numbers('minimumPointSize', 'Smallest size', 'pt', 18, 40, 2)],
  'busy-slides': [numbers('busySlideWords', 'List slides over', 'words', 20, 150, 5), numbers('busySlideObjects', 'Or over', 'objects', 3, 20)],
  'long-sentences': [numbers('longSentenceWords', 'List sentences over', 'words', 10, 40)],
  'reading-level': [{
    setting: 'readingLimit', label: 'Reading level limit',
    options: [
      ...Array.from({ length: 13 }, (_, i) => ({ value: String(i + 6), label: `${i + 6} years of schooling` })),
      ...IELTS_LIMITS.map(({ id, bands, cefr, years }) => ({ value: id, label: `IELTS ${bands} (CEFR ${cefr}), about ${years} years` })),
    ],
  }],
  'background-colour': [{
    setting: 'backgroundColour', label: 'Colour',
    options: [{ value: 'default', label: 'Keep each slide’s background' }, { value: 'dyslexia', label: 'Dyslexia (yellow)' }, { value: 'adhd', label: 'ADHD (blue)' }, { value: 'autism', label: 'Autism (white)' }],
  }],
};
/** At AAA the reading level is WCAG's own, so there is nothing to choose. */
export const choicesFor = (check: CheckDefinition): Choice[] => (check.id === 'reading-level' && check.standard === 'wcag' ? [] : CHOICES[check.id] ?? []);

const two = (n: number) => String(n).padStart(2, '0');

export function runOptions(deck: Deck, now = new Date()): RunOptions {
  return {
    // Off, not left out, so the report lists these checks as not made.
    enabled: { ...deck.enabled, ...Object.fromEntries(NEEDS_MAC.map((id) => [id, false])) },
    settings: deck.settings,
    altText: deck.altText,
    titles: deck.titles,
    readingOrder: deck.readingOrder,
    captions: deck.captions,
    offers: deck.offers,
    headings: deck.headings,
    pictureColours: deck.colours,
    speakingPrompts: deck.speakingPrompts,
    excluded: deck.excluded,
    reviewed: deck.reviewed,
    commentDate: `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}T${two(now.getHours())}:${two(now.getMinutes())}:${two(now.getSeconds())}.000`,
  };
}

// --- Choose fixes ---------------------------------------------------------------

export interface Row {
  check: CheckDefinition;
  /** Where the change is made, in words. */
  where: string;
}

/** The checks that found something, failures first, with where they found it. */
export function rows(deck: Deck, standard: Standard): Row[] {
  const { items, slideCount } = deck.result;
  const failed = (check: CheckDefinition) => items.some((i) => i.checkId === check.id && i.severity === 'fail');
  return checksIn(deck, standard)
    .filter((check) => items.some((i) => i.checkId === check.id))
    .sort((a, b) => Number(failed(b)) - Number(failed(a)))
    .map((check) => {
      const found = items.filter((i) => i.checkId === check.id);
      const onSlides = found.filter((i) => i.slide > 0);
      if (!onSlides.length) return { check, where: found.map((i) => i.detail).join(' ') };
      const slides = (list: Item[]) => list.map((i) => i.slide);
      if (check.behaviour !== 'auto') return { check, where: `${slideWords(slides(onSlides), slideCount)}.` };
      const looks = slides(onSlides.filter((i) => i.severity === 'review'));
      const fixes = slides(onSlides.filter((i) => i.severity !== 'review'));
      return {
        check,
        where: [
          fixes.length ? `${slideWords(fixes, slideCount)}.` : '',
          looks.length ? `Look at ${lowerFirst(slideWords(looks, slideCount))} yourself.` : '',
        ].filter(Boolean).join(' '),
      };
    });
}

/** The checks that found nothing. Their switches still work, as a later answer can change what they find. */
export const clear = (deck: Deck, standard: Standard) => checksIn(deck, standard).filter((check) => !deck.result.items.some((i) => i.checkId === check.id));

const HELPS = { autistic: 'autistic', dyslexic: 'dyslexic', adhd: 'ADHD' };
export const helpsWords = (check: CheckDefinition) => (check.helps.length ? `Helps: ${check.helps.map((h) => HELPS[h]).join(', ')}` : '');

export function changeCounts(deck: Deck): { found: number; on: number } {
  const found = [...rows(deck, 'wcag'), ...rows(deck, 'neurodivergent')];
  return { found: found.length, on: found.filter((r) => deck.enabled[r.check.id]).length };
}

// --- Your checks ----------------------------------------------------------------

/** Images to describe. None when the check is off, as nothing written would be used. */
export const imagesToDescribe = (deck: Deck) => (deck.enabled['alt-text'] ? deck.result.images.filter((i) => i.needsAltText) : []);
export const titlesToCheck = (deck: Deck) => (deck.enabled['slide-titles'] ? deck.result.titles : []);

/** Videos in the file with no captions yet. Linked and online videos can't be given any. */
export const videosToCaption = (deck: Deck) => (deck.enabled.captions ? deck.result.images.filter((i) => i.videoPath) : []);

/** The mark that a person has checked this. A change taken back has another mark, so it asks to be looked at (`sawFlag` in the engine). */
export const tickOf = ({ id, status }: Pick<Item, 'id' | 'status'>) => (status === 'flag' ? `${id}:flag` : id);

/** How many images the copy will have with no alt text. All of them when the check is off, as nothing written is used then. */
export const withoutAltText = (deck: Deck) => deck.result.images.filter(({ needsAltText, key }) => {
  const answer = deck.enabled['alt-text'] ? deck.altText[key] : undefined;
  return needsAltText && !answer?.decorative && !answer?.text.trim();
}).length;

/** Why a slide needs a title, from the engine's own words. */
export function titleReason(deck: Deck, slide: number): string {
  const detail = deck.result.items.find((i) => i.id === `slide-titles:${slide}`)?.detail ?? '';
  return detail.split(' Suggested title:')[0]!;
}

// --- After the copy is made -------------------------------------------------------

export interface LeftToCheck {
  title: string;
  where: string;
  /** The engine's explanation, when there is only one place to look. */
  detail: string;
}

/**
 * True while an image has no alt text, or alt text or a title is unchecked.
 * The page never says the copy is ready then, even with the check turned off.
 */
export const needsChecking = (items: Item[]) =>
  items.some((i) => (i.checkId === 'alt-text' || i.checkId === 'slide-titles') && (i.left > 0 || (i.checkId === 'alt-text' && i.status === 'off')));

/** One entry for each check with something left, with the slide numbers of the copy. */
export function leftToCheck(items: Item[], slideMap: number[]): LeftToCheck[] {
  const left = items.filter((i) => i.left > 0);
  return [...new Set(left.map((i) => i.checkId))].map((id) => {
    const group = left.filter((i) => i.checkId === id);
    const slides = group.filter((i) => i.slide > 0).map((i) => slideMap[i.slide - 1] ?? i.slide);
    return {
      title: checkTitle(id),
      where: slides.length ? slideWords(slides) : 'Whole presentation',
      detail: group.length === 1 ? group[0]!.detail : '',
    };
  });
}

/** The areas to outline on one slide. Those whose outlines would overlap at phone size become one around both. */
export function joined(areas: Area[]): Area[] {
  const out: Area[] = [];
  for (let area of areas) {
    const meets = (o: Area) => o.x < area.x + area.w + 0.04 && area.x < o.x + o.w + 0.04 && o.y < area.y + area.h + 0.07 && area.y < o.y + o.h + 0.07;
    // A joined area may now meet another one.
    for (let i = out.findIndex(meets); i >= 0; i = out.findIndex(meets)) {
      const [o] = out.splice(i, 1) as [Area];
      const x = Math.min(o.x, area.x), y = Math.min(o.y, area.y);
      area = { part: area.part, x, y, w: Math.max(o.x + o.w, area.x + area.w) - x, h: Math.max(o.y + o.h, area.y + area.h) - y };
    }
    out.push(area);
  }
  return out;
}

/** The bigger change offered with an item, and how to take it back. */
export const OFFERS: Record<Offer, { take: string; undo: string }> = {
  panel: { take: 'Put a Panel Behind the Words', undo: 'Remove the Panel' },
  repeat: { take: 'Repeat in Each Row', undo: 'Merge the Cells Again' },
};

// --- Words ----------------------------------------------------------------------

export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const numberWord = (n: number) => NUMBERS[n] ?? String(n);

const PLACES = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
/** "read second", or "read in place 12". */
export const placeWord = (index: number) => PLACES[index] ?? `in place ${index + 1}`;

/** "Slide 3", "Slides 2 to 13", "Slides 1, 4 and 6", or "All 13 slides" when `total` is given. */
export function slideWords(numbers: number[], total?: number): string {
  const slides = [...new Set(numbers)].sort((a, b) => a - b);
  if (slides.length === 1) return `Slide ${slides[0]}`;
  if (total && slides.length === total) return `All ${total} slides`;
  const runs: number[][] = [];
  for (const n of slides) {
    const run = runs.at(-1);
    if (run && run.at(-1) === n - 1) run.push(n);
    else runs.push([n]);
  }
  const parts = runs.flatMap((run) => (run.length > 2 ? [`${run[0]} to ${run.at(-1)}`] : run.map(String)));
  return `Slides ${parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0]}`;
}

export function sizeWords(bytes: number): string {
  if (bytes < 1e6) return `${Math.max(1, Math.round(bytes / 1000))} KB`;
  return `${(bytes / 1e6).toFixed(bytes < 1e7 ? 1 : 0)} MB`;
}

const stem = (name: string) => name.replace(/\.[^.]+$/, '');
/** `need` names the profile when several copies are made together. */
export const outputName = (name: string, need = '') => `${stem(name)} (accessible${need && `, ${need}`}).pptx`;
export const reportName = (name: string, type: 'html' | 'csv', need = '') => `${stem(name)} (accessibility report${need && `, ${need}`}).${type}`;
export const zipName = (name: string) => `${stem(name)} (accessible copies).zip`;

// --- Files the page cannot open -----------------------------------------------------

export interface FileHelp {
  title: string;
  why: string;
  stepsTitle: string;
  steps: string[];
  keynote?: boolean;
  /** True when the page must be loaded again before anything else works. */
  reload?: boolean;
}

const saveAs = (why: string, title: string, name: string): FileHelp => ({
  title,
  why,
  stepsTitle: 'Save it as PowerPoint first',
  steps: [`Open “${name}” in the app you made it with.`, 'Save or export a copy as PowerPoint Presentation (.pptx).', 'Add the new .pptx file here.'],
});

/** Says what to do about a file from its name, or null when it can be tried. */
export function helpForName(name: string): FileHelp | null {
  switch (name.toLowerCase().split('.').pop()) {
    case 'pptx': case 'ppsx': case 'potx':
      return null;
    case 'key':
      return {
        title: 'This page can’t open Keynote files',
        why: '',
        stepsTitle: 'Save it as PowerPoint first',
        steps: [`Open “${name}” in Keynote.`, 'Choose File › Export To › PowerPoint.', 'Add the new .pptx file here.'],
        keynote: true,
      };
    case 'pptm': case 'ppsm': case 'potm':
      return saveAs('It contains macros, which EverySlide does not change or keep.', 'This page can’t open files with macros', name);
    case 'ppt': case 'pps': case 'pot':
      return saveAs('It is in the format PowerPoint used before 2007.', 'This page can’t open older PowerPoint files', name);
    case 'odp':
      return saveAs('', 'This page can’t open OpenDocument files', name);
    case 'pdf':
      return {
        title: 'This page can’t open PDF files',
        why: 'A PDF has lost the slide titles and reading order that EverySlide fixes.',
        stepsTitle: 'Use the original presentation',
        steps: ['Find the presentation the PDF was made from.', 'If it is not a .pptx, .ppsx or .potx file, save or export a copy as PowerPoint (.pptx).', 'Add that file here.'],
      };
    default:
      return {
        title: 'This page can’t open this type of file',
        why: `“${name}” does not end in .pptx, .ppsx or .potx.`,
        stepsTitle: 'Choose a presentation',
        steps: ['Find your presentation. Its name ends in .pptx, .ppsx or .potx.', 'If it was made in another app, export a copy as PowerPoint (.pptx).', 'Add that file here.'],
      };
  }
}

/** Says what to do when the engine could not read the file. */
export function helpForError(code: string, message: string, name: string): FileHelp {
  switch (code) {
    case 'encrypted':
      return {
        title: 'This file is locked or in an old format',
        why: 'It has a password, or it was saved in the format PowerPoint used before 2007.',
        stepsTitle: 'Save an unlocked copy first',
        steps: [`Open “${name}” in PowerPoint.`, 'Remove the password if it has one, then save a copy as PowerPoint Presentation (.pptx).', 'Add the new copy here.'],
      };
    case 'not-zip': case 'not-pptx': case 'damaged':
      return {
        title: 'This file could not be read',
        why: message.includes('Strict Open XML')
          ? 'It is saved as Strict Open XML, which EverySlide cannot read.'
          : 'It may be damaged, not fully downloaded, or a different kind of file that was renamed.',
        stepsTitle: 'Save a new copy first',
        steps: [`Open “${name}” in PowerPoint. If it does not open there, find another copy.`, 'Choose File › Save As and pick PowerPoint Presentation (.pptx).', 'Add the new copy here.'],
      };
    case 'not-loaded':
      return {
        title: 'This page needs to be reloaded',
        why: 'EverySlide was updated while this page was open, or your connection dropped. Nothing is wrong with your presentation.',
        stepsTitle: 'Reload, then add your presentation again',
        steps: ['Choose Reload This Page.', `Add “${name}” again.`, 'If this message comes back, check your internet connection.'],
        reload: true,
      };
    case 'moved':
      return {
        title: 'This page can no longer read your file',
        why: `“${name}” was moved, renamed or saved again after you added it.`,
        stepsTitle: 'Add it again',
        steps: ['Close the presentation in PowerPoint if it is open there.', 'If it is in OneDrive, iCloud or another cloud folder, wait until it has downloaded.', 'Add the file here again.'],
      };
    case 'crashed':
      return {
        title: 'This presentation is too large for this browser',
        why: 'It is over 4 GB, or the browser ran out of memory while working on it. Your file has not changed.',
        stepsTitle: 'Make it smaller, or use a computer',
        steps: ['Close other tabs, then try again. On a phone or tablet, try a computer.', 'If that does not work, use Compress Pictures in PowerPoint and save a copy.', 'Add the new copy here.'],
      };
    default:
      return {
        title: 'Something went wrong with this presentation',
        why: `Your file has not changed. The problem was: ${message}`,
        stepsTitle: 'What to try next',
        steps: [`Open “${name}” in PowerPoint and save a new copy.`, 'Add the new copy here.', 'If it happens again, tell us with the Report a Problem link. Do not attach private slides.'],
      };
  }
}

/** A Mac, not an iPad, which also says it is a Mac but has a touch screen. */
export const isMac = (nav: Pick<Navigator, 'platform' | 'maxTouchPoints'>) => /^Mac/.test(nav.platform) && nav.maxTouchPoints < 2;
