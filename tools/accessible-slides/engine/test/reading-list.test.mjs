// SPDX-License-Identifier: GPL-3.0-or-later
// The reading list, the order a person chooses, and the CSV report.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { b64, box, deckFiles, engine, names, para, picture, rect, run, slideXml, wrapped } from './deck.mjs';

const { call, apply } = engine();
const only = { enabled: Object.fromEntries(call('catalogue').checks.map((c) => [c.id, c.id === 'reading-order'])) };
const words = (id, name, y, more = {}) => box({ id, name, y, cy: 500000, paras: para(run(name)), ...more });
const TITLE = words(2, 'Title', 300000, { ph: '<p:ph type="title"/>' });
const deck = (shapes) => { const files = deckFiles(); files['ppt/slides/slide1.xml'] = slideXml(shapes); return files; };
const namesIn = (xml) => [...xml.matchAll(/<p:cNvPr id="\d+" name="([^"]+)"/g)].map((m) => m[1]);
const chosen = (shapes, order, more = {}) => apply(deck(shapes), { ...only, readingOrder: { 1: order }, ...more });
const item = (result) => result.items.find((i) => i.id === 'reading-order:1');

test('the list has every object that is read, in file order', () => {
  const noAlt = picture({ id: 5, name: 'Photo', y: 3000000, cx: 900000, cy: 900000 }).replace(' descr="A photo"', '');
  const group = `<p:grpSp><p:nvGrpSpPr><p:cNvPr id="6" name="Group"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>${words(7, 'Inside', 4000000)}${words(8, 'Also inside', 4600000)}</p:grpSp>`;
  const { result } = apply(deck(TITLE + wrapped(words(3, 'Newer', 1000000)) + rect({ id: 4, name: 'Panel', y: 2000000, cy: 300000, fill: 'FFFFFF' }) + noAlt + group), only);
  assert.equal(result.reading.length, result.slideMap.length);
  assert.deepEqual(result.reading[0][0].map(({ key, kind, text, missing }) => [key, kind, text, missing]), [
    ['2', 'title', 'Title', false],
    ['3', 'text', 'Newer', false],
    ['5', 'picture', '', true],
    ['6', 'group', 'Inside\nAlso inside', false],
  ]);
});

test('a chosen order is saved, even with the automatic check off, and only on its slide', () => {
  const shapes = TITLE + words(3, 'One', 1000000) + words(4, 'Two', 2000000);
  for (const enabled of [only.enabled, { ...only.enabled, 'reading-order': false }]) {
    const { result, slide, slides } = chosen(shapes, ['2', '4', '3'], { enabled });
    assert.deepEqual(namesIn(slide), ['Title', 'Two', 'One']);
    assert.deepEqual(result.reading[0][0].map((i) => i.key), ['2', '4', '3']);
    assert.equal(item(result).status, 'fixed');
    assert.deepEqual(slides.slice(1), apply(deck(shapes), { enabled }).slides.slice(1));
  }
  const undone = chosen(shapes, ['2', '4', '3'], { excluded: ['reading-order:1'] });
  assert.deepEqual(namesIn(undone.slide), ['Title', 'One', 'Two']);
  assert.equal(item(undone.result).status, 'excluded');
});

test('repeated shape ids keep their own keys after a move', () => {
  const { result } = chosen(TITLE + words(3, 'One', 1000000) + words(3, 'Two', 2000000), ['2', '3.2', '3']);
  assert.deepEqual(result.reading[0][0].map((i) => [i.key, i.text]), [['2', 'Title'], ['3.2', 'Two'], ['3', 'One']]);
});

test('unread shapes stay behind the text they were behind, and over what they were over', () => {
  const banner = rect({ id: 9, name: 'Banner', y: 200000, cy: 700000, fill: 'FFFFFF' });
  const photo = picture({ id: 5, name: 'Photo', y: 3000000, cx: 3000000, cy: 2000000 });
  const ring = rect({ id: 6, name: 'Ring', x: 100000, y: 3100000, cx: 500000, cy: 500000, fill: 'FF0000' });
  const { slide, result } = chosen(words(3, 'Body', 1500000) + banner + TITLE + photo + ring, ['2', '5', '3']);
  const order = namesIn(slide);
  assert.ok(order.indexOf('Banner') < order.indexOf('Title'), order.join());
  assert.ok(order.indexOf('Photo') < order.indexOf('Ring'), order.join());
  assert.deepEqual(result.reading[0][0].map((i) => i.text), ['Title', 'A photo', 'Body']);
  assert.equal(item(result).status, 'fixed');
});

test('overlapping objects that swap places are listed to check', () => {
  const shapes = TITLE + picture({ id: 5, name: 'Photo', y: 1000000, cy: 5000000 }) + words(3, 'Caption', 2000000);
  assert.equal(item(chosen(shapes, ['2', '3', '5']).result).status, 'needs-review');
  assert.equal(item(chosen(shapes, ['2', '3', '5'], { reviewed: ['reading-order:1'] }).result).status, 'fixed');
});

/** Reads quoted CSV back into rows. */
const parse = (csv) => csv.slice(1).trimEnd().split('\r\n').map((line) => [...line.matchAll(/"((?:[^"]|"")*)"(?:,|$)/g)].map((m) => m[1].replaceAll('""', '"')));

test('the CSV holds the same findings as the HTML report', () => {
  const { result } = apply(deckFiles(), { enabled: { 'alt-text': false } });
  assert.ok(result.reportCsv.startsWith('\uFEFF"File","Copy"'));
  const [head, ...rows] = parse(result.reportCsv);
  assert.ok(rows.every((r) => r.length === head.length));
  const column = (name) => rows.map((r) => r[head.indexOf(name)]);
  for (const i of result.items) assert.ok(column('Details').some((d) => d.trim() === i.detail.trim()), i.detail);
  assert.equal(rows.filter((r) => r[head.indexOf('Result')] !== 'Check turned off').length, result.items.filter((i) => i.status !== 'off').length);
  assert.ok(column('Level').includes('AA') && column('Level').includes('A') && column('Level').includes(''));
  assert.ok(column('Guideline').every((g) => !/ · A+$/.test(g)));
});

test('a file name that starts like a formula is made safe in the CSV', () => {
  const csv = call('apply', b64(deckFiles()), JSON.stringify(only), JSON.stringify({ ...JSON.parse(names), fileName: '=HYPERLINK("x").pptx' })).reportCsv;
  assert.ok(csv.includes('"\t=HYPERLINK(""x"").pptx"'));
});
