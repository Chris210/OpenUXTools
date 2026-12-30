// SPDX-License-Identifier: GPL-3.0-or-later
// Text nobody can see is taken out of the copy, and never brought into view.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { b64, box, deckFiles, engine, para, rect, run, slideXml, wrapped } from './deck.mjs';

const { call, apply } = engine();
const answer = (more = {}, look = {}) => box({ id: 7, name: 'Answer', cy: 900000, paras: para(run('The answer is 42', look)), ...more });
const question = box({ id: 5, name: 'Question', y: 4500000, cy: 900000, paras: para(run('What is six times seven?')) });
const on = (shapes, after = '') => ({ ...deckFiles(), 'ppt/slides/slide1.xml': slideXml(question + shapes, after) });
const found = (files, options) => apply(files, options).result.items.find((i) => i.id === 'hidden-text:1');
const cover = rect({ id: 8, name: 'Cover', y: 1400000, cy: 1200000, fill: '336699' });
const timing = (id) => `<p:timing><p:tnLst><p:par><p:cTn id="1"><p:childTnLst><p:set><p:cBhvr><p:cTn id="2"/><p:tgtEl><p:spTgt spid="${id}"/></p:tgtEl></p:cBhvr></p:set></p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>`;

const hidden = {
  'off the slide': answer({ x: -8000000 }),
  'hidden in the Selection Pane': answer().replace('name="Answer"', 'name="Answer" hidden="1"'),
  'behind another object': answer() + cover,
  'the same colour as its background': answer({}, { colour: 'FFFFFF' }),
  '2 pt or smaller': answer({}, { sz: 100 }),
  'see-through': answer({}, { fill: '<a:noFill/>' }),
};
for (const [why, shapes] of Object.entries(hidden)) {
  test(`text ${why} is listed with its words, taken out, and stays out of sight when that is undone or off`, () => {
    const files = on(shapes);
    assert.match(call('analyse', b64(files), '{}').items.find((i) => i.id === 'hidden-text:1').detail, /“The answer is 42”/);
    const { slide, result } = apply(files);
    const item = result.items.find((i) => i.id === 'hidden-text:1');
    assert.ok(item.detail.includes(`(${why})`), item.detail);
    assert.equal(item.status, 'needs-review');
    assert.ok(!slide.includes('The answer is 42') && !slide.includes('name="Answer"'));
    assert.ok(slide.includes('What is six times seven?'));
    for (const options of [{ excluded: ['hidden-text:1'] }, { enabled: { 'hidden-text': false } }]) {
      const kept = apply(files, options).slide;
      const shape = kept.slice(kept.indexOf('name="Answer"'), kept.indexOf('The answer is 42'));
      assert.ok(shape, 'the text is still there');
      const before = shapes.slice(shapes.indexOf('name="Answer"'), shapes.indexOf('The answer is 42'));
      assert.deepEqual(shape.match(/srgbClr val="\w+"|<a:noFill|\bsz="\d+"/g), before.match(/srgbClr val="\w+"|<a:noFill|\bsz="\d+"/g), 'nothing makes it visible');
    }
  });
}

test('text that can be seen, or that an animation shows, is left alone', () => {
  const same = { colour: 'FFFFFF' };
  for (const [name, files] of Object.entries({
    'partly off the slide': on(answer({ x: -500000 })),
    'partly covered': on(answer() + rect({ id: 8, name: 'Cover', y: 1400000, cx: 3000000, cy: 1200000, fill: '336699' })),
    'behind a see-through panel': on(answer() + cover.replace('<a:srgbClr val="336699"/>', '<a:srgbClr val="336699"><a:alpha val="40000"/></a:srgbClr>')),
    'white on a small dark panel': on(rect({ id: 8, name: 'Panel', x: 500000, cx: 1200000, y: 1500000, cy: 900000, fill: '000000' }) + answer({}, same)),
    'white with an outline': on(answer({}, { fill: '<a:ln w="9525"><a:solidFill><a:srgbClr val="000000"/></a:solidFill></a:ln><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>' })),
    'shown by an animation': on(answer({ x: -8000000 }), timing(7)),
    'under a cover that an animation moves': on(answer() + cover, timing(8)),
    'a title above the slide': on(answer({ y: -2000000, ph: '<p:ph type="title"/>' })),
  })) assert.equal(found(files), undefined, name);
});

test('only the hidden words of a text box are taken out, and lines joined to a removed box are let go', () => {
  const line = '<p:cxnSp><p:nvCxnSpPr><p:cNvPr id="9" name="Line"/><p:cNvCxnSpPr><a:stCxn id="7" idx="1"/></p:cNvCxnSpPr><p:nvPr/></p:nvCxnSpPr><p:spPr><a:prstGeom prst="line"><a:avLst/></a:prstGeom></p:spPr></p:cxnSp>';
  const mixed = apply(on(answer({ paras: para(run('Shown ') + run('secret', { colour: 'FFFFFF' })) }))).slide;
  assert.ok(mixed.includes('Shown ') && !mixed.includes('secret'));
  const joined = apply(on(wrapped(hidden['off the slide']) + line)).slide;
  assert.ok(!joined.includes('stCxn') && !joined.includes('AlternateContent') && joined.includes('name="Line"'));
});

test('invisible characters go without asking, but not those a script or an emoji needs', () => {
  const { slide, result } = apply(on(answer({ paras: para(run('se\u200Bcret\uFEFF')) + para(run('ภาษา\u200Bไทย 👩\u200D🏫 🏴\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}')) })));
  assert.ok(slide.includes('>secret<') && slide.includes('ภาษา\u200Bไทย 👩\u200D🏫 🏴\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}'));
  assert.equal(result.items.find((i) => i.id === 'hidden-text:1').status, 'fixed');
});

test('hidden words are only listed when nobody will check the copy, and never become a title', () => {
  const files = { ...deckFiles(), 'ppt/slides/slide1.xml': slideXml(hidden['off the slide'] + question) };
  const { slide, result } = apply(files, { suggestAsComments: true });
  assert.ok(slide.includes('The answer is 42'));
  assert.equal(result.items.find((i) => i.id === 'hidden-text:1').status, 'flag');
  assert.ok(!result.items.find((i) => i.id === 'slide-titles:1').detail.includes('42'));
  assert.ok(!call('analyse', b64(files), '{}').titles.find((t) => t.slide === 1).suggestion.includes('42'));
});
