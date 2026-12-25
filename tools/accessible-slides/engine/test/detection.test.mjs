// SPDX-License-Identifier: GPL-3.0-or-later
// Problems that decks often have and that are easy to miss: typed numbers,
// leftover template titles, PowerPoint's own note on AI alt text, and shapes
// with no description. Run with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { b64, box, deckFiles, edit, engine, para, picture, rect, run, slideXml } from './deck.mjs';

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

const grouped = (shapes, attrs = '') => `<p:grpSp><p:nvGrpSpPr><p:cNvPr id="9" name="Group"${attrs}/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>${shapes}</p:grpSp>`;

test('an undescribed group that looks like a diagram is listed once, but a panel behind text or a marked-up picture is not', () => {
  const square = (id) => rect({ id, name: `Box ${id}`, x: id * 900000, y: 2000000, cx: 800000, cy: 800000, fill: '1D1F23' });
  const circle = (id) => square(id).replace('prst="rect"', 'prst="ellipse"');
  const arrow = square(12).replace('prst="rect"', 'prst="rightArrow"');
  const line = '<p:cxnSp><p:nvCxnSpPr><p:cNvPr id="13" name="Line"/><p:cNvCxnSpPr/><p:nvPr/></p:nvCxnSpPr><p:spPr><a:prstGeom prst="line"><a:avLst/></a:prstGeom><a:ln><a:solidFill><a:srgbClr val="1D1F23"/></a:solidFill></a:ln></p:spPr></p:cxnSp>';
  const words = box({ id: 14, name: 'Words', y: 2100000, paras: para(run('Label')) });
  const detail = (shapes) => found(deck(shapes), 'alt-text')?.detail ?? '';
  for (const shapes of [square(10) + line + square(11), circle(10) + circle(11), square(10) + arrow + square(11) + words]) {
    assert.match(detail(grouped(shapes)), /^1 group of shapes with no alt text/);
    assert.doesNotMatch(detail(grouped(shapes)), /such as an arrow/);
    assert.equal(detail(grouped(shapes, ' descr="A flow"')), '');
  }
  assert.match(detail(grouped(grouped(square(10) + line + square(11)) + circle(15))), /^1 group/);
  const photo = picture({ id: 5, name: 'Photo', y: 2000000, cx: 900000, cy: 900000 });
  const clear = square(11).replace(/<a:solidFill>.*?<\/a:solidFill>/, '<a:noFill/>');
  for (const shapes of [grouped(square(10) + words), grouped(square(10) + line), grouped(photo + square(10) + square(11) + line), grouped(square(10) + clear + clear), square(10) + line + square(11)]) assert.equal(detail(shapes), '');
});

test('slides with no speaker notes are listed once for the whole deck', () => {
  const NOTES = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesSlide';
  const withNotes = (files, slide, words) => {
    files[`ppt/notesSlides/notesSlide${slide}.xml`] = slideXml(
      box({ id: 2, name: 'Notes', ph: '<p:ph type="body" idx="1"/>', paras: para(run(words)) }) + box({ id: 3, name: 'Number', ph: '<p:ph type="sldNum" idx="2"/>', paras: para(run('7')) }));
    return edit(files, `ppt/slides/_rels/slide${slide}.xml.rels`, (x) => x.replace('</Relationships>', `<Relationship Id="rIdNotes" Type="${NOTES}" Target="../notesSlides/notesSlide${slide}.xml"/></Relationships>`));
  };
  const notes = (files) => call('analyse', b64(files), '{}').items.filter((i) => i.checkId === 'speaker-notes');
  const [all, ...rest] = notes(deckFiles());
  assert.equal(rest.length, 0);
  assert.deepEqual([all.slide, all.count, all.severity], [0, 4, 'suggestion']); // slide 1 is the title slide
  const [some] = notes(withNotes(withNotes(deckFiles(), 3, 'What I say'), 4, ' '));
  assert.equal(some.count, all.count - 1);
  assert.match(some.detail, /slides 2, 4 to 5\./);

  const titled = edit(deckFiles(), 'ppt/slides/slide5.xml', (x) => x.replace('type="title"', 'type="ctrTitle"'));
  assert.equal(notes(titled)[0].count, all.count - 1);
  const continued = edit(deckFiles(), 'ppt/slides/slide5.xml', (x) => x.replace('</a:t></a:r>', '</a:t></a:r><a:r><a:t> (continued)</a:t></a:r>'));
  assert.equal(notes(continued)[0].count, all.count - 1);
  assert.equal(apply(deckFiles()).result.items.find((i) => i.checkId === 'speaker-notes').status, 'flag');
});
