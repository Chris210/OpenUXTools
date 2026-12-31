// SPDX-License-Identifier: GPL-3.0-or-later
// The checks and changes the app offers. The Mac app and the future Tauri
// app both read this list, so wording lives in one place.
//
// Sources (see the README for full references):
//   W3C (2023) Web Content Accessibility Guidelines (WCAG) 2.2.
//   W3C, Guidance on Applying WCAG 2 to Non-Web ICT (WCAG2ICT).
//   British Dyslexia Association (2023) Dyslexia Style Guide.
//   W3C (2021) Making Content Usable for People with Cognitive and Learning
//   Disabilities (Working Group Note).
//   Pun, K. (2016) Dos and don'ts on designing for accessibility (Home Office
//   posters for autistic and dyslexic users).
//   American Psychiatric Association (2013) DSM-5 (sensory reactivity, autism).
//
// The 24 pt minimum, the 40-word and 6-object busy-slide thresholds and the
// 20-word long-sentence threshold are adjustable defaults chosen for this
// tool. They are not taken from a published source.

export type CheckId =
  | 'text-contrast'
  | 'non-text-contrast'
  | 'colour-only'
  | 'alt-text'
  | 'reading-order'
  | 'headings-lists'
  | 'table-headers'
  | 'captions'
  | 'slide-titles'
  | 'link-text'
  | 'timing'
  | 'flashing'
  | 'language'
  | 'dyslexia-font'
  | 'larger-text'
  | 'line-spacing'
  | 'left-aligned'
  | 'bold-emphasis'
  | 'no-capitals'
  | 'soft-background'
  | 'plain-backgrounds'
  | 'reduce-motion'
  | 'busy-slides'
  | 'slide-numbers'
  | 'pattern-fills'
  | 'calm-colours'
  | 'sound-effects'
  | 'long-sentences'
  | 'figurative-language'
  | 'consistent-layout'
  | 'overview-slide'
  | 'paragraph-bullets'
  | 'background-colour'
  | 'reward-symbols'
  | 'leftover-text'
  | 'hidden-text'
  | 'speaker-notes'
  | 'speaking-prompts'
  | 'media-alternatives'
  | 'text-pictures'
  | 'target-size'
  | 'panel-colour'
  | 'line-length'
  | 'abbreviations'
  | 'reading-level'
  | 'merged-cells'
  | 'section-names';

export type Behaviour = 'auto' | 'review' | 'flag';
export type Standard = 'wcag' | 'neurodivergent';
/** The WCAG 2.2 conformance level chosen in Settings. Each includes the ones before it. */
export const LEVELS = ['A', 'AA', 'AAA'] as const;
export type Level = (typeof LEVELS)[number];
/**
 * Who a change mainly helps, shown in the app as "Helps: …". Each tag rests
 * on a published source (see the README); a change gets no tag without one.
 */
export type Helps = 'autistic' | 'dyslexic' | 'adhd';

export interface CheckDefinition {
  id: CheckId;
  standard: Standard;
  /** The lowest WCAG level that asks for the check. Not set for changes that go beyond WCAG. */
  level?: Level;
  group: string;
  groupNote?: string;
  title: string;
  description: string;
  reference: string;
  behaviour: Behaviour;
  defaultOn: boolean;
  /** Who the change mainly helps. Empty for WCAG checks, which help everyone. */
  helps: Helps[];
}

export const GROUPS: { standard: Standard; name: string; note: string }[] = [
  { standard: 'wcag', name: 'Perceivable', note: 'WCAG 2.2 principle 1' },
  { standard: 'wcag', name: 'Operable', note: 'WCAG 2.2 principle 2' },
  { standard: 'wcag', name: 'Understandable', note: 'WCAG 2.2 principle 3' },
  { standard: 'neurodivergent', name: 'Text and type', note: '' },
  { standard: 'neurodivergent', name: 'Language', note: 'Plain, literal wording' },
  { standard: 'neurodivergent', name: 'Colour and backgrounds', note: '' },
  { standard: 'neurodivergent', name: 'Motion and sound', note: '' },
  { standard: 'neurodivergent', name: 'Focus and orientation', note: 'Supports attention and memory' },
];

/**
 * The fonts offered in Settings and on Choose fixes. This is the only list:
 * the app reads it from the catalogue to fill its font menus, and the
 * dyslexia-friendly font check leaves text alone when it already uses any of
 * them (Chris, 16 December 2026). Add a font here and both follow.
 */
export const FONT_CHOICES = ['Atkinson Hyperlegible Next', 'Arial', 'Verdana', 'OpenDyslexic'] as const;
export type FontChoice = (typeof FONT_CHOICES)[number];

/** True when `face` is one of FONT_CHOICES, ignoring case and spaces at the ends. */
export const isFontChoice = (face: string) => FONT_CHOICES.some((f) => f.toLowerCase() === face.trim().toLowerCase());

const listed = (names: readonly string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}` : names[0]);

const BDA = 'BDA Dyslexia Style Guide (2023)';
const COGA = 'W3C Making Content Usable (2021)';
const HOME_OFFICE = 'Home Office accessibility posters (2016)';
const OTERMANS = 'Otermans et al. (2026)';
const WAI_EVENTS = 'W3C Making Events Accessible (2022)';
const WCAG_HIDDEN = 'SC 1.4.3 exempts text not visible to anyone';
const RELLO = 'Rello and Bigham (2017)';
const MICROSOFT = 'Microsoft Accessibility Checker rules (2026)';

const DEFINITIONS: Omit<CheckDefinition, 'helps'>[] = [
  {
    id: 'text-contrast', standard: 'wcag', level: 'AA', group: 'Perceivable', title: 'Text contrast',
    description: 'Changes text colour so text reaches at least 4.5:1, or 3:1 for large text, against what is really behind it, including gradients, patterns and pictures. Text that no colour makes easy to read is listed for you to check.',
    reference: 'SC 1.4.3 Contrast (Minimum) · AA', behaviour: 'auto', defaultOn: true,
  },
  {
    id: 'non-text-contrast', standard: 'wcag', level: 'AA', group: 'Perceivable', title: 'Non-text contrast',
    description: 'Strengthens lines and shape borders to at least 3:1 against the background.',
    reference: 'SC 1.4.11 Non-text Contrast · AA', behaviour: 'auto', defaultOn: true,
  },
  {
    id: 'colour-only', standard: 'wcag', level: 'A', group: 'Perceivable', title: 'Colour is not the only cue',
    description: 'Finds charts without data labels, where colour alone may carry meaning, so you can add labels or patterns.',
    reference: 'SC 1.4.1 Use of Color · A', behaviour: 'review', defaultOn: true,
  },
  {
    id: 'alt-text', standard: 'wcag', level: 'A', group: 'Perceivable', title: 'Alternative text',
    description: 'Suggests alt text for each image for you to check, and marks decorative images so screen readers skip them.',
    reference: 'SC 1.1.1 Non-text Content · A', behaviour: 'review', defaultOn: true,
  },
  {
    id: 'reading-order', standard: 'wcag', level: 'A', group: 'Perceivable', title: 'Reading order',
    description: 'Sets the screen-reader order: the slide title first, then the content from top to bottom, then date, footer and slide number last. Shapes that overlap keep their order, so nothing is hidden.',
    reference: 'SC 1.3.2 Meaningful Sequence · A', behaviour: 'auto', defaultOn: true,
  },
  {
    id: 'headings-lists', standard: 'wcag', level: 'A', group: 'Perceivable', title: 'Headings and lists',
    description: 'Turns bullets typed as characters (•, - or *) into real list formatting.',
    reference: 'SC 1.3.1 Info and Relationships · A', behaviour: 'auto', defaultOn: true,
  },
  {
    id: 'table-headers', standard: 'wcag', level: 'A', group: 'Perceivable', title: 'Table header rows',
    description: 'Turns on the header row for tables whose first row has text in every cell, so screen readers announce the column headings. Tables with a gap in the first row are flagged for you to check.',
    reference: 'SC 1.3.1 Info and Relationships · A', behaviour: 'auto', defaultOn: true,
  },
  {
    id: 'merged-cells', standard: 'wcag', level: 'A', group: 'Perceivable', title: 'Merged table cells',
    description: 'Lists tables with merged cells, because some screen readers lose their place in them. A label that covers several rows can be repeated in each row, if you choose.',
    reference: 'SC 1.3.1 Info and Relationships · A', behaviour: 'flag', defaultOn: true,
  },
  {
    id: 'captions', standard: 'wcag', level: 'A', group: 'Perceivable', title: 'Captions for video',
    description: 'Lists videos with no caption track, and adds the captions you write or check. They are saved with the video, so people can switch them on.',
    reference: 'SC 1.2.2 Captions (Prerecorded) · A', behaviour: 'review', defaultOn: true,
  },
  {
    id: 'slide-titles', standard: 'wcag', level: 'A', group: 'Operable', title: 'Slide titles',
    description: 'Gives every slide a unique title. Added titles sit just above the slide, so screen readers find them but the layout does not change.',
    reference: 'SC 2.4.2 Page Titled · A', behaviour: 'review', defaultOn: true,
  },
  {
    id: 'link-text', standard: 'wcag', level: 'A', group: 'Operable', title: 'Link text',
    description: 'Flags links such as “click here” or bare web addresses, so you can say where the link goes.',
    reference: 'SC 2.4.4 Link Purpose (In Context) · A', behaviour: 'review', defaultOn: true,
  },
  {
    id: 'timing', standard: 'wcag', level: 'A', group: 'Operable', title: 'Timing',
    description: 'Removes automatic slide advance, looping slide shows and endlessly repeating animation.',
    reference: 'SC 2.2.2 Pause, Stop, Hide · A', behaviour: 'auto', defaultOn: true,
  },
  {
    id: 'flashing', standard: 'wcag', level: 'A', group: 'Operable', title: 'Flashing content',
    description: 'Flags animated GIFs and video, which may flash more than three times a second.',
    reference: 'SC 2.3.1 Three Flashes or Below Threshold · A', behaviour: 'flag', defaultOn: true,
  },
  {
    id: 'language', standard: 'wcag', level: 'A', group: 'Understandable', title: 'Language',
    description: 'Keeps the languages the presentation already uses. Text with no language takes the language of the text around it, so screen readers pronounce it correctly. Where that is unclear, it is listed for you to check.',
    reference: 'SC 3.1.1 and 3.1.2 Language · A, AA', behaviour: 'auto', defaultOn: true,
  },
  {
    id: 'media-alternatives', standard: 'wcag', level: 'A', group: 'Perceivable', title: 'Video and audio alternatives',
    description: 'Lists each video and sound, so you can check it has a transcript or an audio description.',
    reference: 'SC 1.2.1, 1.2.3 and 1.2.5 Media Alternatives · A, AA', behaviour: 'flag', defaultOn: true,
  },
  {
    id: 'text-pictures', standard: 'wcag', level: 'AA', group: 'Perceivable', title: 'Pictures of text',
    description: 'Lists pictures that hold several words, so you can use real text instead. Logos are exempt.',
    reference: 'SC 1.4.5 Images of Text · AA', behaviour: 'flag', defaultOn: true,
  },
  {
    id: 'target-size', standard: 'wcag', level: 'AA', group: 'Operable', title: 'Size of buttons and links',
    description: 'Enlarges buttons and linked shapes smaller than 24 pixels where there is room, and lists the rest.',
    reference: 'SC 2.5.8 Target Size (Minimum) · AA', behaviour: 'auto', defaultOn: true,
  },
  {
    id: 'panel-colour', standard: 'wcag', level: 'AAA', group: 'Perceivable', title: 'Panels behind text',
    description: 'Lightens or darkens panels where no text colour can reach the contrast needed. This may change brand colours.',
    reference: 'SC 1.4.6 Contrast (Enhanced) · AAA', behaviour: 'review', defaultOn: true,
  },
  {
    id: 'line-length', standard: 'wcag', level: 'AAA', group: 'Perceivable', title: 'Line length and paragraph gaps',
    description: 'Lists lines of more than 80 characters, and paragraphs that sit too close together.',
    reference: 'SC 1.4.8 Visual Presentation · AAA', behaviour: 'flag', defaultOn: true,
  },
  {
    id: 'abbreviations', standard: 'wcag', level: 'AAA', group: 'Understandable', title: 'Abbreviations',
    description: 'Lists abbreviations that are not explained, so you can give the full form the first time.',
    reference: 'SC 3.1.4 Abbreviations · AAA', behaviour: 'flag', defaultOn: true,
  },
  {
    id: 'dyslexia-font', standard: 'neurodivergent', group: 'Text and type', title: 'Dyslexia-friendly font',
    description: `Replaces other fonts with the clear sans-serif you choose (default: ${FONT_CHOICES[0]}). Text already in ${listed(FONT_CHOICES)} is left as it is.`,
    reference: BDA, behaviour: 'auto', defaultOn: true,
  },
  {
    id: 'larger-text', standard: 'neurodivergent', group: 'Text and type', title: 'Larger text',
    description: 'Raises body text to at least 24 pt. You can change the size. Text that would no longer fit keeps its size and gets a comment on the slide.',
    reference: 'Adjustable · default 24 pt', behaviour: 'auto', defaultOn: true,
  },
  {
    id: 'line-spacing', standard: 'neurodivergent', group: 'Text and type', title: 'Line spacing 1.5',
    description: 'Sets line spacing to 1.5 for body text.',
    reference: BDA, behaviour: 'auto', defaultOn: true,
  },
  {
    id: 'left-aligned', standard: 'neurodivergent', group: 'Text and type', title: 'Left-aligned text',
    description: 'Removes justified alignment so word spacing stays even.',
    reference: BDA, behaviour: 'auto', defaultOn: true,
  },
  {
    id: 'bold-emphasis', standard: 'neurodivergent', group: 'Text and type', title: 'Bold for emphasis',
    description: 'Replaces italics and underlining with bold. Links keep their underline.',
    reference: BDA, behaviour: 'auto', defaultOn: true,
  },
  {
    id: 'no-capitals', standard: 'neurodivergent', group: 'Text and type', title: 'No continuous capitals',
    description: 'Converts text set in capitals to sentence case.',
    reference: BDA, behaviour: 'auto', defaultOn: true,
  },
  {
    id: 'soft-background', standard: 'neurodivergent', group: 'Colour and backgrounds', title: 'Soft background',
    description: 'Replaces pure white slide backgrounds with off-white. Text contrast stays at 4.5:1 or more.',
    reference: BDA, behaviour: 'auto', defaultOn: true,
  },
  {
    id: 'plain-backgrounds', standard: 'neurodivergent', group: 'Colour and backgrounds', title: 'Plain backgrounds behind text',
    description: 'Replaces picture, pattern and gradient slide backgrounds with a plain colour.',
    reference: BDA, behaviour: 'review', defaultOn: true,
  },
  {
    id: 'reduce-motion', standard: 'neurodivergent', group: 'Motion and sound', title: 'Reduce motion',
    description: 'Removes slide transitions and animation.',
    reference: COGA, behaviour: 'auto', defaultOn: true,
  },
  {
    id: 'busy-slides', standard: 'neurodivergent', group: 'Focus and orientation', title: 'Busy slides',
    description: 'Flags slides with more than 40 words or more than 6 objects (text boxes, pictures, charts, tables) so you can decide where to split them.',
    reference: `${COGA} · threshold adjustable`, behaviour: 'flag', defaultOn: false,
  },
  {
    id: 'slide-numbers', standard: 'neurodivergent', group: 'Focus and orientation', title: 'Slide numbers',
    description: 'Adds “Slide 3 of 24” to every slide to help people keep their place.',
    reference: COGA, behaviour: 'auto', defaultOn: false,
  },
  {
    id: 'pattern-fills', standard: 'neurodivergent', group: 'Colour and backgrounds', title: 'Plain fills instead of patterns',
    description: 'Replaces patterned fills in shapes and table cells (stripes, dots, checks) with a plain colour that looks like the pattern from a distance.',
    reference: HOME_OFFICE, behaviour: 'auto', defaultOn: true,
  },
  {
    id: 'calm-colours', standard: 'neurodivergent', group: 'Colour and backgrounds', title: 'Calmer colours',
    description: 'Finds large areas of very bright, saturated colour and softens them, keeping the same hue. Text contrast is checked again afterwards.',
    reference: HOME_OFFICE, behaviour: 'review', defaultOn: false,
  },
  {
    id: 'sound-effects', standard: 'neurodivergent', group: 'Motion and sound', title: 'No sound effects',
    description: 'Removes sounds that play with slide transitions and animations. Lists videos and sounds that start playing by themselves, so you can set them to play on click.',
    reference: COGA, behaviour: 'auto', defaultOn: true,
  },
  {
    id: 'long-sentences', standard: 'neurodivergent', group: 'Language', title: 'Long sentences',
    description: 'Lists sentences of more than 20 words so you can split them. Wording is never changed automatically.',
    reference: `${COGA} · threshold adjustable`, behaviour: 'flag', defaultOn: true,
  },
  {
    // Good practice below AAA, where WCAG has no reading level. AT_LEVEL makes it a WCAG check at AAA.
    id: 'reading-level', standard: 'neurodivergent', group: 'Language', title: 'Reading level',
    description: 'Lists slides in English that need more than nine years of schooling to read.',
    reference: `${COGA} · threshold adjustable`, behaviour: 'flag', defaultOn: true,
  },
  {
    id: 'figurative-language', standard: 'neurodivergent', group: 'Language', title: 'Figures of speech',
    description: 'Lists idioms and figures of speech, such as “piece of cake”, that may be read literally, with a plainer alternative. Wording is never changed automatically.',
    reference: `${HOME_OFFICE}; ${COGA}`, behaviour: 'flag', defaultOn: true,
  },
  {
    id: 'consistent-layout', standard: 'neurodivergent', group: 'Focus and orientation', title: 'Consistent layout',
    description: 'Finds slide titles moved away from where the template puts them. Where it is safe, moves the title back so it is in the same place on every slide; otherwise lists the slide.',
    reference: `${HOME_OFFICE}; ${COGA}`, behaviour: 'review', defaultOn: true,
  },
  {
    id: 'overview-slide', standard: 'neurodivergent', group: 'Focus and orientation', title: 'Overview slide',
    description: 'Adds an “In this presentation” slide at the start that lists the sections, so people know what is coming.',
    reference: COGA, behaviour: 'auto', defaultOn: false,
  },
  {
    id: 'paragraph-bullets', standard: 'neurodivergent', group: 'Language', title: 'Paragraphs as bullet points',
    description: 'Turns a paragraph of three or more sentences into bullet points, one sentence each. Only where the longer list still fits without touching anything else on the slide; otherwise the paragraph is left as it is and listed. Wording is never changed.',
    reference: OTERMANS, behaviour: 'auto', defaultOn: true,
  },
  {
    id: 'background-colour', standard: 'neurodivergent', group: 'Colour and backgrounds', title: 'Background colour',
    description: 'Gives every slide one background colour (yellow, blue or white), before contrast is checked. Slides with pictures in their background or template are left as they are. Off when the presentation’s own backgrounds are kept.',
    reference: `${OTERMANS}; ${RELLO}`, behaviour: 'auto', defaultOn: true,
  },
  {
    id: 'reward-symbols', standard: 'neurodivergent', group: 'Focus and orientation', title: 'Reward symbols',
    description: 'Finds stars, trophies, medals, badges and similar symbols that may be used as rewards, and adds a comment suggesting gold coins instead. Nothing is changed.',
    reference: OTERMANS, behaviour: 'flag', defaultOn: true,
  },
  {
    id: 'leftover-text', standard: 'neurodivergent', group: 'Focus and orientation', title: 'Leftover text',
    description: 'Lists text left over from a template, such as “Lorem ipsum” or “Click to add text”, so you can replace or delete it. Nothing is changed.',
    reference: COGA, behaviour: 'flag', defaultOn: true,
  },
  {
    id: 'hidden-text', standard: 'neurodivergent', group: 'Focus and orientation', title: 'Hidden text',
    description: 'Removes text nobody can see but screen readers can still read: off the slide, covered by an object, hidden, see-through, tiny or the same colour as its background. Also removes invisible characters. Titles and animated text are kept.',
    reference: WCAG_HIDDEN, behaviour: 'review', defaultOn: true,
  },
  {
    id: 'speaker-notes', standard: 'neurodivergent', group: 'Focus and orientation', title: 'Speaker notes',
    description: 'Lists slides with no speaker notes. When you share the presentation, notes give people the words you say. Title slides are skipped. Your own notes are never changed.',
    reference: WAI_EVENTS, behaviour: 'flag', defaultOn: true,
  },
  {
    id: 'section-names', standard: 'neurodivergent', group: 'Focus and orientation', title: 'Section names',
    description: 'Names sections still called “Default Section” or “Untitled Section” after the title of their first slide. Names used more than once are listed.',
    reference: MICROSOFT, behaviour: 'auto', defaultOn: true,
  },
  {
    id: 'speaking-prompts', standard: 'neurodivergent', group: 'Focus and orientation', title: 'Speaking prompts',
    description: 'Adds reminders at the top of the speaker notes to say aloud what each picture, chart, table and video shows, for people who cannot see the slides. Uses alt text you have checked. Your own notes stay as they are below.',
    reference: WAI_EVENTS, behaviour: 'auto', defaultOn: false,
  },
];

/** Who each change mainly helps. Sources for each tag are listed in the README. */
const HELPS: Partial<Record<CheckId, Helps[]>> = {
  'dyslexia-font': ['dyslexic'],
  'larger-text': ['dyslexic'],
  'line-spacing': ['dyslexic'],
  'left-aligned': ['dyslexic'],
  'bold-emphasis': ['dyslexic'],
  'no-capitals': ['dyslexic'],
  'soft-background': ['dyslexic'],
  'plain-backgrounds': ['autistic', 'dyslexic'],
  'pattern-fills': ['autistic'],
  'calm-colours': ['autistic'],
  'reduce-motion': ['autistic', 'adhd'],
  'sound-effects': ['autistic', 'adhd'],
  'long-sentences': ['autistic', 'dyslexic'],
  'figurative-language': ['autistic'],
  'busy-slides': ['autistic', 'dyslexic', 'adhd'],
  'consistent-layout': ['autistic', 'dyslexic'],
  'overview-slide': ['adhd'],
  'slide-numbers': ['adhd'],
  'paragraph-bullets': ['autistic', 'dyslexic', 'adhd'],
  'background-colour': ['autistic', 'dyslexic', 'adhd'],
  'reward-symbols': ['autistic', 'dyslexic', 'adhd'],
  'leftover-text': ['adhd'],
};

export const CHECKS: CheckDefinition[] = DEFINITIONS.map((c) => ({ ...c, helps: HELPS[c.id] ?? [] }));

/**
 * How a check differs at a level other than AA. At AAA some changes made for
 * neurodivergent people also answer a WCAG criterion, so they count there.
 */
const AT_LEVEL: Partial<Record<Level, Partial<Record<CheckId, Partial<CheckDefinition>>>>> = {
  A: {
    language: { reference: 'SC 3.1.1 Language of Page · A' },
    'media-alternatives': { reference: 'SC 1.2.1 and 1.2.3 Media Alternatives · A' },
  },
  AAA: {
    'text-contrast': {
      description: 'Changes text colour so text reaches at least 7:1, or 4.5:1 for large text, against what is really behind it, including gradients, patterns and pictures. Text that no colour makes easy to read is listed for you to check.',
      reference: 'SC 1.4.6 Contrast (Enhanced) · AAA',
    },
    'link-text': {
      description: 'Flags links such as “click here” or bare web addresses, so you can say where the link goes. Also flags links with the same words that go to different places.',
      reference: 'SC 2.4.9 Link Purpose (Link Only) · AAA',
    },
    'target-size': {
      description: 'Enlarges buttons and linked shapes smaller than 44 pixels where there is room, and lists the rest.',
      reference: 'SC 2.5.5 Target Size (Enhanced) · AAA',
    },
    'media-alternatives': {
      description: 'Lists each video and sound, so you can check it has a full text version, an audio description, sign language and quiet background sound.',
      reference: 'SC 1.2.6, 1.2.7, 1.2.8 and 1.4.7 Media Alternatives · AAA',
    },
    'text-pictures': { reference: 'SC 1.4.9 Images of Text (No Exception) · AAA' },
    flashing: { reference: 'SC 2.3.2 Three Flashes · AAA' },
    timing: { reference: 'SC 2.2.2, 2.2.3 and 3.2.5 Timing · A, AAA' },
    'slide-titles': { reference: 'SC 2.4.2 Page Titled and 2.4.10 Section Headings · A, AAA' },
    'line-spacing': { standard: 'wcag', group: 'Perceivable', reference: 'SC 1.4.8 Visual Presentation · AAA' },
    'left-aligned': { standard: 'wcag', group: 'Perceivable', reference: 'SC 1.4.8 Visual Presentation · AAA' },
    'reduce-motion': { standard: 'wcag', group: 'Operable', reference: 'SC 2.3.3 Animation from Interactions · AAA' },
    'sound-effects': { standard: 'wcag', group: 'Operable', reference: 'SC 2.2.4 Interruptions · AAA' },
    'slide-numbers': { standard: 'wcag', group: 'Operable', reference: 'SC 2.4.8 Location · AAA', defaultOn: true },
    'reading-level': { standard: 'wcag', group: 'Understandable', reference: 'SC 3.1.5 Reading Level · AAA' },
    'figurative-language': { standard: 'wcag', group: 'Understandable', reference: 'SC 3.1.3 Unusual Words · AAA' },
  },
};

/** The checks EverySlide makes at a level, worded for it. Checks above the level are left out. */
export const checksAt = (level: Level): CheckDefinition[] =>
  CHECKS.filter((c) => LEVELS.indexOf(c.level ?? 'A') <= LEVELS.indexOf(level)).map((c) => ({ ...c, ...AT_LEVEL[level]?.[c.id] }));

export interface Settings {
  font: FontChoice;
  minimumPointSize: number;
  busySlideWords: number;
  busySlideObjects: number;
  longSentenceWords: number;
  /** How hard a slide may be before it is listed, at A and AA: years of schooling (“9”), or an `IELTS_LIMITS` id. AAA always uses WCAG's nine years. */
  readingLimit: string;
  /** The colour every slide's background gets, applied before contrast is checked. 'default' keeps the deck's own backgrounds. */
  backgroundColour: BackgroundChoice;
  /** The WCAG 2.2 level the deck is checked against. */
  wcagLevel: Level;
}

/** Lower secondary education ends after nine years of school (WCAG 3.1.5). */
export const WCAG_READING_YEARS = 9;

/**
 * IELTS bands offered as a reading level limit (Chris, 26 December 2026).
 * IELTS scores a person's English, not a text, and we found no published
 * conversion from Flesch–Kincaid to IELTS bands. So this goes in two steps:
 *   - `years` is the average Flesch–Kincaid grade of the reading texts in the
 *     Cambridge English exam for a CEFR level: PET, FCE, CAE and CPE (Taylor
 *     and Weir, 2012). The ranges are wide and overlap: B1 5 to 10.1, B2 5 to
 *     12.3, C1 5.7 to 16, C2 5.6 to 16.1.
 *   - `bands` are the IELTS bands IDP matches to that CEFR level (IDP IELTS,
 *     2026), which it says is not a one-to-one correspondence.
 * The result is a rough guide, and the app says so beside the choice.
 */
export const IELTS_LIMITS = [
  { id: 'ielts-b1', bands: '4–5', cefr: 'B1', years: 7.9 },
  { id: 'ielts-b2', bands: '5.5–6.5', cefr: 'B2', years: 8.4 },
  { id: 'ielts-c1', bands: '7–8', cefr: 'C1', years: 9.6 },
  { id: 'ielts-c2', bands: '8.5–9', cefr: 'C2', years: 9.9 },
] as const;

/** The limit in years, and its name in the report. A limit this version does not know is taken as nine years. */
export function readingLimit(settings: Settings): { years: number; ielts: boolean; label: string } {
  const band = settings.wcagLevel === 'AAA' ? undefined : IELTS_LIMITS.find((b) => b.id === settings.readingLimit);
  if (band) return { years: band.years, ielts: true, label: `IELTS ${band.bands} (CEFR ${band.cefr}), about ${band.years} years of schooling` };
  const chosen = settings.wcagLevel === 'AAA' ? WCAG_READING_YEARS : Number(settings.readingLimit);
  const years = chosen > 0 ? chosen : WCAG_READING_YEARS;
  return { years, ielts: false, label: `${years} years of schooling` };
}

/** Language of text the engine writes itself (slide numbers, review notes), which is English for now. */
export const ENGINE_TEXT_LANGUAGE = 'en-GB';

export const DEFAULT_SETTINGS: Settings = {
  font: FONT_CHOICES[0],
  minimumPointSize: 24,
  busySlideWords: 40,
  busySlideObjects: 6,
  longSentenceWords: 20,
  readingLimit: String(WCAG_READING_YEARS),
  backgroundColour: 'default',
  wcagLevel: 'AA',
};

/**
 * Background colours, each brought by the preset for its need (Chris, 16 and
 * 29 December 2026), or chosen on Choose fixes in the Mac app. The
 * colour each group preferred comes from Otermans et al. (2026), who named
 * colours but gave no colour values:
 *   - dyslexia: yellow, preferred by the dyslexia, dyscalculia and dyspraxia
 *     group. #F8FD89 is the yellow Rello and Bigham (2017) tested, the only
 *     published yellow value we found with reading-time results for readers
 *     with dyslexia (warm backgrounds were read faster than cool ones).
 *   - adhd: blue, preferred by the ADHD group. No study we found gives a
 *     blue value for ADHD, so #D6E9F8 (a pale blue that keeps black text
 *     above 15:1) is our choice. Rello and Bigham (2017) found that their
 *     blue (#96ADFC) slowed reading for readers with and without dyslexia.
 *   - autism: white (#FFFFFF), preferred by the autistic group, with blue a
 *     close second.
 */
export type BackgroundChoice = 'default' | 'dyslexia' | 'adhd' | 'autism';
export const BACKGROUND_COLOURS: Record<Exclude<BackgroundChoice, 'default'>, { hex: string; name: string; evidence: 'published' | 'our-choice' }> = {
  dyslexia: { hex: 'F8FD89', name: 'yellow', evidence: 'published' },
  adhd: { hex: 'D6E9F8', name: 'blue', evidence: 'our-choice' },
  autism: { hex: 'FFFFFF', name: 'white', evidence: 'published' },
};

/**
 * Sources in Harvard style (Cite Them Right). `harvard` is Markdown, with
 * [url](url) for the link. Titles are not set in italics: the BDA style guide
 * advises against italics, and the BDA guidance wins over the referencing style. `citation` is the
 * same reference as plain text.
 */
const ACCESSED = '9 December 2026';
const harvard = (parts: { lead: string; title: string; rest?: string; url: string; accessed?: string }) => ({
  harvard: `${parts.lead} ${parts.title}${parts.rest ?? ''}. Available at: [${parts.url}](${parts.url}) (Accessed: ${parts.accessed ?? ACCESSED}).`,
  citation: `${parts.lead} ${parts.title}${parts.rest ?? ''}. Available at: ${parts.url} (Accessed: ${parts.accessed ?? ACCESSED}).`,
  url: parts.url,
});

export const SOURCES = [
  {
    id: 'wcag22',
    ...harvard({ lead: 'W3C (2023)', title: 'Web Content Accessibility Guidelines (WCAG) 2.2', rest: '. W3C Recommendation', url: 'https://www.w3.org/TR/WCAG22/' }),
  },
  {
    id: 'wcag2ict',
    ...harvard({ lead: 'W3C (2025)', title: 'Guidance on Applying WCAG 2 to Non-Web Information and Communications Technologies (WCAG2ICT)', rest: '. W3C Group Note', url: 'https://www.w3.org/TR/wcag2ict-22/' }),
  },
  {
    id: 'bda',
    ...harvard({ lead: 'British Dyslexia Association (2023)', title: 'Dyslexia Style Guide 2023', url: 'https://www.bdadyslexia.org.uk/resources' }),
  },
  {
    id: 'azzarello2026',
    ...harvard({ lead: 'Azzarello, C., Paek, S., Hodge, C., Jameson, M. and Lewis, J. (2026) ‘Does font improve reading in dyslexic children?: meta-analysis of dyslexia-friendly fonts and dyslexic children’s reading performance’,', title: 'Annals of Dyslexia', rest: ', 76(3), pp. 635–657', url: 'https://doi.org/10.1007/s11881-026-00389-8', accessed: '29 December 2026' }),
  },
  {
    id: 'home-office',
    ...harvard({ lead: 'Pun, K. (2016) ‘Dos and don’ts on designing for accessibility’,', title: 'Accessibility in government', rest: ', 2 September', url: 'https://accessibility.blog.gov.uk/2016/09/02/dos-and-donts-on-designing-for-accessibility/' }),
  },
  {
    id: 'kincaid1975',
    ...harvard({ lead: 'Kincaid, J.P., Fishburne, R.P., Rogers, R.L. and Chissom, B.S. (1975)', title: 'Derivation of New Readability Formulas (Automated Readability Index, Fog Count and Flesch Reading Ease Formula) for Navy Enlisted Personnel', rest: '. Research Branch Report 8-75', url: 'https://stars.library.ucf.edu/cgi/viewcontent.cgi?article=1055&context=istlibrary', accessed: '24 December 2026' }),
  },
  {
    id: 'taylor2012',
    ...harvard({ lead: 'Taylor, L. and Weir, C.J. (2012)', title: 'Automated approaches to establishing context validity in reading tests', rest: '. 9th EALTA Conference, Innsbruck, 31 May–3 June', url: 'https://researchportal.beds.ac.uk/p/en/research-outputs/automated-approaches-to-establishing-context-validity-in-reading--3', accessed: '26 December 2026' }),
  },
  {
    id: 'idp2026',
    ...harvard({ lead: 'IDP IELTS (2026)', title: 'IELTS and CEFR Levels: In-Depth Score Comparison', url: 'https://ielts.idp.com/canada/prepare/article-ielts-and-cefr-levels', accessed: '26 December 2026' }),
  },
  {
    id: 'dsm5',
    ...harvard({ lead: 'American Psychiatric Association (2013)', title: 'Diagnostic and Statistical Manual of Mental Disorders, Fifth Edition (DSM-5)', rest: '. Arlington, VA: American Psychiatric Publishing', url: 'https://doi.org/10.1176/appi.books.9780890425596', accessed: '15 December 2026' }),
  },
  {
    id: 'rello2017',
    ...harvard({ lead: 'Rello, L. and Bigham, J.P. (2017) ‘Good background colors for readers: a study of people with and without dyslexia’, in', title: 'Proceedings of the 19th International ACM SIGACCESS Conference on Computers and Accessibility (ASSETS ’17)', rest: '. New York: ACM, pp. 72–80', url: 'https://doi.org/10.1145/3132525.3132546', accessed: '16 December 2026' }),
  },
  {
    id: 'coga',
    ...harvard({ lead: 'W3C (2021)', title: 'Making Content Usable for People with Cognitive and Learning Disabilities', rest: '. W3C Working Group Note', url: 'https://www.w3.org/TR/coga-usable/' }),
  },
  {
    id: 'wai-events',
    ...harvard({ lead: 'W3C Web Accessibility Initiative (2022)', title: 'Making Events Accessible: Checklist for meetings, conferences, training, and presentations that are remote/virtual, in-person, or hybrid', url: 'https://www.w3.org/WAI/teach-advocate/accessible-presentations/', accessed: '25 December 2026' }),
  },
  {
    id: 'otermans2026',
    ...harvard({ lead: 'Otermans, P.C.J., Seon, J., Cooper, E.E., Roomi, A., Baines, S. and Aditya, D. (2026) ‘How do adults with neurodevelopmental disorders prefer information being presented?’,', title: 'Educational Media International', rest: ', 63(1), pp. 6–27', url: 'https://doi.org/10.1080/09523987.2025.2544118', accessed: '16 December 2026' }),
  },
  {
    id: 'govuk2014',
    ...harvard({ lead: 'Vincent, S. (2014) ‘Sentence length: why 25 words is our limit’,', title: 'Inside GOV.UK', rest: ', 4 August', url: 'https://insidegovuk.blog.gov.uk/2014/08/04/sentence-length-why-25-words-is-our-limit/', accessed: '26 December 2026' }),
  },
  {
    id: 'ukaaf2023',
    ...harvard({ lead: 'UK Association for Accessible Formats (2023)', title: 'Creating clear print and large print documents', url: 'https://www.ukaaf.org/wp-content/uploads/2024/12/G003-UKAAF-Creating-clear-print-and-large-print-documents-v4.pdf', accessed: '26 December 2026' }),
  },
  {
    id: 'littlemore2011',
    ...harvard({ lead: 'Littlemore, J., Chen, P.T., Koester, A. and Barnden, J. (2011) ‘Difficulties in metaphor comprehension faced by international students whose first language is not English’,', title: 'Applied Linguistics', rest: ', 32(4), pp. 408–429', url: 'https://doi.org/10.1093/applin/amr009', accessed: '26 December 2026' }),
  },
  {
    id: 'debevc2015',
    ...harvard({ lead: 'Debevc, M., Milošević, D. and Kožuh, I. (2015) ‘A comparison of comprehension processes in sign language interpreter videos with or without captions’,', title: 'PLoS ONE', rest: ', 10(5), e0127577', url: 'https://doi.org/10.1371/journal.pone.0127577', accessed: '30 December 2026' }),
  },
  {
    id: 'dye2014',
    ...harvard({ lead: 'Dye, M.W.G. and Hauser, P.C. (2014) ‘Sustained attention, selective attention and cognitive control in deaf and hearing children’,', title: 'Hearing Research', rest: ', 309, pp. 94–102', url: 'https://doi.org/10.1016/j.heares.2013.12.001', accessed: '30 December 2026' }),
  },
  {
    id: 'gallego2016',
    ...harvard({ lead: 'Gallego, C., Martín-Aragoneses, M.T., López-Higes, R. and Pisón, G. (2016) ‘Semantic and syntactic reading comprehension strategies used by deaf children with early and late cochlear implantation’,', title: 'Research in Developmental Disabilities', rest: ', 49–50, pp. 153–170', url: 'https://doi.org/10.1016/j.ridd.2015.11.020', accessed: '30 December 2026' }),
  },
  {
    id: 'gernsbacher2015',
    ...harvard({ lead: 'Gernsbacher, M.A. (2015) ‘Video captions benefit everyone’,', title: 'Policy Insights from the Behavioral and Brain Sciences', rest: ', 2(1), pp. 195–202', url: 'https://doi.org/10.1177/2372732215602130', accessed: '30 December 2026' }),
  },
  {
    id: 'johnson2024',
    ...harvard({ lead: 'Johnson, E.M. and Healy, E.W. (2024) ‘The optimal speech-to-background ratio for balancing speech recognition with environmental sound recognition’,', title: 'Ear and Hearing', rest: ', 45(6), pp. 1444–1460', url: 'https://doi.org/10.1097/AUD.0000000000001532', accessed: '30 December 2026' }),
  },
  {
    id: 'kushalnagar2018',
    ...harvard({ lead: 'Kushalnagar, P., Smith, S., Hopper, M., Ryan, C., Rinkevich, M. and Kushalnagar, R. (2018) ‘Making cancer health text on the internet easier to read for deaf people who use American Sign Language’,', title: 'Journal of Cancer Education', rest: ', 33(1), pp. 134–140', url: 'https://doi.org/10.1007/s13187-016-1059-5', accessed: '30 December 2026' }),
  },
  {
    id: 'ning2026',
    ...harvard({ lead: 'Ning, R., Marsja, E. and Holmer, E. (2026) ‘Poorer sentence reading comprehension with increased reliance on working memory in adults with hearing loss’,', title: 'Journal of Speech, Language, and Hearing Research', rest: ', 69(2), pp. 807–824', url: 'https://doi.org/10.1044/2025_JSLHR-25-00187', accessed: '30 December 2026' }),
  },
  {
    id: 'proksch2002',
    ...harvard({ lead: 'Proksch, J. and Bavelier, D. (2002) ‘Changes in the spatial distribution of visual attention after early deafness’,', title: 'Journal of Cognitive Neuroscience', rest: ', 14(5), pp. 687–701', url: 'https://doi.org/10.1162/08989290260138591', accessed: '30 December 2026' }),
  },
  {
    id: 'ricketts2026',
    ...harvard({ lead: 'Ricketts, T.A., Krivoshey, R., Santos-Garrido, J., Huang, H. and Picou, E.M. (2026) ‘How speaker configuration of recorded media affects subjective ratings for listeners with and without hearing loss’,', title: 'Journal of Speech, Language, and Hearing Research', rest: ', 69(8), pp. 3963–3976', url: 'https://doi.org/10.1044/2026_JSLHR-25-00127', accessed: '30 December 2026' }),
  },
  {
    id: 'stinson2009',
    ...harvard({ lead: 'Stinson, M.S., Elliot, L.B., Kelly, R.R. and Liu, Y. (2009) ‘Deaf and hard-of-hearing students’ memory of lectures with speech-to-text and interpreting/note taking services’,', title: 'The Journal of Special Education', rest: ', 43(1), pp. 52–64', url: 'https://doi.org/10.1177/0022466907313453', accessed: '30 December 2026' }),
  },
  {
    id: 'tomazin2025',
    ...harvard({ lead: 'Tomazin, M.O., Radošević, T. and Hrastinski, I. (2025) ‘Linguistic skills and text reading comprehension in prelingually deaf readers: a systematic review’,', title: 'Journal of Speech, Language, and Hearing Research', rest: ', 68(3), pp. 1277–1310', url: 'https://doi.org/10.1044/2024_JSLHR-24-00512', accessed: '30 December 2026' }),
  },
  {
    id: 'zhu2026',
    ...harvard({ lead: 'Zhu, Z., Zhu, C., Zhang, X., Shi, M., Tang, T. and Yao, S. (2026) ‘Quantitative effects of image complexity on learning performance in multimedia instructional interfaces for deaf and hard-of-hearing children’,', title: 'International Journal of Human–Computer Interaction', rest: ', advance online publication', url: 'https://doi.org/10.1080/10447318.2026.2718629', accessed: '30 December 2026' }),
  },
  {
    id: 'microsoft-checker',
    ...harvard({ lead: 'Microsoft (2026)', title: 'Rules for the Accessibility Checker', url: 'https://support.microsoft.com/en-gb/accessibility/office-accessibility/rules-for-the-accessibility-checker', accessed: '31 December 2026' }),
  },
];
