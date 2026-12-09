// SPDX-License-Identifier: GPL-3.0-or-later
// Runs the built engine (dist/engine.js) in a bare context, as the Mac app
// does, against a deck with known problems. Run with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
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
  // Parts only the other slides used are left out, so the copy stays small.
  assert.ok(!files['ppt/slides/slide1.xml'] && !files['ppt/slides/slide2.xml']);
  assert.ok(files['ppt/slides/slide3.xml']);
  assert.ok(!strFromU8(files['[Content_Types].xml']).includes('/ppt/slides/slide1.xml'));
  assert.throws(() => call('slide', deck, 99), /no slide 99/);
});

/** The test deck with extra shapes added to the top of one slide. */
function deckWith(slide, shapesXml) {
  const files = unzipSync(fixture('problem-deck.pptx'));
  const name = `ppt/slides/slide${slide}.xml`;
  files[name] = strToU8(strFromU8(files[name]).replace('</p:spTree>', `${shapesXml}</p:spTree>`));
  return Buffer.from(zipSync(files)).toString('base64');
}
const SLIDE_HEIGHT = 6858000;
const xfrm = (x, y, cx, cy) => `<a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>`;

test('text on a dark band is measured against the band, not the slide background', () => {
  const band = `<p:sp><p:nvSpPr><p:cNvPr id="90" name="Band"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm(0, 0, 12191695, 1500000)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="000000"/></a:solidFill></p:spPr></p:sp>`;
  const text = `<p:sp><p:nvSpPr><p:cNvPr id="91" name="Heading on band"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm(400000, 300000, 8000000, 900000)}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-GB" sz="3200"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:rPr><a:t>White text on black</a:t></a:r></a:p></p:txBody></p:sp>`;
  const input = deckWith(5, band + text);
  const result = call('apply', input, '{}', names);
  const slide = strFromU8(unzipSync(Buffer.from(result.fileBase64, 'base64'))['ppt/slides/slide5.xml']);
  const run = slide.slice(slide.indexOf('Heading on band'));
  assert.match(run, /<a:srgbClr val="FFFFFF"\/>/);
  assert.ok(!result.items.some((i) => i.id === 'text-contrast:5'));
});

test('enlarged text never runs off the bottom of the slide', () => {
  const y = SLIDE_HEIGHT - 400000;
  const caption = `<p:sp><p:nvSpPr><p:cNvPr id="92" name="Caption"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" idx="7"/></p:nvPr></p:nvSpPr><p:spPr>${xfrm(400000, y, 4000000, 400000)}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-GB" sz="1200"/><a:t>Source: survey, 2026</a:t></a:r></a:p></p:txBody></p:sp>`;
  const result = call('apply', deckWith(5, caption), '{}', names);
  const slide = strFromU8(unzipSync(Buffer.from(result.fileBase64, 'base64'))['ppt/slides/slide5.xml']);
  const shape = slide.slice(slide.indexOf('name="Caption"'));
  const off = shape.match(/<a:off x="\d+" y="(\d+)"\/><a:ext cx="\d+" cy="(\d+)"\/>/);
  assert.ok(off, 'caption keeps a position');
  assert.ok(Number(off[1]) + Number(off[2]) <= SLIDE_HEIGHT, 'caption stays on the slide');
  const size = Number(shape.match(/sz="(\d+)"/)[1]);
  assert.ok(size < 2400, 'text is kept smaller so it fits');
});
