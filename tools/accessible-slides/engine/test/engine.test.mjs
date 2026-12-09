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

test('text that would not fit when larger keeps its size, gets a comment, and is listed on a review slide', () => {
  const y = SLIDE_HEIGHT - 400000;
  const caption = `<p:sp><p:nvSpPr><p:cNvPr id="92" name="Caption"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" idx="7"/></p:nvPr></p:nvSpPr><p:spPr>${xfrm(400000, y, 4000000, 400000)}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-GB" sz="1200"/><a:t>Source: survey, 2026</a:t></a:r></a:p></p:txBody></p:sp>`;
  const result = call('apply', deckWith(5, caption), JSON.stringify({ commentDate: '2026-12-09T10:00:00.000' }), names);
  assert.equal(result.slidesAddedAtStart, 1);
  assert.deepEqual(result.commentedSlides, [5]);
  const files = unzipSync(Buffer.from(result.fileBase64, 'base64'));
  const slide = strFromU8(files['ppt/slides/slide5.xml']);
  const shape = slide.slice(slide.indexOf('name="Caption"'));
  const off = shape.match(/<a:off x="\d+" y="(\d+)"\/><a:ext cx="\d+" cy="(\d+)"\/>/);
  assert.ok(Number(off[1]) + Number(off[2]) <= SLIDE_HEIGHT, 'caption stays on the slide');
  assert.match(shape, /sz="1200"/, 'caption keeps its original size');
  const rels = strFromU8(files['ppt/slides/_rels/slide5.xml.rels']);
  const commentPath = rels.match(/Target="\.\.\/comments\/(comment\d+\.xml)"/)[1];
  assert.match(strFromU8(files[`ppt/comments/${commentPath}`]), /split this content over two or more slides/);
  assert.match(strFromU8(files['ppt/commentAuthors.xml']), /name="Accessible Slides"/);
  // The review slide comes first and names the slide by its new number (6).
  const analysed = call('analyse', result.fileBase64, '{}');
  assert.equal(analysed.slideCount, 6);
  const copy = unzipSync(Buffer.from(call('slide', result.fileBase64, 1), 'base64'));
  const first = strFromU8(copy[Object.keys(copy).find((k) => /^ppt\/slides\/slide\d+\.xml$/.test(k))]);
  assert.match(first, /Slides to review/);
  assert.match(first, /Slide 6 has a comment/);
});

test('text over shapes whose position is unknown is left alone rather than guessed', () => {
  const group = `<p:grpSp><p:nvGrpSpPr><p:cNvPr id="93" name="Group"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/><p:sp><p:nvSpPr><p:cNvPr id="94" name="Purple"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="300660"/></a:solidFill></p:spPr></p:sp></p:grpSp>`;
  const text = `<p:sp><p:nvSpPr><p:cNvPr id="95" name="Pink subtitle"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm(400000, 3000000, 8000000, 600000)}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-GB" sz="1400"><a:solidFill><a:srgbClr val="E040FB"/></a:solidFill></a:rPr><a:t>Dr Example</a:t></a:r></a:p></p:txBody></p:sp>`;
  const result = call('apply', deckWith(5, group + text), '{}', names);
  const slide = strFromU8(unzipSync(Buffer.from(result.fileBase64, 'base64'))['ppt/slides/slide5.xml']);
  assert.match(slide.slice(slide.indexOf('Pink subtitle')), /<a:srgbClr val="E040FB"\/>/);
});

test('titles added above the slide are 8 pt, so they never spill onto it', () => {
  const result = call('apply', deck, '{}', names);
  const files = unzipSync(Buffer.from(result.fileBase64, 'base64'));
  const added = Object.keys(files)
    .filter((k) => /^ppt\/slides\/slide\d+\.xml$/.test(k))
    .map((k) => strFromU8(files[k]))
    .flatMap((xml) => xml.split('<p:sp>').filter((sp) => /<a:off x="0" y="-\d+"\/>/.test(sp)));
  assert.ok(added.length > 0, 'the test deck gets at least one added title');
  for (const sp of added) {
    assert.match(sp, /anchor="b"/);
    const sizes = [...sp.matchAll(/sz="(\d+)"/g)].map((m) => Number(m[1]));
    assert.ok(sizes.length && sizes.every((s) => s === 800), `sizes ${sizes}`);
  }
});

test('a bare web address is not used as a slide title', () => {
  const link = `<p:sp><p:nvSpPr><p:cNvPr id="96" name="Link"/><p:cNvSpPr/><p:nvPr><p:ph idx="1"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>http://www.example.org/2016/feb/02/some-long-article-name</a:t></a:r></a:p></p:txBody></p:sp>`;
  const files = unzipSync(fixture('problem-deck.pptx'));
  const name = 'ppt/slides/slide2.xml';
  // Put the link first so it is the first body text on a slide without a title.
  files[name] = strToU8(strFromU8(files[name]).replace('<p:grpSpPr/>', `<p:grpSpPr/>${link}`));
  const result = call('analyse', Buffer.from(zipSync(files)).toString('base64'), '{}');
  assert.equal(result.titles.find((t) => t.slide === 2).suggestion, 'Link to example.org');
});
