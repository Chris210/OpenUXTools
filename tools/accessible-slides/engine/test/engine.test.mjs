// SPDX-License-Identifier: GPL-3.0-or-later
// Runs the built engine (dist/engine.js) in a bare context, as the Mac app
// does, against a deck with known problems. Run with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { strFromU8, unzipSync } from 'fflate';
import { fixture, loadEngine } from './harness.mjs';

const { call } = loadEngine();
const deck = fixture('problem-deck.pptx').toString('base64');
const names = JSON.stringify({ fileName: 'problem-deck.pptx', outputName: 'problem-deck-accessible.pptx', date: '9 December 2026' });

test('the catalogue lists 12 WCAG checks and 11 neurodivergent changes', () => {
  const { checks } = call('catalogue');
  assert.equal(checks.filter((c) => c.standard === 'wcag').length, 12);
  assert.equal(checks.filter((c) => c.standard === 'neurodivergent').length, 11);
  assert.equal(checks.filter((c) => !c.defaultOn).map((c) => c.id).join(), 'busy-slides,slide-numbers');
});

test('analysis finds the problems built into the test deck', () => {
  const result = call('analyse', deck, '{}');
  assert.equal(result.slideCount, 5);
  const found = new Set(result.items.map((i) => i.id));
  for (const id of [
    'timing:1', 'timing:0', 'reduce-motion:1', 'plain-backgrounds:5', 'soft-background:0', 'no-capitals:1',
    'bold-emphasis:1', 'left-aligned:1', 'headings-lists:2', 'larger-text:1', 'slide-titles:2', 'slide-titles:3',
    'reading-order:4', 'alt-text:2', 'link-text:2', 'colour-only:3', 'flashing:4', 'busy-slides:1',
    'language:1', 'text-contrast:1', 'non-text-contrast:4',
  ]) assert.ok(found.has(id), `expected ${id}`);
  assert.ok(result.items.every((i) => i.status === 'found'));
  assert.equal(result.images.length, 3);
});

test('analysis does not change the file', () => {
  const before = call('analyse', deck, '{}');
  const again = call('analyse', deck, '{}');
  assert.deepEqual(before.items, again.items);
});

test('apply fixes automatic issues, and a second pass finds none of them', () => {
  const result = call('apply', deck, JSON.stringify({ enabled: { 'slide-numbers': true } }), names);
  const after = call('analyse', result.fileBase64, '{}');
  const autoChecks = ['timing', 'reduce-motion', 'soft-background', 'plain-backgrounds', 'dyslexia-font', 'no-capitals', 'bold-emphasis', 'left-aligned', 'headings-lists', 'line-spacing', 'larger-text', 'slide-titles', 'reading-order', 'language', 'text-contrast', 'non-text-contrast', 'slide-numbers'];
  const left = after.items.filter((i) => autoChecks.includes(i.checkId));
  assert.deepEqual(left.map((i) => i.id), []);
});

test('automatic titles and alt text stay marked as needing review', () => {
  const options = { altText: { 's2:2': { text: 'Yellow circle on a blue background', decorative: false, reviewed: false } } };
  const result = call('apply', deck, JSON.stringify(options), names);
  const status = Object.fromEntries(result.items.map((i) => [i.id, i.status]));
  assert.equal(status['slide-titles:2'], 'needs-review');
  assert.equal(status['alt-text:2'], 'needs-review');
  assert.match(result.reportHtml, /Still needs your review/);
  const confirmed = call('apply', deck, JSON.stringify({ ...options, altText: { 's2:2': { ...options.altText['s2:2'], reviewed: true } }, titles: { 2: { text: 'Key points', reviewed: true } } }), names);
  const status2 = Object.fromEntries(confirmed.items.map((i) => [i.id, i.status]));
  assert.equal(status2['alt-text:2'], 'fixed');
  assert.equal(status2['slide-titles:2'], 'fixed');
});

test('alt text and decorative flags are written to the file', () => {
  const options = { altText: { 's2:2': { text: 'Yellow circle', decorative: false, reviewed: true }, 's4:5': { text: '', decorative: true, reviewed: true } } };
  const result = call('apply', deck, JSON.stringify(options), names);
  const images = call('analyse', result.fileBase64, '{}').images;
  assert.equal(images.find((i) => i.key === 's2:2').altText, 'Yellow circle');
  assert.equal(images.find((i) => i.key === 's4:5').decorative, true);
});

test('switched-off and undone changes are left alone and reported', () => {
  const options = { enabled: { 'dyslexia-font': false }, excluded: ['no-capitals:1'] };
  const result = call('apply', deck, JSON.stringify(options), names);
  const status = Object.fromEntries(result.items.map((i) => [i.id, i.status]));
  assert.equal(status['dyslexia-font:0'], 'off');
  assert.equal(status['no-capitals:1'], 'excluded');
  const after = call('analyse', result.fileBase64, '{}');
  assert.ok(after.items.some((i) => i.id === 'no-capitals:1'));
  assert.match(result.reportHtml, /Checks turned off \(3\)/);
});

test('files that are not presentations give a clear error', () => {
  assert.throws(() => call('analyse', Buffer.from('not a zip').toString('base64'), '{}'), /not-zip/);
});

test('media returns image bytes for alt text suggestions', () => {
  const out = call('media', deck, JSON.stringify(['ppt/media/image1.png']));
  const png = Buffer.from(out['ppt/media/image1.png'], 'base64');
  assert.equal(png.subarray(1, 4).toString(), 'PNG');
});

test('single slide copies keep only that slide and its number', () => {
  const full = call('analyse', deck, '{}');
  const third = call('slide', deck, 3);
  const result = call('analyse', third, '{}');
  assert.equal(result.slideCount, 1);
  assert.ok(full.slideCount >= 3);
  const files = unzipSync(Buffer.from(third, 'base64'));
  const pres = strFromU8(files['ppt/presentation.xml']);
  assert.match(pres, /firstSlideNum="3"/);
  assert.equal((pres.match(/<p:sldId /g) ?? []).length, 1);
  assert.throws(() => call('slide', deck, 99), /no slide 99/);
});
