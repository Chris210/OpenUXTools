// SPDX-License-Identifier: GPL-3.0-or-later
// Builds the accessibility report saved next to the accessible copy.
// The report is itself written to meet WCAG 2.2 AA: real headings, lists,
// language set, system colour scheme respected, no colour-only meaning.

import { SOURCES, checksAt, readingLimit } from './catalogue.ts';
import type { CheckDefinition, Level, Settings } from './catalogue.ts';
import type { Item } from './context.ts';

const escape = (text: string) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/**
 * Slide numbers as they are in the saved copy, which may start with an added
 * review slide and have slides added where text was moved onto a new slide.
 */
function where(item: Item, at: (slide: number) => number): string {
  return item.slide === 0 ? 'Whole presentation' : `Slide ${at(item.slide)}`;
}

function list(items: Item[], empty: string, at: (slide: number) => number, checks: CheckDefinition[]): string {
  if (!items.length) return `<p>${escape(empty)}</p>`;
  return `<ul>${items
    .map((i) => {
      const check = checks.find((c) => c.id === i.checkId)!;
      return `<li><strong>${escape(where(i, at))}: ${escape(check.title)}</strong> (${escape(check.reference)}). ${escape(i.detail)}</li>`;
    })
    .join('')}</ul>`;
}

/** Criteria that apply to slides but that nothing here can detect, from the level that asks for them. */
const FOR_A_PERSON: Record<Level, string[]> = {
  A: ['Instructions do not rely only on shape, size, position or sound, such as “see the box on the right” (SC 1.3.3 Sensory Characteristics · A).', 'Sound that starts by itself can be stopped or turned down (SC 1.4.2 Audio Control · A).'],
  AA: ['Titles and headings describe what follows them (SC 2.4.6 Headings and Labels · AA).'],
  AAA: ['Words whose meaning depends on how they are said have a pronunciation guide (SC 3.1.6 Pronunciation · AAA).'],
};

export type AddedSlide = 'review' | 'overview';

const ADDED_SLIDE_NAMES: Record<AddedSlide, string> = {
  review: 'a “Slides to review” slide',
  overview: 'an “In this presentation” overview slide',
};

/** Says which slides EverySlide added at the start of the copy. */
export function addedSlidesNote(added: AddedSlide[]): string {
  const names = added.map((a) => ADDED_SLIDE_NAMES[a]);
  if (names.length === 1) return `Slide 1 of the copy is ${names[0]} added by EverySlide.`;
  const numbers = names.length === 2 ? '1 and 2' : `1 to ${names.length}`;
  return `Slides ${numbers} of the copy were added by EverySlide: ${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}.`;
}

/** Says how many slides the copy has when it has more than the deck did, and why. Empty when it has the same number. */
export function growthNote({ slideParts, slidesAddedAtStart: start }: { slideParts: number[]; slidesAddedAtStart: number }): string {
  const before = slideParts.length;
  const after = slideParts.reduce((n, parts) => n + parts, start);
  const continued = after - before - start;
  if (after === before) return '';
  const why = [
    continued && `${continued} ${continued === 1 ? 'continues' : 'continue'} text that ran over`,
    start && `${start} ${start === 1 ? 'was' : 'were'} added at the start`,
  ].filter(Boolean).join(', and ');
  return `Your ${before === 1 ? '1 slide' : `${before} slides`} became ${after}. ${why}.`;
}

/** Warns that the copy was made from a PDF, so its structure was guessed. */
export const PDF_NOTE = `<div class="note" role="note">
<p><strong>Converted from a PDF.</strong> This copy was made from a PDF, which LibreOffice turned into slides. A PDF has lost the slide titles, reading order and structure of the original presentation, so text may be split into separate boxes, the reading order may be wrong and the layout may have changed. Check every slide carefully. If you can get the original PowerPoint, Keynote or OpenDocument file, make the accessible copy from that instead.</p>
</div>`;

export interface ReportInput {
  fileName: string;
  outputName: string;
  slideCount: number;
  /** Slides added at the start of the copy (the "Slides to review" slide). */
  slidesAddedAtStart?: number;
  /** How many slides each original slide became. */
  slideParts?: number[];
  /** Which slides were added at the start, in the order they appear in the copy. */
  addedSlides?: AddedSlide[];
  items: Item[];
  enabled: (id: Item['checkId']) => boolean;
  /** Whether a person is asked about what a check found. */
  lists: (id: Item['checkId']) => boolean;
  settings: Settings;
  date: string;
  /** Set when the deck was made from a PDF, which has lost its slide structure. */
  convertedFrom?: 'pdf';
  /** Each original slide's number in the copy, when slides were added in the middle. */
  outputSlide?: (slide: number) => number;
}

const inCopy = (input: ReportInput) => input.outputSlide ?? ((slide: number) => slide + (input.slidesAddedAtStart ?? 0));

const RESULTS: Record<Item['status'], string> = {
  found: 'Not fixed', fixed: 'Fixed', 'needs-review': 'Needs review', flag: 'Not fixed', excluded: 'Undone', off: 'Check turned off',
};

/**
 * One cell. Slide text can start with a character that makes a spreadsheet
 * run it as a formula, so those cells start with a tab, as OWASP advises:
 * https://owasp.org/www-community/attacks/CSV_Injection
 */
function cell(value: string | number): string {
  const text = String(value);
  return `"${(/^[=+\-@\t\r]/.test(text) ? `\t${text}` : text).replaceAll('"', '""')}"`;
}

/** The report's findings as a spreadsheet, one row each. The mark at the start makes Excel read it as UTF-8. */
export function buildCsv(input: ReportInput): string {
  const at = inCopy(input);
  const checks = checksAt(input.settings.wcagLevel);
  const row = (id: Item['checkId'], slide: number, result: string, found: number, changed: number, detail: string) => {
    const { title, reference } = checks.find((c) => c.id === id)!;
    const [, guideline, level] = /^(.*?)(?: · (A{1,3}(?:, A{1,3})*))?$/.exec(reference)!;
    return [input.fileName, input.outputName, input.date, slide || 'Whole presentation', slide ? at(slide) : 'Whole presentation', title, guideline!, level ?? '', result, found, changed, detail, `WCAG 2.2 ${input.settings.wcagLevel}`];
  };
  const off = checks.filter((c) => !input.enabled(c.id) && !input.items.some((i) => i.checkId === c.id));
  const rows = [
    ['File', 'Copy', 'Date', 'Slide in original', 'Slide in copy', 'Check', 'Guideline', 'Level', 'Result', 'Found', 'Changed', 'Details', 'Checked against'],
    ...[...input.items].sort((a, b) => a.slide - b.slide).map((i) => row(i.checkId, i.slide, RESULTS[i.status], i.count, i.changed, i.detail)),
    ...off.map((c) => row(c.id, 0, RESULTS.off, 0, 0, '')),
  ];
  return `\uFEFF${rows.map((cells) => cells.map(cell).join(',')).join('\r\n')}\r\n`;
}

/** Everything left for a person to check. The one total that every screen and report shows. */
export const leftToCheck = (items: Item[]) => items.reduce((n, i) => n + i.left, 0);

export function buildReport(input: ReportInput): string {
  const { items } = input;
  const offset = input.slidesAddedAtStart ?? 0;
  const grew = growthNote({ slideParts: input.slideParts ?? [], slidesAddedAtStart: input.slideParts ? offset : 0 });
  const at = inCopy(input);
  const bySlide = (a: Item, b: Item) => a.slide - b.slide;
  const fixed = items.filter((i) => i.status === 'fixed').sort(bySlide);
  const review = items.filter((i) => i.left > 0).sort(bySlide);
  const seen = items.filter((i) => i.status === 'flag' && i.left === 0 && input.lists(i.checkId)).sort(bySlide);
  const outside = items.filter((i) => (i.status === 'flag' || i.status === 'needs-review') && !input.lists(i.checkId)).sort(bySlide);
  const excluded = items.filter((i) => i.status === 'excluded').sort(bySlide);
  const level = input.settings.wcagLevel;
  const checks = checksAt(level);
  const byPerson = level === 'A' ? FOR_A_PERSON.A : [...FOR_A_PERSON.A, ...FOR_A_PERSON.AA, ...(level === 'AAA' ? FOR_A_PERSON.AAA : [])];
  const off = checks.filter((c) => !input.enabled(c.id));
  const offWithIssues = items.filter((i) => i.status === 'off').sort(bySlide);

  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Accessibility report: ${escape(input.outputName)}</title>
<style>
  :root { color-scheme: light dark; --bg: #faf8f3; --text: #1d1f23; --muted: #4d525a; --rule: #d9d5cc; --note: #f1eee6; }
  @media (prefers-color-scheme: dark) { :root { --bg: #16181c; --text: #ebe8e1; --muted: #b5b1a8; --rule: #34383f; --note: #1f2227; } }
  body, h1, h2 { font-family: "Atkinson Hyperlegible Next", "Atkinson Hyperlegible", system-ui, -apple-system, Arial, sans-serif; }
  body { margin: 0; background: var(--bg); color: var(--text); font-size: 1.125rem; line-height: 1.6; letter-spacing: 0.012em; }
  main { max-width: 42rem; margin: 0 auto; padding: 2rem 1.25rem 4rem; }
  h1 { font-size: 2rem; line-height: 1.25; margin: 0 0 0.5rem; }
  h2 { font-size: 1.375rem; line-height: 1.25; margin: 2.5rem 0 0.75rem; padding-top: 1rem; border-top: 1px solid var(--rule); }
  p, li { max-width: 65ch; text-align: left; }
  li { margin-bottom: 0.5rem; }
  .meta { color: var(--muted); }
  .note { background: var(--note); border-left: 4px solid currentColor; padding: 1rem 1.25rem; border-radius: 4px; }
  a { color: inherit; text-underline-offset: 0.2em; }
</style>
</head>
<body lang="en-GB">
<main>
<h1>Accessibility report</h1>
<p class="meta">${escape(input.outputName)}, made from ${escape(input.fileName)} on ${escape(input.date)}. ${input.slideCount === 1 ? '1 slide' : `${input.slideCount} slides`}. Made with EverySlide (Open UX Tools). Everything was processed on this computer.</p>
${grew ? `<p>${grew}</p>\n` : ''}${offset ? `<p>${addedSlidesNote(input.addedSlides ?? (offset === 1 ? ['review'] : ['review', 'overview']))} The slide numbers below are the numbers in the copy.</p>` : ''}

${input.convertedFrom === 'pdf' ? `${PDF_NOTE}\n` : ''}<div class="note" role="note">
<p><strong>Before you share.</strong> This presentation was checked against WCAG 2.2 level ${level}. Automatic checks cannot prove that it meets that level. Check the items under “Still needs your review” yourself, ideally with a screen reader, and confirm that charts make sense without colour.</p>
${level === 'AAA' ? '<p>W3C’s guidance on documents does not cover level AAA, so how AAA is applied to slides here is EverySlide’s own reading.</p>\n' : ''}</div>

<h2>Still needs your review (${leftToCheck(review)})</h2>
<p>Alt text and slide titles written automatically are listed here until someone checks them.</p>
${list(review, 'Nothing is waiting for review.', at, checks)}
${seen.length ? `\n<h2>Checked by a person, not changed (${seen.length})</h2>\n${list(seen, '', at, checks)}\n` : ''}
${outside.length ? `<h2>Outside the profile you chose, not checked by a person (${outside.length})</h2>\n<p>EverySlide found these but did not ask about them, because they are not part of the profile. They can still be accessibility problems.</p>\n${list(outside, '', at, checks)}\n` : ''}
<h2>Only a person can check these</h2>
<ul>${byPerson.map((t) => `<li>${escape(t)}</li>`).join('')}</ul>

<h2>Changes applied (${fixed.length})</h2>
${list(fixed, 'No changes were applied.', at, checks)}

<h2>Changes you undid (${excluded.length})</h2>
${list(excluded, 'You kept every change.', at, checks)}

<h2>Checks turned off (${off.length})</h2>
${off.length ? `<ul>${off.map((c) => `<li>${escape(c.title)} (${escape(c.reference)})</li>`).join('')}</ul>` : '<p>Every check was on.</p>'}
${offWithIssues.length ? `<p>These issues were found but not changed because their check was off:</p>${list(offWithIssues, '', at, checks)}` : ''}
${off.some((c) => c.standard === 'wcag') ? `<p><strong>WCAG 2.2 ${level} needs every applicable success criterion.</strong> Because a WCAG check was turned off, this copy has not been checked against all of them.</p>` : ''}

<h2>Settings used</h2>
<ul>
<li>Accessibility level: WCAG 2.2 ${level}.</li>
<li>Font: ${escape(input.settings.font)}. People who do not have this font installed will see a substitute; Arial and Verdana are installed almost everywhere.</li>
<li>Minimum body text size: ${input.settings.minimumPointSize} pt on a standard slide, and more on larger slides (a default chosen for this tool, not a published threshold).</li>
<li>Busy slide threshold: ${input.settings.busySlideWords} words or ${input.settings.busySlideObjects} objects (defaults chosen for this tool, not published thresholds).</li>
<li>Long sentence threshold: ${input.settings.longSentenceWords} words (a default chosen for this tool, not a published threshold).</li>
${level === 'AAA' ? '' : `<li>Reading level limit: ${readingLimit(input.settings).label} (good practice, not a WCAG ${level} requirement).</li>\n`}<li>Language: the languages already set in the presentation are kept.</li>
</ul>

<h2>Sources</h2>
<ul class="sources">${SOURCES.map((s) => `<li>${harvardHtml(s.harvard)}</li>`).join('')}</ul>
</main>
</body>
</html>
`;
}

/** Turns a Harvard reference written in Markdown (*italic*, [url](url)) into HTML. */
function harvardHtml(markdown: string): string {
  return escape(markdown)
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
}
