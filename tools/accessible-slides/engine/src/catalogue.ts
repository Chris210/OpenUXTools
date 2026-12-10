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
//
// The 24 pt minimum and the 40-word busy-slide threshold are adjustable
// defaults chosen for this tool. They are not taken from a published source.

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
  | 'slide-numbers';

export type Behaviour = 'auto' | 'review' | 'flag';
export type Standard = 'wcag' | 'neurodivergent';

export interface CheckDefinition {
  id: CheckId;
  standard: Standard;
  group: string;
  groupNote?: string;
  title: string;
  description: string;
  reference: string;
  behaviour: Behaviour;
  defaultOn: boolean;
}

export const GROUPS: { standard: Standard; name: string; note: string }[] = [
  { standard: 'wcag', name: 'Perceivable', note: 'WCAG 2.2 principle 1' },
  { standard: 'wcag', name: 'Operable', note: 'WCAG 2.2 principle 2' },
  { standard: 'wcag', name: 'Understandable', note: 'WCAG 2.2 principle 3' },
  { standard: 'neurodivergent', name: 'Text and type', note: 'Mainly supports dyslexic readers' },
  { standard: 'neurodivergent', name: 'Colour and backgrounds', note: '' },
  { standard: 'neurodivergent', name: 'Focus and orientation', note: 'Supports attention and memory' },
];

const BDA = 'BDA Dyslexia Style Guide (2023)';
const COGA = 'W3C Making Content Usable (2021)';

export const CHECKS: CheckDefinition[] = [
  {
    id: 'text-contrast', standard: 'wcag', group: 'Perceivable', title: 'Text contrast',
    description: 'Changes text colour so text reaches at least 4.5:1, or 3:1 for large text, against what is really behind it. Text on photos, gradients and table styles is left for you to check.',
    reference: 'SC 1.4.3 Contrast (Minimum) · AA', behaviour: 'auto', defaultOn: true,
  },
  {
    id: 'non-text-contrast', standard: 'wcag', group: 'Perceivable', title: 'Non-text contrast',
    description: 'Strengthens lines and shape borders to at least 3:1 against the background.',
    reference: 'SC 1.4.11 Non-text Contrast · AA', behaviour: 'auto', defaultOn: true,
  },
  {
    id: 'colour-only', standard: 'wcag', group: 'Perceivable', title: 'Colour is not the only cue',
    description: 'Finds charts without data labels, where colour alone may carry meaning, so you can add labels or patterns.',
    reference: 'SC 1.4.1 Use of Color · A', behaviour: 'review', defaultOn: true,
  },
  {
    id: 'alt-text', standard: 'wcag', group: 'Perceivable', title: 'Alternative text',
    description: 'Suggests alt text for each image for you to check, and marks decorative images so screen readers skip them.',
    reference: 'SC 1.1.1 Non-text Content · A', behaviour: 'review', defaultOn: true,
  },
  {
    id: 'reading-order', standard: 'wcag', group: 'Perceivable', title: 'Reading order',
    description: 'Sets the screen-reader order: the slide title first, then the content from top to bottom, then date, footer and slide number last. Shapes that overlap keep their order, so nothing is hidden.',
    reference: 'SC 1.3.2 Meaningful Sequence · A', behaviour: 'auto', defaultOn: true,
  },
  {
    id: 'headings-lists', standard: 'wcag', group: 'Perceivable', title: 'Headings and lists',
    description: 'Turns bullets typed as characters (•, - or *) into real list formatting.',
    reference: 'SC 1.3.1 Info and Relationships · A', behaviour: 'auto', defaultOn: true,
  },
  {
    id: 'table-headers', standard: 'wcag', group: 'Perceivable', title: 'Table header rows',
    description: 'Turns on the header row for tables whose first row has text in every cell, so screen readers announce the column headings. Tables with a gap in the first row are flagged for you to check.',
    reference: 'SC 1.3.1 Info and Relationships · A', behaviour: 'auto', defaultOn: true,
  },
  {
    id: 'captions', standard: 'wcag', group: 'Perceivable', title: 'Captions for video',
    description: 'Flags embedded video so you can check it has captions.',
    reference: 'SC 1.2.2 Captions (Prerecorded) · A', behaviour: 'flag', defaultOn: true,
  },
  {
    id: 'slide-titles', standard: 'wcag', group: 'Operable', title: 'Slide titles',
    description: 'Gives every slide a unique title. Added titles sit just above the slide, so screen readers find them but the layout does not change.',
    reference: 'SC 2.4.2 Page Titled · A', behaviour: 'review', defaultOn: true,
  },
  {
    id: 'link-text', standard: 'wcag', group: 'Operable', title: 'Link text',
    description: 'Flags links such as “click here” or bare web addresses, so you can say where the link goes.',
    reference: 'SC 2.4.4 Link Purpose (In Context) · A', behaviour: 'review', defaultOn: true,
  },
  {
    id: 'timing', standard: 'wcag', group: 'Operable', title: 'Timing',
    description: 'Removes automatic slide advance, looping slide shows and endlessly repeating animation.',
    reference: 'SC 2.2.2 Pause, Stop, Hide · A', behaviour: 'auto', defaultOn: true,
  },
  {
    id: 'flashing', standard: 'wcag', group: 'Operable', title: 'Flashing content',
    description: 'Flags animated GIFs and video, which may flash more than three times a second.',
    reference: 'SC 2.3.1 Three Flashes or Below Threshold · A', behaviour: 'flag', defaultOn: true,
  },
  {
    id: 'language', standard: 'wcag', group: 'Understandable', title: 'Language',
    description: 'Keeps the languages the deck already uses. Text with no language takes the language of the text around it, so screen readers pronounce it correctly. Where that is unclear, it is listed for you to check.',
    reference: 'SC 3.1.1 and 3.1.2 Language · A, AA', behaviour: 'auto', defaultOn: true,
  },
  {
    id: 'dyslexia-font', standard: 'neurodivergent', group: 'Text and type', title: 'Dyslexia-friendly font',
    description: 'Replaces fonts with a clear sans-serif. Default: Atkinson Hyperlegible Next. Also offers Arial and Verdana.',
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
    id: 'reduce-motion', standard: 'neurodivergent', group: 'Focus and orientation', title: 'Reduce motion',
    description: 'Removes slide transitions and animation.',
    reference: COGA, behaviour: 'auto', defaultOn: true,
  },
  {
    id: 'busy-slides', standard: 'neurodivergent', group: 'Focus and orientation', title: 'Busy slides',
    description: 'Flags slides with more than 40 words so you can decide where to split them.',
    reference: `${COGA} · threshold adjustable`, behaviour: 'flag', defaultOn: false,
  },
  {
    id: 'slide-numbers', standard: 'neurodivergent', group: 'Focus and orientation', title: 'Slide numbers',
    description: 'Adds “Slide 3 of 24” to every slide to help people keep their place.',
    reference: COGA, behaviour: 'auto', defaultOn: false,
  },
];

export const CHECK_BY_ID = Object.fromEntries(CHECKS.map((c) => [c.id, c])) as Record<CheckId, CheckDefinition>;

export interface Settings {
  font: 'Atkinson Hyperlegible Next' | 'Arial' | 'Verdana';
  minimumPointSize: number;
  busySlideWords: number;
}

/** Language of text the engine writes itself (slide numbers, review notes), which is English for now. */
export const ENGINE_TEXT_LANGUAGE = 'en-GB';

export const DEFAULT_SETTINGS: Settings = {
  font: 'Atkinson Hyperlegible Next',
  minimumPointSize: 24,
  busySlideWords: 40,
};

/**
 * Sources in Harvard style (Cite Them Right). `harvard` is Markdown, with
 * [url](url) for the link. Titles are not set in italics: the BDA style guide
 * advises against italics, and the BDA guidance wins over the referencing style. `citation` is the
 * same reference as plain text.
 */
const ACCESSED = '9 December 2026';
const harvard = (parts: { lead: string; title: string; rest?: string; url: string }) => ({
  harvard: `${parts.lead} ${parts.title}${parts.rest ?? ''}. Available at: [${parts.url}](${parts.url}) (Accessed: ${ACCESSED}).`,
  citation: `${parts.lead} ${parts.title}${parts.rest ?? ''}. Available at: ${parts.url} (Accessed: ${ACCESSED}).`,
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
    id: 'home-office',
    ...harvard({ lead: 'Pun, K. (2016) ‘Dos and don’ts on designing for accessibility’,', title: 'Accessibility in government', rest: ', 2 September', url: 'https://accessibility.blog.gov.uk/2016/09/02/dos-and-donts-on-designing-for-accessibility/' }),
  },
  {
    id: 'coga',
    ...harvard({ lead: 'W3C (2021)', title: 'Making Content Usable for People with Cognitive and Learning Disabilities', rest: '. W3C Working Group Note', url: 'https://www.w3.org/TR/coga-usable/' }),
  },
];
