// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import test from 'node:test';
import type { AnalysisResult } from '@openuxtools/accessible-slides/engine/index.ts';
import type { Item } from '@openuxtools/accessible-slides/engine/context.ts';
import { PRESETS, presetFor } from '@openuxtools/accessible-slides/engine/presets.ts';
import { checksIn, checksOf, choicesFor, choosePreset, deckFor, editCount, clear, helpForName, isMac, joined, leftToCheck, needsChecking, newDeck, otherPresets, outputName, rows, runOptions, set, setting, slideWords, tickOf, videosToCaption, withoutAltText } from '../src/model.ts';

const item = (checkId: Item['checkId'], slide: number, more: Partial<Item> = {}): Item =>
  ({ id: `${checkId}:${slide}`, checkId, slide, count: 1, changed: 0, left: 0, severity: 'fail', detail: 'Detail.', status: 'found', ...more });
const deck = (items: Item[]) => newDeck(1, 'Week 3.pptx', new Blob(), { slideCount: 13, items } as AnalysisResult);

test('slide numbers are put into words', () => {
  assert.equal(slideWords([3]), 'Slide 3');
  assert.equal(slideWords([7, 3, 3]), 'Slides 3 and 7');
  assert.equal(slideWords([2, 3, 4, 5, 8]), 'Slides 2 to 5 and 8');
  assert.equal(slideWords([1, 2], 2), 'All 2 slides');
  assert.equal(slideWords([1], 1), 'Slide 1');
});

test('a row says which slides are fixed and which need a person', () => {
  const [contrast] = rows(deck([item('text-contrast', 3), item('text-contrast', 7), item('text-contrast', 12, { severity: 'review' })]), 'wcag');
  assert.equal(contrast!.where, 'Slides 3 and 7. Look at slide 12 yourself.');
});

test('the check that needs a Mac is not offered, and is sent as off so the report lists it', () => {
  assert.ok(!checksOf(deck([])).some((c) => c.id === 'text-pictures'));
  assert.equal(runOptions(deck([])).enabled!['text-pictures'], false);
});

test('what is left to check uses the slide numbers of the copy', () => {
  const left = leftToCheck([item('long-sentences', 5, { status: 'flag', left: 1 }), item('busy-slides', 5, { status: 'flag' }), item('text-contrast', 2, { status: 'fixed' })], [2, 3, 4, 5, 7]);
  assert.deepEqual(left, [{ title: 'Long sentences', where: 'Slide 7', detail: 'Detail.' }]);
});

test('the copy is not called ready while alt text is missing, or alt text or a title is unchecked', () => {
  assert.equal(needsChecking([item('alt-text', 2, { status: 'fixed' }), item('busy-slides', 3, { status: 'flag', left: 1 })]), false);
  assert.equal(needsChecking([item('alt-text', 2, { status: 'flag', left: 2 })]), true);
  assert.equal(needsChecking([item('slide-titles', 2, { status: 'needs-review', left: 1 })]), true);
  assert.equal(needsChecking([item('alt-text', 2, { status: 'off' })]), true);
});

test('images count as having no alt text until they are described or decorative, and always when the check is off', () => {
  const some = deck([]);
  some.result.images = ['a', 'b', 'c', 'd'].map((key) => ({ key, needsAltText: key !== 'd' })) as AnalysisResult['images'];
  some.altText = { a: { text: 'A chart', decorative: false, reviewed: true }, b: { text: ' ', decorative: false, reviewed: true } };
  assert.equal(withoutAltText(some), 2);
  some.altText.c = { text: '', decorative: true, reviewed: true };
  assert.equal(withoutAltText(some), 1);
  some.enabled['alt-text'] = false;
  assert.equal(withoutAltText(some), 3);
});

test('speaking prompts the person rewrote are sent, and go into another profile’s copy', () => {
  const some = deck([]);
  some.speakingPrompts[3] = 'Say what the chart shows';
  assert.deepEqual(runOptions(deckFor(some, presetFor('Low vision', ''))).speakingPrompts, { 3: 'Say what the chart shows' });
});

test('file names', () => {
  assert.equal(outputName('Week 3.v2.pptx'), 'Week 3.v2 (accessible).pptx');
  assert.equal(outputName('Week 3.pptx', 'Low vision'), 'Week 3 (accessible, Low vision).pptx');
  assert.equal(helpForName('WEEK.PPTX'), null);
  assert.equal(helpForName('talk.key')!.keynote, true);
  assert.equal(helpForName('show.ppsx'), null);
  assert.equal(helpForName('theme.potx'), null);
  assert.match(helpForName('notes.docx')!.title, /this type of file/);
});

test('an iPad is not taken for a Mac', () => {
  assert.ok(isMac({ platform: 'MacIntel', maxTouchPoints: 0 }));
  assert.ok(!isMac({ platform: 'MacIntel', maxTouchPoints: 5 }));
  assert.ok(!isMac({ platform: 'Win32', maxTouchPoints: 0 }));
});

test('the first preset leaves every switch as it starts, and sends no limits', () => {
  const start = deck([]);
  assert.equal(start.preset.id, 'recommended');
  for (const check of checksOf(start)) assert.equal(start.enabled[check.id], check.defaultOn, check.id);
  assert.deepEqual(runOptions(start).settings, {});
});

test('every check is listed once: with what it found, or as finding nothing', () => {
  const some = deck([item('text-contrast', 1)]);
  assert.deepEqual(rows(some, 'wcag').map((r) => r.check.id), ['text-contrast']);
  assert.equal(clear(some, 'wcag').length + 1, checksIn(some, 'wcag').length);
  assert.equal(clear(some, 'neurodivergent').length, checksIn(some, 'neurodivergent').length);
});

test('choosing a preset sets every switch and its limits, and counts later changes', () => {
  const chosen = deck([]);
  chosen.enabled['text-contrast'] = false;
  choosePreset(chosen, PRESETS.find((p) => p.id === 'dyslexia-university')!);
  assert.equal(chosen.enabled['text-contrast'], true);
  assert.equal(chosen.enabled['larger-text'], true);
  assert.equal(chosen.enabled['overview-slide'], false);
  assert.equal(runOptions(chosen).settings!.longSentenceWords, 25);
  assert.equal(runOptions(chosen).settings!.backgroundColour, 'dyslexia');
  assert.equal(chosen.enabled['background-colour'], true);
  assert.equal(editCount(chosen), 0);
  chosen.enabled['larger-text'] = false;
  assert.equal(editCount(chosen), 1);
});

test('a new need keeps the audience, or starts with university', () => {
  assert.equal(presetFor('Autism', 'Work').id, 'autism-work');
  assert.equal(presetFor('Autism', '').id, 'autism-university');
  assert.equal(presetFor('Low vision', 'Work').id, 'low-vision');
});

test('outlines that would overlap become one around all of them', () => {
  const area = (x: number, y: number, w: number, h: number) => ({ part: 0, x, y, w, h });
  assert.deepEqual(joined([area(0, 0, 0.25, 0.25), area(0.5, 0.5, 0.25, 0.25)]).length, 2);
  // The last one touches both of the others.
  assert.deepEqual(joined([area(0, 0, 0.25, 0.25), area(0.5, 0, 0.25, 0.25), area(0.25, 0, 0.25, 0.5)]), [area(0, 0, 0.75, 0.5)]);
});

test('a choice beside a fix is sent to the engine, counted, and put back by the preset', () => {
  const some = deck([]);
  const size = choicesFor(checksOf(some).find((c) => c.id === 'larger-text')!)[0]!;
  assert.deepEqual([size.options[0]!.value, size.options.at(-1)!.value], [18, 40]);
  set(some, 'minimumPointSize', 30);
  assert.equal(runOptions(some).settings!.minimumPointSize, 30);
  assert.equal(editCount(some), 1);
  choosePreset(some, some.preset);
  assert.equal(setting(some, 'minimumPointSize'), 24);
  assert.equal(editCount(some), 0);
});

test('every choice offers what the presets and the defaults set', () => {
  for (const preset of PRESETS) {
    const some = deck([]);
    choosePreset(some, preset);
    for (const check of checksOf(some)) for (const { setting: name, options } of choicesFor(check)) assert.ok(options.some((o) => o.value === setting(some, name)), `${preset.id}: ${name}`);
  }
});

test('another WCAG level has its own checks and keeps the switches that were changed', () => {
  const some = deck([]);
  some.enabled['link-text'] = false;
  set(some, 'wcagLevel', 'AAA');
  assert.ok(checksOf(some).length > 0 && checksOf(some).every((c) => some.enabled[c.id] !== undefined));
  assert.equal(some.enabled['link-text'], false);
  choosePreset(some, presetFor('ADHD', 'Work'));
  assert.equal(runOptions(some).settings!.wcagLevel, 'AAA', 'a new preset keeps the level');
  assert.deepEqual(choicesFor(checksOf(some).find((c) => c.id === 'reading-level')!), []);
});

test('a description worked out from a chart is a draft until it is checked', () => {
  const images = [{ key: 'a', slide: 1, needsAltText: true, suggestion: 'Bar chart.' }, { key: 'b', slide: 1, needsAltText: true, videoPath: 'ppt/media/media1.mp4' }] as AnalysisResult['images'];
  const some = newDeck(1, 'Week 3.pptx', new Blob(), { slideCount: 1, items: [], images } as unknown as AnalysisResult);
  assert.deepEqual(runOptions(some).altText, { a: { text: 'Bar chart.', decorative: false, reviewed: false } });
  assert.deepEqual(videosToCaption(some).map((v) => v.key), ['b']);
  some.enabled.captions = false;
  assert.deepEqual(videosToCaption(some), []);
});

test('a change taken back needs its own tick', () => {
  assert.equal(tickOf({ id: 'reading-order:2', status: 'needs-review' }), 'reading-order:2');
  assert.equal(tickOf({ id: 'reading-order:2', status: 'flag' }), 'reading-order:2:flag');
});

test('another profile’s copy keeps what the person wrote, not their switches or ticks', () => {
  const mine = deck([]);
  choosePreset(mine, presetFor('Dyslexia', 'Work'));
  set(mine, 'font', 'Verdana');
  set(mine, 'minimumPointSize', 40);
  mine.enabled['text-contrast'] = false;
  Object.assign(mine, { titles: { 2: { text: 'Aims', reviewed: true } }, excluded: ['no-capitals:3'], reviewed: ['captions:4'], offers: ['text-contrast:2'], headings: { 's4:0:0': 'Skill' }, colours: { 'ppt/media/a.png': { width: 1, height: 1, rgba: 'AAAA/w==' } } });
  const before = structuredClone(runOptions(mine, new Date(0)));

  const others = otherPresets(mine);
  assert.deepEqual(others.map((p) => p.need), [...new Set(PRESETS.map((p) => p.need))].filter((need) => need !== 'Dyslexia'));
  const adhd = deckFor(mine, others.find((p) => p.need === 'ADHD')!);
  assert.equal(adhd.preset.id, 'adhd-work', 'for the same place');
  assert.equal(adhd.enabled['text-contrast'], true);
  assert.deepEqual(adhd.settings, { ...adhd.preset.settings, font: 'Verdana' });
  assert.deepEqual([adhd.titles, adhd.excluded, adhd.reviewed], [mine.titles, ['no-capitals:3'], []]);
  assert.deepEqual([adhd.offers, adhd.headings, adhd.colours], [mine.offers, mine.headings, mine.colours]);
  assert.deepEqual(runOptions(mine, new Date(0)), before, 'the chosen profile is left as it was');
});
