// SPDX-License-Identifier: GPL-3.0-or-later
// Presets: one choice that decides which changes are made, in both modes
// of the Mac app and in the web version. Each is a starting point named after
// the audience it was put together for, never a claim that it suits everyone
// in that audience.
//
// A preset holds no list of its own for dyslexia, autism or ADHD: it makes
// the changes tagged "Helps: …" in catalogue.ts, so a new change joins the
// right presets when it is given its tags. Every preset makes every WCAG
// check. Dyslexia, autism and ADHD bring their background colour. None changes
// the font or the WCAG level, because those are the person's own.

import { CHECKS, LEVELS, checksAt } from './catalogue.ts';
import type { BackgroundChoice, CheckDefinition, CheckId, Helps, Level, Settings } from './catalogue.ts';

type PresetSettings = Partial<Pick<Settings, 'minimumPointSize' | 'longSentenceWords' | 'readingLimit' | 'backgroundColour'>>;

export interface Preset {
  id: string;
  /** Who it was put together for: the answer to "Who is this for?". */
  need: string;
  /** The answer to "Where will they use it?", asked when a need has more than one. */
  audience: string;
  /** The one to start with when its need is chosen. */
  first: boolean;
  description: string;
  /** What the audience changes. */
  note: string;
  /** Used in place of the person's settings while the preset is on. The text size is a minimum: a larger one in Settings wins. */
  settings: PresetSettings;
  /** The changes that are on, at each WCAG level. */
  on: Record<Level, CheckId[]>;
  /** The changes that belong to the need itself. A person is asked to check only these (see RunOptions.listed). */
  lists: CheckId[];
}

/** What each audience is assumed to read: words in a sentence, and years of schooling. Sources and reasons are in the README. */
const AUDIENCES = [
  { id: 'primary', audience: 'Primary school', words: 10, years: 6 },
  { id: 'secondary', audience: 'Secondary school', words: 15, years: 9 },
  { id: 'university', audience: 'University', words: 25, years: 13 },
  { id: 'work', audience: 'Work', words: 20, years: 9 },
];
/** The audience picked first when a need is chosen. The app was first made for lectures. */
const FIRST_AUDIENCE = 'university';
/** The changes the audience's limits belong to. */
const LANGUAGE: CheckId[] = ['long-sentences', 'reading-level'];

/** Useful to anyone, or set by the person or the need: a background colour does nothing until there is one. */
const ALWAYS: CheckId[] = ['leftover-text', 'hidden-text', 'section-names', 'background-colour'];

/** The changes that are on: every WCAG check, and the ones `wanted` picks. */
const on = (wanted: (check: CheckDefinition) => boolean): Preset['on'] =>
  Object.fromEntries(LEVELS.map((level) => [level, checksAt(level).filter((c) => c.standard === 'wcag' || wanted(c)).map((c) => c.id)])) as Preset['on'];

const these = (...ids: CheckId[]) => ({ on: on((c) => [...ALWAYS, ...ids].includes(c.id)), lists: [...new Set([...ALWAYS, ...ids])] });
const everything = CHECKS.map((c) => c.id);

const forNeed = (id: Exclude<BackgroundChoice, 'default'>, need: string, helps: Helps, description: string): Preset[] =>
  AUDIENCES.map((a) => ({
    ...these(...CHECKS.filter((c) => c.helps.includes(helps)).map((c) => c.id), ...LANGUAGE),
    id: `${id}-${a.id}`, need, audience: a.audience, first: a.id === FIRST_AUDIENCE, description,
    note: `Lists sentences of more than ${a.words} words, and slides that need more than ${a.years} years of schooling to read.`,
    settings: { longSentenceWords: a.words, readingLimit: String(a.years), backgroundColour: id },
  }));

/** The preset for a need: for the same audience as now if it has one. */
export const presetFor = (need: string, audience: string): Preset => {
  const choices = PRESETS.filter((p) => p.need === need);
  return choices.find((p) => p.audience === audience) ?? choices.find((p) => p.first)!;
};

export const PRESETS: Preset[] = [
  {
    id: 'recommended', need: 'Anyone', audience: '', first: true, note: '', settings: {},
    description: 'The changes EverySlide suggests for most presentations. Use this when you do not know your audience.',
    on: on((c) => c.defaultOn), lists: everything,
  },
  ...forNeed('dyslexia', 'Dyslexia', 'dyslexic',
    'Uses a clear font, larger text, more line spacing and a yellow background. Removes italics, underlining and capitals, and turns long paragraphs into bullet points.'),
  ...forNeed('autism', 'Autism', 'autistic',
    'Softens bright colours, makes backgrounds plain and removes animation and sound effects. Keeps your font, turns long paragraphs into bullet points and lists figures of speech. Gives slides a white background. Brand colours may change.'),
  ...forNeed('adhd', 'ADHD', 'adhd',
    'Removes animation and sound effects. Adds an overview slide at the start and a number on every slide. Keeps your font, turns long paragraphs into bullet points and lists busy slides. Gives slides a blue background.'),
  {
    id: 'low-vision', need: 'Low vision', audience: '', first: true, note: '', settings: { minimumPointSize: 32 },
    description: 'Raises body text to at least 32 pt where it fits, in a clear font with more line spacing. Makes backgrounds plain, and removes italics, underlining and capitals. Adds prompts to the speaker notes to describe pictures aloud.',
    ...these('dyslexia-font', 'larger-text', 'line-spacing', 'left-aligned', 'bold-emphasis', 'no-capitals', 'plain-backgrounds', 'pattern-fills',
      'text-contrast', 'non-text-contrast', 'text-pictures', 'panel-colour', 'speaking-prompts'),
  },
  {
    // No paper gives a limit for sentences or reading level, so the person's own settings stay.
    id: 'deaf-hard-of-hearing', need: 'Deaf and hard of hearing', audience: '', first: true, note: '', settings: {},
    description: 'Removes animation and sound effects. Lists videos and sounds, so you can check their captions and transcripts. Also lists slides with no speaker notes, busy slides, long sentences and slides that may be hard to read. Keeps your font and text size.',
    ...these('reduce-motion', 'sound-effects', 'busy-slides', 'long-sentences', 'reading-level', 'speaker-notes', 'captions', 'media-alternatives'),
  },
  {
    id: 'international-students', need: 'English as a Second Language', audience: '', first: true, note: '', settings: { longSentenceWords: 20, readingLimit: 'ielts-b2' },
    description: 'Lists figures of speech, sentences of more than 20 words and slides that may be hard to read at IELTS 5.5 to 6.5. Keeps your design, and turns long paragraphs into bullet points.',
    ...these('figurative-language', 'long-sentences', 'reading-level', 'paragraph-bullets'),
  },
  {
    id: 'accessibility', need: 'Accessibility only', audience: '', first: true, note: '', settings: {},
    description: 'Fixes accessibility problems, such as contrast and reading order. Keeps your fonts, text sizes and backgrounds. Adds prompts to the speaker notes to describe pictures aloud.',
    on: on((c) => ['hidden-text', 'section-names', 'speaking-prompts'].includes(c.id)), lists: everything,
  },
];
