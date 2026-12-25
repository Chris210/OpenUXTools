// SPDX-License-Identifier: GPL-3.0-or-later
// Problems that decks often have and that are easy to miss: typed numbers,
// leftover template titles, PowerPoint's own note on AI alt text, and shapes
// with no description. Run with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { b64, box, deckFiles, engine, para, picture, rect, run, slideXml } from './deck.mjs';

const { call, apply } = engine();
const title = (words) => box({ id: 2, name: 'Title', ph: '<p:ph type="title"/>', paras: para(run(words)) });
const deck = (shapes, words = 'A title') => ({ ...deckFiles(), 'ppt/slides/slide1.xml': slideXml(title(words) + shapes) });
const list = (...lines) => box({ id: 3, name: 'Body', y: 1700000, cy: 3000000, paras: lines.map((l) => para(run(l))).join('') });
const found = (files, id) => call('analyse', b64(files), '{}').items.find((i) => i.checkId === id && i.slide === 1);

test('numbers typed as characters become a real numbered list', () => {
  const { slide, base64 } = apply(deck(list('Steps', '3. Open it', '4. Check it', '5. Save it')), {}, 1);
  assert.equal(slide.match(/<a:buAutoNum type="arabicPeriod" startAt="3"\/>/g)?.length, 3);
  assert.doesNotMatch(slide, /[345]\. (Open|Check|Save)/);
  assert.match(slide, /Open it/);
  assert.equal(call('analyse', base64, '{}').items.some((i) => i.checkId === 'headings-lists'), false);
  assert.match(apply(deck(list('1) One', '2) Two')), {}, 1).slide, /arabicParenR/);
});

test('one number, or numbers that do not count up, are left alone', () => {
  for (const lines of [['1. Introduction', 'Some text'], ['3. Third', '7. Seventh'], ['2.5 million people', '3.5 million people'], ['0. Zero', 'Text']]) assert.equal(found(deck(list(...lines)), 'headings-lists'), undefined, lines.join());
});

test('a title left over from the template is replaced', () => {
  for (const words of ['Click to add title', 'Lorem ipsum dolor sit amet', 'Title here']) {
    const item = found(deck(list('Reading fonts compared'), words), 'slide-titles');
    assert.match(item?.detail ?? '', /still the template’s/, words);
    assert.doesNotMatch(item.suggestion, /click to|lorem|title here/i);
  }
  assert.equal(found(deck('', 'Click to buy: dark patterns'), 'slide-titles'), undefined);
});

test('text left over from the template in the body of a slide is listed, and never used as a title', () => {
  for (const words of ['Lorem ipsum dolor sit amet, consectetur elit', 'Click to add text', 'Click to add subtitle', 'Double-click to edit', 'Insert text here', 'Your text here']) {
    const item = found(deck(list('Real words', words)), 'leftover-text');
    assert.deepEqual([item?.count, item?.severity], [1, 'suggestion'], words);
  }
  for (const words of ['Click to add your order to the basket', 'Designers fill gaps with lorem ipsum', 'Click here to add text to a wiki page', 'Start here']) assert.equal(found(deck(list(words)), 'leftover-text'), undefined, words);
  const { result, slide } = apply(deck(list('Click to add text', 'Real words'), ''), {}, 1);
  assert.equal(result.items.find((i) => i.id === 'leftover-text:1').status, 'flag');
  assert.match(slide, /Click to add text/);
  assert.equal(result.items.find((i) => i.id === 'slide-titles:1').suggestion, 'Real words');
});

test('PowerPoint’s note that alt text was written by AI means nobody has checked it', () => {
  const photo = picture({ id: 5, name: 'Photo', y: 2000000, cx: 900000, cy: 900000 });
  assert.equal(found(deck(photo), 'alt-text'), undefined);
  assert.ok(found(deck(photo.replace('A photo', 'A cat on a mat. AI-generated content may be incorrect.')), 'alt-text'));
});

test('arrows and drawings with no description are listed, but panels, described and grouped ones are not', () => {
  const panel = rect({ id: 6, name: 'Shape', y: 2000000, cx: 900000, cy: 900000, fill: '1D1F23' });
  const arrow = panel.replace('prst="rect"', 'prst="rightArrow"');
  assert.match(found(deck(arrow), 'alt-text')?.detail ?? '', /1 shape with no words or alt text/);
  assert.equal(found(deck(panel), 'alt-text'), undefined);
  assert.equal(found(deck(arrow.replace('name="Shape"', 'name="Shape" descr="Leads to"')), 'alt-text'), undefined);
  const group = `<p:grpSp><p:nvGrpSpPr><p:cNvPr id="9" name="Group" descr="A flow"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>${arrow}</p:grpSp>`;
  assert.equal(found(deck(group), 'alt-text'), undefined);
  assert.ok(found(deck(group.replace(' descr="A flow"', '')), 'alt-text'));
});
