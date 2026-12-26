// SPDX-License-Identifier: GPL-3.0-or-later
// Presets: one choice that decides which changes are made, for Automatic in
// the Mac app and for the web version. Each is a starting point named after
// the audience it was put together for, never a claim that it suits everyone
// in that audience.
//
// A preset holds no list of its own for dyslexia, autism or ADHD: it makes
// the changes tagged "Helps: …" in catalogue.ts, so a new change joins the
// right presets when it is given its tags. Every preset makes every WCAG
// check. None changes the font, the background colour or the WCAG level
// chosen in Settings, because those are the person's own.

import { LEVELS, checksAt } from './catalogue.ts';
import type { CheckDefinition, CheckId, Helps, Level, Settings } from './catalogue.ts';

type PresetSettings = Partial<Pick<Settings, 'minimumPointSize' | 'longSentenceWords' | 'readingLimit'>>;

export interface Preset {
  id: string;
  /** Who it was put together for. Presets with the same `need` sit together in the menu. */
  need: string;
  /** Where the deck will be used, when there is a choice. */
  audience: string;
  description: string;
  /** What the audience changes. */
  note: string;
  /** Used in place of the person's settings while the preset is on. The text size is a minimum: a larger one in Settings wins. */
  settings: PresetSettings;
  /** The changes that are on, at each WCAG level. */
  on: Record<Level, CheckId[]>;
}

/** What each audience is assumed to read. Sources and reasons are in the README. */
const AUDIENCES: { id: string; audience: string; note: string; settings: PresetSettings }[] = [
  {
    id: 'school', audience: 'School',
    note: 'Lists sentences of more than 15 words, and slides that need more than 9 years of schooling to read.',
    settings: { longSentenceWords: 15, readingLimit: '9' },
  },
  {
    id: 'university', audience: 'University',
    note: 'Lists sentences of more than 25 words, and slides that need more than 13 years of schooling to read.',
    settings: { longSentenceWords: 25, readingLimit: '13' },
  },
];
/** The changes the audience's limits belong to. */
const LANGUAGE: CheckId[] = ['long-sentences', 'reading-level'];

/** Useful to anyone, or set by the person: a background colour does nothing until one is chosen. */
const ALWAYS: CheckId[] = ['leftover-text', 'background-colour'];

/** The changes that are on: every WCAG check, apart from those Automatic leaves for a person, and the ones `wanted` picks. */
const on = (wanted: (check: CheckDefinition) => boolean): Preset['on'] =>
  Object.fromEntries(LEVELS.map((level) => [level, checksAt(level).filter((c) => (c.standard === 'wcag' ? c.automatic : wanted(c))).map((c) => c.id)])) as Preset['on'];

const these = (...ids: CheckId[]) => on((c) => [...ALWAYS, ...ids].includes(c.id));

const forNeed = (id: string, need: string, helps: Helps, description: string): Preset[] =>
  AUDIENCES.map((a) => ({
    id: `${id}-${a.id}`, need, audience: a.audience, description, note: a.note, settings: a.settings,
    on: on((c) => c.helps.includes(helps) || [...ALWAYS, ...LANGUAGE].includes(c.id)),
  }));

export const PRESETS: Preset[] = [
  {
    id: 'recommended', need: 'Recommended', audience: '', note: '', settings: {},
    description: 'The changes EverySlide suggests for most presentations. Use this when you do not know your audience.',
    on: on((c) => c.automatic),
  },
  {
    id: 'accessibility', need: 'Accessibility only', audience: '', note: '', settings: {},
    description: 'Fixes accessibility problems, such as contrast and reading order. Keeps your fonts, text sizes and backgrounds.',
    on: on(() => false),
  },
  ...forNeed('dyslexia', 'Dyslexia', 'dyslexic',
    'Uses a clear font, larger text, more line spacing and an off-white background. Removes italics, underlining and capitals, and turns long paragraphs into bullet points.'),
  ...forNeed('autism', 'Autism', 'autistic',
    'Softens bright colours, makes backgrounds plain and removes animation and sound effects. Keeps your font, turns long paragraphs into bullet points and lists figures of speech. Brand colours may change.'),
  ...forNeed('adhd', 'ADHD', 'adhd',
    'Removes animation and sound effects. Adds an overview slide at the start and a number on every slide. Keeps your font, turns long paragraphs into bullet points and lists busy slides.'),
  {
    id: 'low-vision', need: 'Low vision', audience: '', note: '', settings: { minimumPointSize: 32 },
    description: 'Raises body text to at least 32 pt where it fits, in a clear font with more line spacing. Makes backgrounds plain, and removes italics, underlining and capitals.',
    on: these('dyslexia-font', 'larger-text', 'line-spacing', 'left-aligned', 'bold-emphasis', 'no-capitals', 'plain-backgrounds', 'pattern-fills'),
  },
  {
    id: 'international-students', need: 'International students', audience: '', note: '', settings: { longSentenceWords: 20, readingLimit: 'ielts-b2' },
    description: 'Lists figures of speech, sentences of more than 20 words and slides that may be hard to read at IELTS 5.5 to 6.5. Keeps your design, and turns long paragraphs into bullet points.',
    on: these('figurative-language', 'long-sentences', 'reading-level', 'paragraph-bullets'),
  },
];
