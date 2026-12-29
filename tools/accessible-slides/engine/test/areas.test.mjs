// SPDX-License-Identifier: GPL-3.0-or-later
// Where each item can be seen in the copy, for the outline in Preview.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { b64, box, deckFiles, engine, names, onSlide, para, picture, run, slideXml } from './deck.mjs';

const { call } = engine();
const W = 12192000;
const H = 6858000;
const apply = (files, options = {}) => call('apply', b64(files), JSON.stringify(options), names);
const area = (x, y, cx, cy, part = 0) => {
  const r = (n) => Math.round(n * 10000) / 10000;
  return { part, x: r(x / W), y: r(y / H), w: r((x + cx) / W - x / W), h: r((y + cy) / H - y / H) };
};
const LONG = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty twentyone twentytwo twentythree twentyfour twentyfive twentysix.';
const bare = (options) => picture(options).replace(' descr="A photo"', '');
const near = (a, b) => ['x', 'y', 'w', 'h'].every((k) => Math.abs(a[k] - b[k]) < 0.0002);
const has = (areas, wanted) => assert.ok(areas?.some((a) => near(a, wanted)), `${JSON.stringify(areas)} has ${JSON.stringify(wanted)}`);

test('an item about words marks only the text boxes that hold them', () => {
  const files = onSlide(2, box({ id: 91, name: 'Wordy', x: 1000000, y: 5000000, cx: 6000000, cy: 900000, paras: para(run(LONG, { sz: 2400 })) })
    + box({ id: 92, name: 'Short', x: 8000000, y: 5000000, cx: 3000000, cy: 900000, paras: para(run('A few words', { sz: 2400 })) }));
  const { areas } = apply(files, { enabled: { 'long-sentences': true, 'larger-text': false, 'line-spacing': false, 'dyslexia-font': false } });
  has(areas['long-sentences:2'], area(1000000, 5000000, 6000000, 900000));
  assert.ok(!areas['long-sentences:2'].some((a) => Math.abs(a.x - 8000000 / W) < 0.001));
});

test('each picture has its own area, held to the slide where it runs off the edge', () => {
  const files = onSlide(2, bare({ id: 93, name: 'Photo', x: -1000000, y: 1000000, cx: 5000000, cy: 2000000 }));
  const { areas } = apply(files);
  assert.deepEqual(areas['s2:93'], [area(0, 1000000, 4000000, 2000000)]);
  has(areas['alt-text:2'], area(0, 1000000, 4000000, 2000000));
});

test('a box in a turned group is on the slide, but its place is not known', () => {
  const group = `<p:grpSp><p:nvGrpSpPr><p:cNvPr id="94" name="Group"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm rot="900000"><a:off x="0" y="0"/><a:ext cx="4000000" cy="2000000"/><a:chOff x="0" y="0"/><a:chExt cx="4000000" cy="2000000"/></a:xfrm></p:grpSpPr>${bare({ id: 95, name: 'Photo', x: 0, y: 0, cx: 1000000, cy: 1000000 })}</p:grpSp>`;
  assert.deepEqual(apply(onSlide(2, group)).areas['s2:95'], []);
});

test('a title added above the slide and changes with nothing to see have no area', () => {
  const files = deckFiles();
  files['ppt/slides/slide2.xml'] = slideXml(box({ id: 5, name: 'Text', cy: 900000, paras: para(run('Some words', { sz: 2400 })) }));
  const { areas, items } = apply(files);
  assert.ok(items.some((i) => i.id === 'slide-titles:2'));
  assert.ok(!('slide-titles:2' in areas));
  assert.ok(!Object.keys(areas).some((id) => /^(language|speaker-notes|timing|reduce-motion|reading-order|sound-effects|overview-slide):/.test(id)));
  // A second run finds the title above the slide, and still does not mark it.
  const again = apply(deckFiles(), { titles: { 2: { text: 'Mine', reviewed: true } } });
  for (const list of Object.values(again.areas)) for (const a of list) assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= 1.0002 && a.y + a.h <= 1.0002);
});

test('a background is the whole slide, and an added slide number is where it was put', () => {
  const { areas, items } = apply(deckFiles(), { enabled: { 'slide-numbers': true, 'soft-background': true } });
  const background = items.find((i) => i.checkId === 'soft-background');
  assert.deepEqual(areas[background.id], [{ part: 0, x: 0, y: 0, w: 1, h: 1 }]);
  const number = areas[items.find((i) => i.checkId === 'slide-numbers' && i.status === 'fixed').id];
  assert.ok(number[0].x > 0.7 && number[0].y > 0.8);
});

test('a split slide has an area on each of its parts', () => {
  const bullets = Array.from({ length: 8 }, (_, n) => para(run(`Point ${n + 1} is long enough to wrap over two lines on a box that is half the width`))).join('');
  const files = deckFiles();
  files['ppt/slides/slide5.xml'] = slideXml(box({ id: 2, name: 'Title', y: 300000, cy: 900000, ph: '<p:ph type="title"/>', paras: para(run('Ethics')) })
    + box({ id: 3, name: 'List', x: 838200, y: 1825625, cx: 5875361, cy: 4351338, ph: '<p:ph idx="1"/>', paras: bullets }));
  const { areas, slideParts } = apply(files, { enabled: { 'line-spacing': true } });
  assert.ok(slideParts[4] > 1);
  assert.deepEqual([...new Set(areas['line-spacing:5'].map((a) => a.part))], Array.from({ length: slideParts[4] }, (_, n) => n));
});

test('every item a person is asked about on a slide has an area, or nothing to see', () => {
  const unseen = new Set(['slide-titles', 'reading-order', 'language', 'timing', 'reduce-motion', 'sound-effects', 'speaker-notes', 'overview-slide', 'dyslexia-font']);
  const enabled = Object.fromEntries(call('catalogue').levels.AAA.map((c) => [c.id, true]));
  const { areas, items } = apply(deckFiles(), { enabled, settings: { wcagLevel: 'AAA' } });
  for (const { id, checkId, slide } of items) if (slide && !unseen.has(checkId)) assert.ok(areas[id]?.length, id);
});
