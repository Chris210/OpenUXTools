// SPDX-License-Identifier: GPL-3.0-or-later
// Reading order on slides with columns: a sensible order is never changed.
// Each case lists shapes in file order and the order expected after saving.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { b64, box, deckFiles, engine, para, picture, run, slideXml } from './deck.mjs';

const { call, apply } = engine();
const only = { enabled: Object.fromEntries(call('catalogue').checks.map((c) => [c.id, c.id === 'reading-order'])) };
const TITLE = box({ id: 2, name: 'Title', ph: '<p:ph type="title"/>', paras: para(run('Compare')) });

/** Two rows; the columns are L and R, or 1 to 3. `h` is a heading and `b` its text. */
const X = { L: 500000, R: 6500000, 1: 400000, 2: 4300000, 3: 8200000 };
const place = (name) => ({ name, x: X[name[0]], y: name[1] === 'h' ? 1800000 : 2600000, cx: /\d/.test(name[0]) ? 3500000 : 5000000, cy: name[1] === 'h' ? 500000 : 1500000 });
const text = (at, i, lang) => box({ ...at, id: 10 + i, paras: para(run(at.name)).replaceAll('en-GB', lang ?? 'en-GB') });
const photo = (at, i) => picture({ ...at, id: 10 + i });
const WIDE = { intro: { name: 'intro', x: 500000, y: 1300000, cx: 11000000, cy: 400000 }, end: { name: 'end', x: 500000, y: 5000000, cx: 11000000, cy: 400000 } };

function check(names, { draw = text, lang, titleLast = false } = {}) {
  const shapes = names.map((n, i) => draw(WIDE[n] ?? place(n), i, lang)).join('');
  const files = deckFiles();
  files['ppt/slides/slide1.xml'] = slideXml(titleLast ? shapes + TITLE : TITLE + shapes);
  const { result, slide, base64 } = apply(files, only, 1);
  const order = (xml) => [...xml.matchAll(/<p:cNvPr id="\d+" name="([^"]+)"/g)].map((m) => m[1]);
  const again = call('analyse', base64, '{}').items.find((i) => i.id === 'reading-order:1');
  return { order: order(slide), item: result.items.find((i) => i.id === 'reading-order:1'), again };
}

test('an order that already reads by column or by row is kept and not reported', () => {
  for (const names of [
    ['Lh', 'Lb', 'Rh', 'Rb'], // the bug: read as left heading, right heading, left text, right text
    ['Lh', 'Rh', 'Lb', 'Rb'],
    ['1h', '1b', '2h', '2b', '3h', '3b'],
    ['1h', '2h', '3h', '1b', '2b', '3b'],
    ['intro', 'Lh', 'Lb', 'Rh', 'Rb', 'end'],
  ]) {
    const { order, item } = check(names);
    assert.deepEqual(order, ['Title', ...names]);
    assert.equal(item, undefined, names.join());
  }
});

test('columns read from the right in a right-to-left deck', () => {
  const good = ['Rh', 'Rb', 'Lh', 'Lb'];
  const right = check(good, { lang: 'ar-SA' });
  assert.deepEqual(right.order, ['Title', ...good]);
  assert.equal(right.item, undefined);
  assert.equal(check(['Lh', 'Lb', 'Rh', 'Rb'], { lang: 'ar-SA' }).item.status, 'flag');
});

test('a wrong order that could be columns or rows is left for the person', () => {
  const names = ['Rh', 'Rb', 'Lh', 'Lb'];
  const { order, item } = check(names);
  assert.deepEqual(order, ['Title', ...names]);
  assert.equal(item.status, 'flag');
  assert.equal(item.changed, 0);
  assert.match(item.detail, /have not been moved/);
});

test('the title still goes first when the columns are left for the person', () => {
  const names = ['Rh', 'Rb', 'Lh', 'Lb'];
  const { order, item } = check(names, { titleLast: true });
  assert.deepEqual(order, ['Title', ...names]);
  assert.equal(item.status, 'needs-review');
  assert.match(item.detail, /the title first\. .*have not been moved/);
});

test('text above its heading is put right without mixing the columns', () => {
  const { order, item, again } = check(['Lb', 'Lh', 'Rh', 'Rb']);
  assert.deepEqual(order, ['Title', 'Lh', 'Lb', 'Rh', 'Rb']);
  assert.equal(item.status, 'fixed');
  assert.match(item.detail, /each column from top to bottom/);
  assert.equal(again, undefined);
});

test('a wrong order with one possible answer is still fixed, once', () => {
  const stacked = check(['end', 'Lh', 'intro']);
  assert.deepEqual(stacked.order, ['Title', 'intro', 'Lh', 'end']);
  assert.equal(stacked.item.status, 'fixed');
  assert.equal(stacked.again, undefined);
  // A grid of pictures with no text reads across each row.
  assert.deepEqual(check(['Rb', 'Lb', 'Rh', 'Lh'], { draw: photo }).order, ['Title', 'Lh', 'Rh', 'Lb', 'Rb']);
});

test('an object the person does not want read is marked decorative, never the title', () => {
  const files = deckFiles();
  files['ppt/slides/slide1.xml'] = slideXml(TITLE + text(place('Lh'), 0));
  const listed = apply(files, only, 1).result.reading[0][0];
  const { result, slide } = apply(files, { ...only, readingSkipped: { 1: listed.map((item) => item.key) } }, 1);
  assert.deepEqual(result.reading[0][0].map((item) => item.skipped), [false, true]);
  assert.equal(slide.match(/adec:decorative/g).length, 1);
  assert.match(result.items.find((i) => i.id === 'reading-order:1').detail, /screen readers skip it: Lh/);
});

test('an object that is not read out stays where it is when no order was chosen', () => {
  const files = deckFiles();
  files['ppt/slides/slide1.xml'] = slideXml(TITLE + text(place('Lh'), 0) + photo(place('Lb'), 1) + text(WIDE.end, 2));
  const { key } = apply(files, only, 1).result.reading[0][0].find((item) => item.name === 'Lb');
  const { result, slide } = apply(files, { ...only, readingSkipped: { 1: [key] } }, 1);
  assert.deepEqual([...slide.matchAll(/<p:cNvPr id="\d+" name="([^"]+)"/g)].map((m) => m[1]), ['Title', 'Lh', 'Lb', 'end']);
  assert.equal(result.items.find((i) => i.id === 'reading-order:1').detail, 'Marked as decorative, so screen readers skip it: Lb.');
});
