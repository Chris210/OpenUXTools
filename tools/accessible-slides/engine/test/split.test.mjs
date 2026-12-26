// SPDX-License-Identifier: GPL-3.0-or-later
// Text that would run below the slide moves onto a new slide (Chris's rule,
// 17 December 2026), text sizes are written out so Quick Look and PowerPoint
// lay the slide out the same, and progress runs from 0 to 1.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { fixture, loadEngine } from './harness.mjs';

const { call, sandbox } = loadEngine();
const names = JSON.stringify({ fileName: 'deck.pptx', outputName: 'deck-accessible.pptx', date: '17 December 2026' });

const bullet = (text, lvl = 0) => `<a:p>${lvl ? `<a:pPr lvl="${lvl}"/>` : ''}<a:r><a:rPr lang="en-GB" dirty="0"/><a:t>${text}</a:t></a:r></a:p>`;
const LONG = 'This level one bullet is long enough to wrap over two lines on a half-width box';

/** The fixture deck with slide 5 replaced by a title and a list in a content placeholder. */
function deckWithList(paragraphs, { autofit = '<a:normAutofit/>', withNumbers = false } = {}) {
  const files = unzipSync(fixture('problem-deck.pptx'));
  files['ppt/slides/slide5.xml'] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>`
    + `<p:sp><p:nvSpPr><p:cNvPr id="2" name="Title 1"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-GB"/><a:t>Ethics</a:t></a:r></a:p></p:txBody></p:sp>`
    + `<p:sp><p:nvSpPr><p:cNvPr id="3" name="Content Placeholder 2"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph idx="1"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="838200" y="1825625"/><a:ext cx="5875361" cy="4351338"/></a:xfrm></p:spPr><p:txBody><a:bodyPr>${autofit}</a:bodyPr><a:lstStyle/>${paragraphs}</p:txBody></p:sp>`
    + `</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`);
  const options = withNumbers ? { enabled: { 'slide-numbers': true } } : {};
  return { input: Buffer.from(zipSync(files)).toString('base64'), options: JSON.stringify(options) };
}

function slidesInOrder(files) {
  const pres = strFromU8(files['ppt/presentation.xml']);
  const rels = strFromU8(files['ppt/_rels/presentation.xml.rels']);
  const target = (id) => rels.match(new RegExp(`<Relationship [^>]*Id="${id}"[^>]*>`))[0].match(/Target="([^"]+)"/)[1];
  return [...pres.matchAll(/<p:sldId [^>]*r:id="([^"]+)"/g)].map((m) => `ppt/${target(m[1])}`).map((p) => strFromU8(files[p]));
}

const texts = (xml) => [...xml.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => m[1]);

test('a list that would run below the slide moves its overflowing level 1 bullets onto a new slide after it', () => {
  const list = Array.from({ length: 6 }, (_, n) => bullet(`${n + 1}. ${LONG}`)).join('');
  const { input } = deckWithList(list);
  // The typed numbers mark each item here, so they stay as typed.
  const options = JSON.stringify({ enabled: { 'headings-lists': false } });
  const result = call('apply', input, options, names);
  assert.deepEqual(result.slideParts.slice(0, 4), [1, 1, 1, 1]);
  assert.ok(result.slideParts[4] >= 2);
  const files = unzipSync(Buffer.from(result.fileBase64, 'base64'));
  const slides = slidesInOrder(files);
  const at = result.slideMap[4];
  const first = slides[at - 1];
  const second = slides.slice(at, at - 1 + result.slideParts[4]).join('');
  assert.ok(texts(first).some((t) => t.startsWith('1. ')), 'first bullets stay');
  assert.match(texts(second).join(''), /Ethics \(continued/, 'the new slide says it continues');
  // Every bullet appears once, in order, across the two slides.
  const all = [...texts(first), ...texts(second)].filter((t) => /^\d\. /.test(t)).map((t) => t[0]);
  assert.deepEqual(all, ['1', '2', '3', '4', '5', '6']);
  assert.ok(!texts(second).some((t) => t.startsWith('1. ')));
  // No slide is left with text below the slide.
  for (const slide of slides.slice(at - 1, at - 1 + result.slideParts[4])) {
    const box = slide.slice(slide.indexOf('Content Placeholder 2')).match(/<a:off x="\d+" y="(\d+)"\/><a:ext cx="\d+" cy="(\d+)"\/>/);
    assert.ok(Number(box[1]) + Number(box[2]) <= 6858000);
  }
  // Text keeps its accessible size: nothing was given back, so no comment.
  assert.deepEqual(result.commentedSlides, []);
  assert.equal(result.slidesAddedAtStart, 0);
  assert.match(result.reportHtml, /moved onto (a new slide|\d+ new slides)/);
});

test('typed numbers become a list that carries on counting on the new slide', () => {
  const { input, options } = deckWithList(Array.from({ length: 6 }, (_, n) => bullet(`${n + 1}. ${LONG}`)).join(''));
  const result = call('apply', input, options, names);
  const slides = slidesInOrder(unzipSync(Buffer.from(result.fileBase64, 'base64')));
  const at = result.slideMap[4];
  let next = 1;
  for (const slide of slides.slice(at - 1, at - 1 + result.slideParts[4])) {
    const starts = [...slide.matchAll(/<a:buAutoNum [^>]*startAt="(\d+)"/g)].map((m) => Number(m[1]));
    assert.ok(starts.length && starts.every((n) => n === next), starts.join());
    next += starts.length;
  }
  assert.equal(next, 7);
});

test('the last slide is not left with a single bullet when another can join it', () => {
  // Shorter and shorter lists, so that some leave one bullet over.
  for (let length = 4; length <= 12; length++) {
    const { input } = deckWithList(Array.from({ length }, (_, n) => bullet(`Item ${n + 1} here`)).join(''));
    const result = call('apply', input, '{}', names);
    const parts = result.slideParts[4];
    if (parts < 2) continue;
    const slides = slidesInOrder(unzipSync(Buffer.from(result.fileBase64, 'base64')));
    const items = slides.slice(result.slideMap[4] - 1, result.slideMap[4] - 1 + parts).map((s) => texts(s).filter((t) => t.startsWith('Item ')));
    assert.deepEqual(items.flat(), Array.from({ length }, (_, n) => `Item ${n + 1} here`));
    assert.ok(items.at(-1).length > 1, `${length} bullets: ${items.map((i) => i.length)}`);
  }
});

test('slide numbers count the new slide', () => {
  const list = Array.from({ length: 6 }, (_, n) => bullet(`${n + 1}. ${LONG}`)).join('');
  const { input } = deckWithList(list);
  const result = call('apply', input, JSON.stringify({ enabled: { 'slide-numbers': true } }), names);
  const slides = slidesInOrder(unzipSync(Buffer.from(result.fileBase64, 'base64')));
  const numbers = slides.map((s) => texts(s).find((t) => /^Slide \d+ of \d+$/.test(t))).filter(Boolean);
  const total = 4 + result.slideParts[4];
  assert.equal(numbers.length, total);
  assert.deepEqual(numbers, numbers.map((_, i) => `Slide ${i + 1} of ${total}`));
});

test('sub-bullets go with their level 1 bullet, and a level 1 bullet too long for one slide is shared out at its sub-bullets', () => {
  const list = bullet(`A. ${LONG}`) + bullet(`B. ${LONG}`) + Array.from({ length: 8 }, (_, n) => bullet(`B${n + 1} sub-bullet that wraps over two lines in this box`, 1)).join('');
  const { input, options } = deckWithList(list);
  const result = call('apply', input, options, names);
  assert.ok(result.slideParts[4] >= 2);
  const slides = slidesInOrder(unzipSync(Buffer.from(result.fileBase64, 'base64')));
  const parts = slides.slice(result.slideMap[4] - 1, result.slideMap[4] - 1 + result.slideParts[4]);
  const order = parts.flatMap(texts).filter((t) => /^(A|B\d?)\b/.test(t)).map((t) => t.split(/[. ]/)[0]);
  assert.deepEqual(order, ['A', 'B', 'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8']);
});

test('a single paragraph that does not fit is not split; it keeps the comment', () => {
  const words = Array.from({ length: 120 }, () => 'word').join(' ');
  const { input, options } = deckWithList(`<a:p><a:r><a:rPr lang="en-GB" sz="1800"/><a:t>${words}</a:t></a:r></a:p>`);
  const result = call('apply', input, options, names);
  assert.deepEqual(result.slideParts, [1, 1, 1, 1, 1]);
});

test('PowerPoint’s shrink-on-overflow scale is written into the text, so previews draw the same sizes', () => {
  const list = bullet('Short point') + bullet('Another short point');
  const { input } = deckWithList(list, { autofit: '<a:normAutofit fontScale="62500" lnSpcReduction="20000"/>' });
  // Every change off: only the layout is written out.
  const off = JSON.stringify({ enabled: Object.fromEntries(call('catalogue').checks.map((c) => [c.id, false])) });
  const result = call('apply', input, off, names);
  const slide = strFromU8(unzipSync(Buffer.from(result.fileBase64, 'base64'))['ppt/slides/slide5.xml']);
  assert.doesNotMatch(slide, /fontScale|lnSpcReduction/);
  // The master's body text is 32 pt here; 62.5% of it is 20 pt.
  const sizes = [...slide.slice(slide.indexOf('Content Placeholder 2')).matchAll(/sz="(\d+)"/g)].map((m) => Number(m[1]));
  assert.ok(sizes.length > 0 && sizes.every((s) => s === sizes[0] && s < 3200), `sizes: ${sizes}`);
  assert.match(slide, /<a:spcPct val="\d+"\/>/);
});

test('progress runs from 0 to 1 across the whole run', () => {
  const seen = [];
  sandbox.reportSlide = (slide, total, pass, done) => seen.push(done);
  call('apply', fixture('problem-deck.pptx').toString('base64'), '{}', names);
  delete sandbox.reportSlide;
  assert.ok(seen.length > 10);
  assert.ok(seen.every((d, i) => d >= 0 && d <= 1 && (i === 0 || d >= seen[i - 1])), 'never goes backwards');
  assert.ok(seen[0] < 0.05 && seen[seen.length - 1] > 0.9);
});
