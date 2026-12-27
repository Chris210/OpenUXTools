// SPDX-License-Identifier: GPL-3.0-or-later
// What is left to check is counted one way everywhere: one for each picture,
// title and other thing listed on a slide.
import assert from 'node:assert/strict';
import test from 'node:test';
import { b64, engine, names, onSlide, picture } from './deck.mjs';

const { call } = engine();
const undescribed = (id) => picture({ id, name: `Photo ${id}`, y: 3000000, cx: 900000, cy: 900000 }).replace(' descr="A photo"', '');
const deck = b64(onSlide(1, undescribed(901) + undescribed(902)));
const keys = call('analyse', deck, '{}').images.filter((i) => i.slide === 1 && i.needsAltText).map((i) => i.key);
const run = (options) => call('apply', deck, JSON.stringify(options), names);
const altText = (result) => result.items.find((i) => i.id === 'alt-text:1');
const answer = (text, reviewed, decorative = false) => ({ text, reviewed, decorative });

test('each picture on a slide counts, until it is checked', () => {
  assert.equal(keys.length, 2);
  const [a, b] = keys;
  const none = run({});
  assert.equal(altText(none).left, 2);
  const one = run({ altText: { [a]: answer('A chart', true), [b]: answer('A guess', false) } });
  assert.equal(altText(one).left, 1);
  assert.equal(one.counts.needsReview, none.counts.needsReview - 1);
  const both = run({ altText: { [a]: answer('A chart', true), [b]: answer('', true, true) } });
  assert.equal(altText(both).left, 0);
  assert.equal(altText(both).status, 'fixed');
  assert.equal(both.counts.needsReview, none.counts.needsReview - 2);
});

test('a picture ticked with no words is still left to check', () => {
  assert.equal(altText(run({ altText: { [keys[0]]: answer(' ', true), [keys[1]]: answer('A chart', true) } })).left, 1);
});

test('a thing the app could not change counts until a person ticks it', () => {
  const none = run({});
  const flag = none.items.find((i) => i.status === 'flag');
  const seen = run({ reviewed: [`${flag.id}:flag`] });
  assert.equal(seen.items.find((i) => i.id === flag.id).left, 0);
  assert.equal(seen.counts.needsReview, none.counts.needsReview - flag.left);
  assert.ok(seen.reportHtml.includes(`Still needs your review (${seen.counts.needsReview})`));
  assert.ok(seen.reportHtml.includes('Checked by a person, not changed (1)'));
  // Keeping a change is not the same as looking at one that was taken back.
  assert.equal(run({ reviewed: [flag.id] }).counts.needsReview, none.counts.needsReview);
});

test('the total, the items and the report agree', () => {
  for (const options of [{}, { reviewed: ['no-capitals:1'] }, { excluded: ['alt-text:1'] }, { enabled: { 'alt-text': false } }, { suggestAsComments: true, altText: { [keys[0]]: answer('A guess', false) } }]) {
    const { counts, items, reportHtml } = run(options);
    assert.equal(items.reduce((n, i) => n + i.left, 0), counts.needsReview);
    assert.ok(reportHtml.includes(`Still needs your review (${counts.needsReview})`));
    for (const item of items) assert.equal(item.left > 0, item.status === 'needs-review' || item.status === 'flag', item.id);
  }
});

test('only the listed checks are left for a person, and the report still names the others', () => {
  const all = run({});
  const flags = all.items.filter((i) => i.left > 0 && !['alt-text', 'slide-titles'].includes(i.checkId));
  const listed = [flags[0].checkId];
  const outside = flags.filter((i) => i.checkId !== flags[0].checkId);
  assert.ok(outside.length);
  const some = run({ listed });
  assert.equal(some.counts.needsReview, all.counts.needsReview - outside.reduce((n, i) => n + i.left, 0));
  assert.equal(altText(some).left, 2, 'alt text is always asked about');
  assert.equal(some.counts.changesApplied, all.counts.changesApplied);
  assert.ok(some.reportHtml.includes(`Outside the profile you chose, not checked by a person (${outside.length})`));
  assert.ok(some.reportHtml.includes(`Still needs your review (${some.counts.needsReview})`));
  assert.ok(!all.reportHtml.includes('Outside the profile'));
});
