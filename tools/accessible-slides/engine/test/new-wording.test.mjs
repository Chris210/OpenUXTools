// SPDX-License-Identifier: GPL-3.0-or-later
// Plain-English wording a person chose goes into the copy.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { box, deckFiles, engine, para, run, slideXml } from './deck.mjs';

const { apply } = engine();
const LONG = 'In order to facilitate the utilisation of the system by all of the participants, it is necessary that each of them completes the registration process in advance of the session.';
const PLAIN = 'Register before the session, so that you can use the system & its tools.';
const LINK = '<a:hlinkClick xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rId1"/>';

/** The long paragraph as three runs, the middle one bold, before another paragraph. */
function replaced({ fill = '', excluded = [], wording = { [LONG]: PLAIN } } = {}) {
  const files = deckFiles();
  const [a, b] = [LONG.slice(0, 60), LONG.slice(60, 80)];
  files['ppt/slides/slide1.xml'] = slideXml(box({
    id: 2, name: 'Body', ph: '<p:ph type="body" idx="1"/>', cy: 4000000,
    paras: para(run(a) + run(b, { attrs: 'b="1"', fill }) + run(LONG.slice(80), { sz: 2800 })) + para(run('Stays as it is')),
  }));
  const { result, slide } = apply(files, { newWording: { 1: wording }, excluded, enabled: { 'long-sentences': false, 'paragraph-bullets': false } }, 1);
  return { slide, item: result.items.find((i) => i.id === 'long-sentences:1') };
}

test('the new words replace the paragraph and keep the look of its longest run', () => {
  const { slide, item } = replaced();
  const [first, second] = slide.match(/<a:p>.*?<\/a:p>/gs).slice(-2); // after the title it was given
  assert.equal([...first.matchAll(/<a:t>(.*?)<\/a:t>/g)].map((m) => m[1]).join('|'), PLAIN.replace('&', '&amp;'));
  assert.match(first, /sz="2800"/);
  assert.doesNotMatch(first, / b="1"/);
  assert.ok(second.includes('Stays as it is'));
  // A person asked for it, so it is made with the check off, and is not left to check.
  assert.deepEqual([item.status, item.changed, item.left], ['fixed', 1, 0]);
});

test('it can be undone, and words that are not on the slide or are empty change nothing', () => {
  assert.equal(replaced({ excluded: ['long-sentences:1'] }).item.status, 'excluded');
  for (const options of [{ excluded: ['long-sentences:1'] }, { wording: { 'Not here': PLAIN } }, { wording: { [LONG]: ' ' } }]) {
    assert.ok(!replaced(options).slide.includes('Register before'));
  }
});

test('a link that is lost is left to check', () => {
  const { item } = replaced({ fill: LINK });
  assert.equal(item.status, 'needs-review');
  assert.match(item.detail, /had a link/);
});

test('a paragraph named like something built into JavaScript is left alone', () => {
  const files = { ...deckFiles(), 'ppt/slides/slide1.xml': slideXml(box({ id: 2, name: 'Body', paras: para(run('constructor')) })) };
  assert.match(apply(files, { newWording: { 1: { [LONG]: PLAIN } } }, 1).slide, /<a:t>constructor<\/a:t>/);
});
