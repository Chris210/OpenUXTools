// SPDX-License-Identifier: GPL-3.0-or-later
// Faults that only show when a deck is looked at as a whole: slides larger
// than standard, text whose contrast cannot be measured, and backgrounds that
// change from slide to slide. Run with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { b64, box, deckFiles, edit, engine, para, picture, run, slideXml } from './deck.mjs';

const { call, apply } = engine();
const item = (result, id) => result.items.find((i) => i.id === id);
const analyse = (files) => call('analyse', b64(files), '{}');

/** A slide with grey text, `scale` times the standard size in every way, so that it looks the same. */
const greyText = (scale, pt) => {
  const files = edit(deckFiles(), 'ppt/presentation.xml', (x) => x.replace(/<p:sldSz[^>]*>/, `<p:sldSz cx="${12192000 * scale}" cy="${6858000 * scale}"/>`));
  files['ppt/slides/slide1.xml'] = slideXml(box({ id: 3, name: 'Words', x: 500000 * scale, y: 1500000 * scale, cx: 9000000 * scale, cy: 3000000 * scale, paras: para(run('Grey words', { sz: pt * scale * 100, colour: '8A8A8A' })) }));
  return files;
};

test('text is judged by how large it looks, whatever the size of the slides', () => {
  for (const pt of [12, 16, 20, 24]) {
    const [standard, double] = [1, 2].map((scale) => analyse(greyText(scale, pt)));
    for (const id of ['larger-text:1', 'text-contrast:1']) assert.equal(!!item(double, id), !!item(standard, id), `${id} at ${pt} pt`);
  }
  assert.match(item(analyse(greyText(2, 12)), 'larger-text:1').detail, /is 24 pt, below 48 pt.*2 times the standard size/);
  assert.match(apply(greyText(2, 12)).slide, /sz="4800"[^>]*>(?:(?!<a:t>).)*<a:t>Grey words/);
  // Small slides and portrait pages keep the plain point sizes.
  assert.equal(item(analyse(greyText(0.75, 32)), 'larger-text:1'), undefined);
});

test('slide numbers grow with the slides', () => {
  assert.match(apply(greyText(2, 24), { enabled: { 'slide-numbers': true } }).slide, /sz="3600"[^>]*>(?:(?!<a:t>).)*<a:t>Slide 1 of/);
});

test('text whose contrast cannot be measured is listed for a person, and other text is still fixed', () => {
  const photo = picture({ id: 5, name: 'Photo', y: 3000000, cy: 3000000 });
  const over = box({ id: 6, name: 'Over', y: 3500000, paras: para(run('Over the photo', { sz: 2400, colour: 'FFFFFF' })) });
  const files = { ...deckFiles(), 'ppt/slides/slide1.xml': slideXml(photo + over) };
  const alone = item(apply(files).result, 'text-contrast:1');
  assert.deepEqual([alone.status, alone.count, alone.changed, alone.severity], ['flag', 1, 0, 'review']);
  assert.match(alone.detail, /not measured for 1 text run/);

  const pale = box({ id: 7, name: 'Pale', y: 500000, paras: para(run('Pale words', { sz: 2400, colour: 'EEEEEE' })) });
  const { result, slide } = apply({ ...files, 'ppt/slides/slide1.xml': slideXml(photo + over + pale) });
  const both = item(result, 'text-contrast:1');
  assert.deepEqual([both.count, both.changed, both.severity], [2, 1, 'fail']);
  assert.match(both.detail, /Lowest ratio .* not measured/);
  assert.match(slide, /FFFFFF"\/><\/a:solidFill>(?:(?!<a:t>).)*<a:t>Over the photo/);
});

test('the soft background goes on every white slide, or on none', () => {
  const soft = ({ slides }) => slides.map((s) => /<p:bg>.*FAF8F3.*<\/p:bg>/s.test(s));
  const plain = slideXml(box({ id: 3, name: 'Words', paras: para(run('Words', { sz: 2400 })) }));
  const files = deckFiles();
  for (const name of Object.keys(files)) if (/^ppt\/slides\/slide\d+\.xml$/.test(name)) files[name] = plain;
  assert.ok(soft(apply(files)).every(Boolean));

  files['ppt/slides/slide2.xml'] = slideXml(picture({ id: 5, name: 'Logo', y: 0, cx: 900000, cy: 900000 }));
  const held = apply(files);
  assert.ok(!soft(held).some(Boolean));
  assert.equal(item(held.result, 'soft-background:0').status, 'flag');
  assert.match(item(held.result, 'soft-background:0').detail, /1 of them holds a picture/);

  // A gradient made plain on one slide takes the same white.
  files['ppt/slides/slide3.xml'] = edit({ s: plain }, 's', (x) => x.replace('<p:cSld>', '<p:cSld><p:bg><p:bgPr><a:gradFill><a:gsLst><a:gs pos="0"><a:srgbClr val="FFFFFF"/></a:gs><a:gs pos="100000"><a:srgbClr val="CCCCCC"/></a:gs></a:gsLst></a:gradFill><a:effectLst/></p:bgPr></p:bg>')).s;
  const { slides } = apply(files);
  assert.ok(!soft({ slides }).some(Boolean));
  assert.ok(!slides.some((s) => s.includes('gradFill')));
});
