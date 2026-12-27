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

test('the catalogue lists 16 WCAG checks and 24 neurodivergent changes', () => {
  const { checks } = call('catalogue');
  assert.equal(checks.filter((c) => c.standard === 'wcag').length, 16);
  assert.equal(checks.filter((c) => c.standard === 'neurodivergent').length, 24);
  assert.equal(checks.filter((c) => !c.defaultOn).map((c) => c.id).join(), 'busy-slides,slide-numbers,calm-colours,overview-slide');
  assert.equal(checks.filter((c) => !c.automatic).map((c) => c.id).join(), 'calm-colours,reading-level,overview-slide,speaker-notes');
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

test('with no one to check them (Shortcuts), unchecked alt text and titles become comments, not file content', () => {
  const options = {
    suggestAsComments: true,
    commentDate: '2026-12-23T10:00:00.000',
    altText: { 's2:2': { text: 'Yellow circle on a blue background', decorative: false, reviewed: false } },
    titles: { 2: { text: 'Key points', reviewed: false } },
  };
  const result = call('apply', deck, JSON.stringify(options), names);
  const status = Object.fromEntries(result.items.map((i) => [i.id, i.status]));
  assert.equal(status['alt-text:2'], 'flag');
  assert.equal(status['slide-titles:2'], 'flag');
  const after = call('analyse', result.fileBase64, '{}');
  assert.equal(after.images.find((i) => i.key === 's2:2').altText, '', 'no unchecked alt text in the file');
  assert.ok(after.items.some((i) => i.id === 'slide-titles:2'), 'slide 2 still has no title');
  const files = unzipSync(Buffer.from(result.fileBase64, 'base64'));
  const comments = Object.keys(files).filter((k) => /^ppt\/comments\/comment\d+\.xml$/.test(k)).map((k) => strFromU8(files[k])).join('\n');
  assert.match(comments, /Suggested alt text for the image .*not yet checked: “Yellow circle on a blue background”/);
  assert.match(comments, /Suggested title, not yet checked: “Key points”/);
  // Checked answers are still written.
  const checked = call('apply', deck, JSON.stringify({ ...options, altText: { 's2:2': { ...options.altText['s2:2'], reviewed: true } } }), names);
  assert.equal(call('analyse', checked.fileBase64, '{}').images.find((i) => i.key === 's2:2').altText, 'Yellow circle on a blue background');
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
  assert.match(result.reportHtml, /Checks turned off \(5\)/);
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
  assert.match(strFromU8(files['ppt/commentAuthors.xml']), /name="EverySlide"/);
  // The review slide comes first and names the slide by its new number (6).
  const analysed = call('analyse', result.fileBase64, '{}');
  assert.equal(analysed.slideCount, 6);
  const copy = unzipSync(Buffer.from(call('slide', result.fileBase64, 1), 'base64'));
  const first = strFromU8(copy[Object.keys(copy).find((k) => /^ppt\/slides\/slide\d+\.xml$/.test(k))]);
  assert.match(first, /Slides to review/);
  assert.match(first, /Slide 6 has a comment/);
});

test('decks saved under the old name, Accessible Slides, are not numbered or credited twice', () => {
  const y = SLIDE_HEIGHT - 400000;
  const caption = `<p:sp><p:nvSpPr><p:cNvPr id="92" name="Caption"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" idx="7"/></p:nvPr></p:nvSpPr><p:spPr>${xfrm(400000, y, 4000000, 400000)}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-GB" sz="1200"/><a:t>Source: survey, 2026</a:t></a:r></a:p></p:txBody></p:sp>`;
  const options = JSON.stringify({ enabled: { 'slide-numbers': true }, commentDate: '2026-12-09T10:00:00.000' });
  const first = unzipSync(Buffer.from(call('apply', deckWith(5, caption), options, names).fileBase64, 'base64'));
  // Make the saved deck look as the app wrote it before the rename.
  for (const [path, bytes] of Object.entries(first)) {
    if (/^ppt\/(slides\/slide\d+|commentAuthors)\.xml$/.test(path)) {
      first[path] = strToU8(strFromU8(bytes).replaceAll('Slide number (EverySlide)', 'Slide number (Accessible Slides)').replaceAll('name="EverySlide"', 'name="Accessible Slides"'));
    }
  }
  const again = unzipSync(Buffer.from(call('apply', Buffer.from(zipSync(first)).toString('base64'), options, names).fileBase64, 'base64'));
  for (const [path, bytes] of Object.entries(again)) {
    if (!/^ppt\/slides\/slide\d+\.xml$/.test(path)) continue;
    const xml = strFromU8(bytes);
    const count = (xml.match(/name="Slide number \((EverySlide|Accessible Slides)\)"/g) ?? []).length;
    assert.ok(count <= 1, `${path} has ${count} slide numbers`);
  }
  const authors = strFromU8(again['ppt/commentAuthors.xml']);
  assert.equal((authors.match(/<p:cmAuthor /g) ?? []).length, 1);
  assert.match(authors, /name="EverySlide"/);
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
    // Quick Look draws the line just below its box, so the box is clear of the slide.
    const [, y, cy] = /<a:off x="0" y="(-\d+)"\/><a:ext cx="\d+" cy="(\d+)"/.exec(sp).map(Number);
    assert.ok(y + cy <= -500000, `ends at ${y + cy}`);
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

const textBox = (id, name, x, y, cx, cy, text, sz = 2800) =>
  `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm(x, y, cx, cy)}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-GB" sz="${sz}"/><a:t>${text}</a:t></a:r></a:p></p:txBody></p:sp>`;
const footer = (id, type, x, text) =>
  `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Footer ${id}"/><p:cNvSpPr/><p:nvPr><p:ph type="${type}" idx="${id}"/></p:nvPr></p:nvSpPr><p:spPr>${xfrm(x, 6300000, 2000000, 400000)}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-GB" sz="1200"/><a:t>${text}</a:t></a:r></a:p></p:txBody></p:sp>`;
const order = (xml, names) => names.map((n) => xml.indexOf(n)).every((pos, i, all) => pos > -1 && (i === 0 || pos > all[i - 1]));

test('reading order: content top to bottom, footers last, overlapping shapes keep their order', () => {
  const files = unzipSync(fixture('problem-deck.pptx'));
  const name = 'ppt/slides/slide5.xml';
  const shapesXml =
    footer(70, 'sldNum', 9000000, '5') +
    textBox(71, 'Lower box', 400000, 4000000, 5000000, 800000, 'Second point') +
    textBox(72, 'Upper box', 400000, 1800000, 5000000, 800000, 'First point') +
    // A filled panel and text on top of it: the text must stay above the panel.
    `<p:sp><p:nvSpPr><p:cNvPr id="73" name="Panel"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm(6500000, 5000000, 5000000, 1000000)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="EEEEEE"/></a:solidFill></p:spPr></p:sp>` +
    textBox(74, 'On panel', 6600000, 1500000, 4800000, 4400000, 'Tall note');
  files[name] = strToU8(strFromU8(files[name]).replace('<p:grpSpPr/>', `<p:grpSpPr/>${shapesXml}`));
  const result = call('apply', Buffer.from(zipSync(files)).toString('base64'), '{}', names);
  const slide = strFromU8(unzipSync(Buffer.from(result.fileBase64, 'base64'))[name]);
  assert.ok(order(slide, ['Upper box', 'Lower box', 'Footer 70']), 'upper, lower, then footer');
  assert.ok(order(slide, ['Panel', 'On panel']), 'text stays in front of the panel it overlaps');
  assert.ok(result.items.some((i) => i.id === 'reading-order:5'));
});

test('table header rows are turned on when the first row is filled, and flagged when it is not', () => {
  const table = (id, firstRow) =>
    `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${id}" name="Table ${id}"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x="400000" y="1800000"/><a:ext cx="6000000" cy="1200000"/></p:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr/><a:tblGrid><a:gridCol w="3000000"/><a:gridCol w="3000000"/></a:tblGrid>` +
    `<a:tr h="600000">${firstRow.map((t) => `<a:tc><a:txBody><a:bodyPr/><a:lstStyle/><a:p>${t ? `<a:r><a:rPr lang="en-GB" sz="2400"/><a:t>${t}</a:t></a:r>` : ''}</a:p></a:txBody><a:tcPr/></a:tc>`).join('')}</a:tr>` +
    `<a:tr h="600000"><a:tc><a:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-GB" sz="2400"/><a:t>a</a:t></a:r></a:p></a:txBody><a:tcPr/></a:tc><a:tc><a:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-GB" sz="2400"/><a:t>b</a:t></a:r></a:p></a:txBody><a:tcPr/></a:tc></a:tr></a:tbl></a:graphicData></a:graphic></p:graphicFrame>`;
  const filled = call('apply', deckWith(5, table(80, ['Name', 'Score'])), '{}', names);
  const slide = strFromU8(unzipSync(Buffer.from(filled.fileBase64, 'base64'))['ppt/slides/slide5.xml']);
  assert.match(slide, /<a:tblPr firstRow="1"\/>/);
  assert.equal(filled.items.find((i) => i.id === 'table-headers:5').status, 'fixed');
  const gap = call('apply', deckWith(5, table(81, ['', 'Score'])), '{}', names);
  assert.equal(gap.items.find((i) => i.id === 'table-headers:5').status, 'flag');
});

test('small text in tables and footers is reported but not enlarged', () => {
  const result = call('apply', deckWith(5, footer(75, 'ftr', 3000000, 'Course name')), '{}', names);
  const item = result.items.find((i) => i.id === 'larger-text:5');
  assert.ok(item, 'small footer text is reported');
  assert.match(item.detail, /Footer text is as small as 12 pt/);
  const slide = strFromU8(unzipSync(Buffer.from(result.fileBase64, 'base64'))['ppt/slides/slide5.xml']);
  assert.match(slide.slice(slide.indexOf('Footer 75')), /sz="1200"/);
});

test('text with no language takes the language of the deck, and nothing already marked is changed', () => {
  const result = call('apply', deck, JSON.stringify({ enabled: { 'slide-numbers': true } }), names);
  // The test deck's text has no language of its own; its default text style is en-US.
  const tags = ['en-US', 'en-GB'];
  assert.equal(result.items.find((i) => i.id === 'language:1').status, 'fixed');
  const slide1 = strFromU8(unzipSync(Buffer.from(result.fileBase64, 'base64'))['ppt/slides/slide1.xml']);
  assert.deepEqual([...new Set([...slide1.matchAll(/lang="([^"]+)"/g)].map((m) => m[1]))], tags);
  // Slide numbers are English words, so they are marked as English.
  assert.match(slide1, /<a:rPr lang="en-GB"[^>]*>(?:(?!<\/a:r>).)*<a:t>Slide 1 of 5<\/a:t>/);
});

test('a mixed-language deck keeps its languages, and unclear text is left for review', () => {
  const run = (lang, text) => `<a:r><a:rPr${lang ? ` lang="${lang}"` : ''} sz="2800"/><a:t>${text}</a:t></a:r>`;
  const box = (id, paragraphs) => `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Box ${id}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm(400000, 400000 + id * 10000, 6000000, 600000)}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/>${paragraphs.map((p) => `<a:p>${p}</a:p>`).join('')}</p:txBody></p:sp>`;
  const shapes = box(96, [run('zh-TW', '無障礙簡報') + run('', '指南')]) + box(97, [run('cy-GB', 'Sleidiau hygyrch')]) + box(98, [run('', 'Untagged')]);
  const result = call('apply', deckWith(5, shapes), '{}', names);
  const slide5 = strFromU8(unzipSync(Buffer.from(result.fileBase64, 'base64'))['ppt/slides/slide5.xml']);
  assert.match(slide5, /<a:rPr sz="2800" lang="zh-TW"\/><a:t>指南<\/a:t>/, 'takes the language of its paragraph');
  assert.match(slide5, /<a:rPr lang="cy-GB" sz="2800"\/><a:t>Sleidiau hygyrch/, 'Welsh is kept');
  assert.match(slide5, /<a:rPr sz="2800"\/><a:t>Untagged<\/a:t>/, 'no language is guessed for a mixed slide');
  const item = result.items.find((i) => i.id === 'language:5');
  assert.equal(item.severity, 'review');
  assert.match(item.detail, /Set the language yourself/);
});

// --- Regression tests for the code review of 10 December 2026 ----------------

const slideXml = (result, n = 5) => strFromU8(unzipSync(Buffer.from(result.fileBase64, 'base64'))[`ppt/slides/slide${n}.xml`]);
const cell = (text, fill) =>
  `<a:tc><a:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-GB" sz="2400">${fill ? '<a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>' : ''}</a:rPr><a:t>${text}</a:t></a:r></a:p></a:txBody><a:tcPr>${fill ? `<a:solidFill><a:srgbClr val="${fill}"/></a:solidFill>` : ''}</a:tcPr></a:tc>`;
const tableOf = (id, rows) =>
  `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${id}" name="Table ${id}"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x="400000" y="1800000"/><a:ext cx="6000000" cy="1200000"/></p:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr firstRow="1"><a:tableStyleId>{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}</a:tableStyleId></a:tblPr><a:tblGrid><a:gridCol w="3000000"/><a:gridCol w="3000000"/></a:tblGrid>` +
  rows.map((r) => `<a:tr h="600000">${r.join('')}</a:tr>`).join('') +
  `</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`;

test('white text on dark table cells is measured against the cell, and table cells keep their line spacing', () => {
  const table = tableOf(100, [[cell('Name', '1F3864'), cell('Score', '1F3864')], [cell('Ann'), cell('3')]]);
  const result = call('apply', deckWith(5, table), '{}', names);
  const slide = slideXml(result);
  const header = slide.slice(slide.indexOf('Table 100'));
  assert.equal([...header.matchAll(/<a:srgbClr val="FFFFFF"\/><\/a:solidFill><\/a:rPr><a:t>(Name|Score)</g)].length, 2, 'header text stays white');
  // The second row takes its fill from the table style, which is not read.
  const item = result.items.find((i) => i.id === 'text-contrast:5');
  assert.deepEqual([item.status, item.count, item.changed], ['flag', 2, 0]);
  assert.doesNotMatch(header.slice(0, header.indexOf('</p:graphicFrame>')), /<a:lnSpc>/, 'no line spacing added in the table');
});

test('a title on a coloured banner is not moved behind the banner', () => {
  const banner = `<p:sp><p:nvSpPr><p:cNvPr id="101" name="Banner 101"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm(0, 0, 12191695, 1400000)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="1F3864"/></a:solidFill></p:spPr></p:sp>`;
  const title = `<p:sp><p:nvSpPr><p:cNvPr id="102" name="Title on banner"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr>${xfrm(500000, 200000, 11000000, 1000000)}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-GB" sz="4000"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:rPr><a:t>Results</a:t></a:r></a:p></p:txBody></p:sp>`;
  const files = unzipSync(fixture('problem-deck.pptx'));
  const name = 'ppt/slides/slide2.xml';
  files[name] = strToU8(strFromU8(files[name]).replace('<p:grpSpPr/>', `<p:grpSpPr/>${banner}${title}`));
  const result = call('apply', Buffer.from(zipSync(files)).toString('base64'), '{}', names);
  const slide = slideXml(result, 2);
  assert.ok(order(slide, ['Banner 101', 'Title on banner']), 'the banner stays behind the title');
  assert.match(slide.slice(slide.indexOf('Title on banner')), /<a:srgbClr val="FFFFFF"\/>/, 'the title stays white');
});

test('small text in a group is reported but not enlarged, because its room cannot be checked', () => {
  const words = 'word '.repeat(60).trim();
  const group = `<p:grpSp><p:nvGrpSpPr><p:cNvPr id="103" name="Group 103"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="5000000"/><a:ext cx="4000000" cy="800000"/><a:chOff x="0" y="5000000"/><a:chExt cx="4000000" cy="800000"/></a:xfrm></p:grpSpPr>` +
    `<p:sp><p:nvSpPr><p:cNvPr id="104" name="Grouped text"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm(0, 5000000, 4000000, 800000)}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-GB" sz="1200"/><a:t>${words}</a:t></a:r></a:p></p:txBody></p:sp></p:grpSp>`;
  const result = call('apply', deckWith(5, group), '{}', names);
  const shape = slideXml(result).slice(slideXml(result).indexOf('Grouped text'));
  assert.match(shape, /sz="1200"/, 'grouped text keeps its size');
  assert.doesNotMatch(shape.slice(0, shape.indexOf('</p:sp>')), /<a:lnSpc>/, 'grouped text keeps its line spacing');
  assert.match(result.items.find((i) => i.id === 'larger-text:5').detail, /Text in a group/);
});

test('typed bullets split over runs are removed once, and a lone dash line is not a list', () => {
  const box = `<p:sp><p:nvSpPr><p:cNvPr id="105" name="Bullets 105"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm(400000, 1500000, 8000000, 3000000)}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/>` +
    `<a:p><a:r><a:rPr lang="en-GB" sz="2400"/><a:t>•</a:t></a:r><a:r><a:rPr lang="en-GB" sz="2400"/><a:t> Point one</a:t></a:r></a:p>` +
    `<a:p><a:r><a:rPr lang="en-GB" sz="2400"/><a:t>– Albert Einstein</a:t></a:r></a:p></p:txBody></p:sp>`;
  const result = call('apply', deckWith(5, box), '{}', names);
  const shape = slideXml(result).slice(slideXml(result).indexOf('Bullets 105'));
  const paras = [...shape.slice(0, shape.indexOf('</p:sp>')).matchAll(/<a:p>(.*?)<\/a:p>/g)].map((m) => m[1]);
  assert.match(paras[0], /buChar/);
  assert.equal([...paras[0].matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => m[1]).join(''), 'Point one');
  assert.doesNotMatch(paras[1], /buChar/);
  assert.match(paras[1], /– Albert Einstein/);
});

test('text in capitals keeps likely acronyms and waits for review', () => {
  const box = textBox(106, 'Caps 106', 400000, 1500000, 11000000, 1500000, 'NHS AND UK DATA UNDER GDPR');
  const result = call('apply', deckWith(5, box), '{}', names);
  assert.match(slideXml(result), /<a:t>NHS and uk data under GDPR<\/a:t>/);
  assert.equal(result.items.find((i) => i.id === 'no-capitals:5').status, 'needs-review');
  const kept = call('apply', deckWith(5, box), JSON.stringify({ reviewed: ['no-capitals:5'] }), names);
  assert.equal(kept.items.find((i) => i.id === 'no-capitals:5').status, 'fixed');
});

test('the overflow comment names the chosen minimum size, and the report uses the copy\'s slide numbers', () => {
  const caption = `<p:sp><p:nvSpPr><p:cNvPr id="107" name="Caption 107"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" idx="7"/></p:nvPr></p:nvSpPr><p:spPr>${xfrm(400000, SLIDE_HEIGHT - 300000, 3000000, 300000)}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-GB" sz="1000"/><a:t>Source: survey of staff, 2026, all sites</a:t></a:r></a:p></p:txBody></p:sp>`;
  const result = call('apply', deckWith(5, caption), JSON.stringify({ settings: { minimumPointSize: 18 } }), names);
  assert.equal(result.slidesAddedAtStart, 1);
  const files = unzipSync(Buffer.from(result.fileBase64, 'base64'));
  const comment = Object.keys(files).filter((k) => /^ppt\/comments\/comment\d+\.xml$/.test(k)).map((k) => strFromU8(files[k])).join('');
  assert.match(comment, /because at 18 pt it would not fit/);
  assert.match(result.reportHtml, /6 slides/);
  assert.match(result.reportHtml, /Slide 6: Larger text/, 'original slide 5 is slide 6 in the copy');
  assert.doesNotMatch(result.reportHtml, /Slide 5: Larger text/);
});

test('fonts named in the slide master and layouts are replaced, so every slide changes', () => {
  // Regression: a deck whose master text styles named American Typewriter
  // kept that font on every slide, because only the theme and the slides
  // themselves were changed.
  const files = unzipSync(fixture('problem-deck.pptx'));
  const master = 'ppt/slideMasters/slideMaster1.xml';
  files[master] = strToU8(strFromU8(files[master]).replace(/<a:latin typeface="\+m[jn]-lt"\/>/g, '<a:latin typeface="American Typewriter"/>'));
  const layout = 'ppt/slideLayouts/slideLayout2.xml';
  files[layout] = strToU8(strFromU8(files[layout]).replace('<a:lstStyle/>', '<a:lstStyle><a:lvl1pPr><a:defRPr><a:latin typeface="Courier New"/></a:defRPr></a:lvl1pPr></a:lstStyle>'));
  const input = Buffer.from(zipSync(files)).toString('base64');
  const found = call('analyse', input, '{}').items.find((i) => i.id === 'dyslexia-font:0');
  assert.match(found.detail, /American Typewriter/);
  const out = unzipSync(Buffer.from(call('apply', input, '{}', names).fileBase64, 'base64'));
  for (const part of Object.keys(out).filter((k) => /^ppt\/(slideMasters|slideLayouts|slides)\/[^/]+\.xml$/.test(k))) {
    assert.doesNotMatch(strFromU8(out[part]), /American Typewriter|Courier New/, part);
  }
  assert.match(strFromU8(out[master]), /<a:latin typeface="Atkinson Hyperlegible Next"\/>/);
});

test('text that only needs more line spacing keeps its size, and the comment says it is the line spacing', () => {
  // 32 pt text that fills a box at the bottom of the slide: 1.5 line spacing
  // would push it off, and nothing was enlarged.
  // One paragraph with line breaks, so there is no level 1 bullet to move
  // onto a new slide.
  const lines = `<a:p>${Array.from({ length: 3 }, (_, n) => `<a:r><a:rPr lang="en-GB" sz="3200"/><a:t>Line ${n + 1} of the closing note</a:t></a:r>`).join('<a:br><a:rPr lang="en-GB" sz="3200"/></a:br>')}</a:p>`;
  const note = `<p:sp><p:nvSpPr><p:cNvPr id="93" name="Closing note"/><p:cNvSpPr/><p:nvPr><p:ph type="body" idx="8"/></p:nvPr></p:nvSpPr><p:spPr>${xfrm(400000, SLIDE_HEIGHT - 1700000, 11000000, 1700000)}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/>${lines}</p:txBody></p:sp>`;
  const result = call('apply', deckWith(5, note), JSON.stringify({ commentDate: '2026-12-10T10:00:00.000' }), names);
  const files = unzipSync(Buffer.from(result.fileBase64, 'base64'));
  const shape = strFromU8(files['ppt/slides/slide5.xml']).split('name="Closing note"')[1];
  assert.match(shape, /sz="3200"/);
  const rels = strFromU8(files['ppt/slides/_rels/slide5.xml.rels']);
  const comment = strFromU8(files[`ppt/comments/${rels.match(/Target="\.\.\/comments\/(comment\d+\.xml)"/)[1]}`]);
  assert.match(comment, /keeps its original line spacing/);
  assert.doesNotMatch(comment, /left at its original size/);
});

test('analysis lists each slide’s paragraphs for the Mac’s on-device features', () => {
  const result = call('analyse', deck, '{}');
  assert.equal(result.slides.length, 5);
  assert.ok(result.slides.every((s) => Array.isArray(s.paragraphs)));
  assert.ok(result.slides.some((s) => s.paragraphs.length > 0));
  // Each slide's title and the language the deck gives it, for alt text and title suggestions.
  assert.equal(result.slides[0].title, 'RESEARCH METHODS: INTERVIEWS');
  assert.equal(result.slides[1].title, '');
  assert.ok(result.slides.every((s) => s.lang === 'en-US'));
  const untagged = call('analyse', untaggedDeck(), '{}');
  assert.ok(untagged.slides.every((s) => s.lang === ''), 'no language is made up');
});

/** The test deck with every language tag removed, so nothing in it says which language it is. */
function untaggedDeck() {
  const files = unzipSync(fixture('problem-deck.pptx'));
  for (const name of Object.keys(files)) {
    if (!name.endsWith('.xml')) continue;
    files[name] = strToU8(strFromU8(files[name]).replace(/\s(?:lang|altLang)="[^"]*"/g, ''));
  }
  return Buffer.from(zipSync(files)).toString('base64');
}

test('a detected language fills only untagged text, and stays marked for review', () => {
  const bare = untaggedDeck();
  const without = call('analyse', bare, '{}').items.find((i) => i.id === 'language:1');
  assert.ok(without, 'expected a language item on slide 1');
  assert.match(without.detail, /no language/);
  const withHint = call('apply', bare, JSON.stringify({ languageHints: { 1: 'fr-FR' } }), names);
  const item = withHint.items.find((i) => i.id === 'language:1');
  assert.match(item.detail, /detected from the slide’s text \(fr-FR\)/);
  assert.equal(item.severity, 'review');
  const slide1 = strFromU8(unzipSync(Buffer.from(withHint.fileBase64, 'base64'))['ppt/slides/slide1.xml']);
  assert.match(slide1, /lang="fr-FR"/);
});

test('alt text that repeats words on the slide is listed for review, not changed', () => {
  const files = unzipSync(fixture('problem-deck.pptx'));
  const name = Object.keys(files).find((n) => /slides\/slide\d+\.xml$/.test(n) && /<p:pic>/.test(strFromU8(files[n])) && /<a:t>[^<]{12,}<\/a:t>/.test(strFromU8(files[n])));
  assert.ok(name, 'expected a slide with a picture and text');
  let xml = strFromU8(files[name]);
  const words = xml.match(/<a:t>([^<]{12,})<\/a:t>/)[1].trim();
  xml = xml.replace(/(<p:pic>[\s\S]*?<p:cNvPr\b[^>]*?)\sdescr="[^"]*"/, '$1').replace(/(<p:pic>[\s\S]*?<p:cNvPr\b)/, `$1 descr="${words}"`);
  files[name] = strToU8(xml);
  const changed = Buffer.from(zipSync(files)).toString('base64');
  const number = Number(name.match(/slide(\d+)\.xml/)[1]);
  const item = call('analyse', changed, '{}').items.find((i) => i.id === `alt-text:${number}`);
  assert.ok(item, 'expected an alt text item');
  assert.match(item.detail, /repeats words already on the slide/);
});
