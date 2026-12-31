// SPDX-License-Identifier: GPL-3.0-or-later
// The presets: what each one changes. Run with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { box, deckFiles, engine, para, run, slideXml } from './deck.mjs';

const { call, apply } = engine();
const { levels, presets } = call('catalogue');
const preset = (id) => presets.find((p) => p.id === id);
const on = (id, level = 'AA') => preset(id).on[level];
/** Run options for a preset, as the web version and Automatic send them. */
const options = (p) => ({ enabled: Object.fromEntries(levels.AA.map((c) => [c.id, p.on.AA.includes(c.id)])), settings: p.settings });

const AUDIENCES = ['primary', 'secondary', 'university', 'work'];

test('the presets, in menu order, each with its own id and words', () => {
  assert.deepEqual(presets.map((p) => p.id), [
    'recommended',
    ...['dyslexia', 'autism', 'adhd'].flatMap((need) => AUDIENCES.map((audience) => `${need}-${audience}`)),
    'low-vision', 'deaf-hard-of-hearing', 'international-students', 'accessibility']);
  for (const p of presets) assert.ok(p.need && p.description, p.id);
  assert.equal(new Set(presets.map((p) => `${p.need} ${p.audience}`)).size, presets.length);
  // Choosing a need has to lead to exactly one preset.
  for (const need of new Set(presets.map((p) => p.need))) assert.equal(presets.filter((p) => p.need === need && p.first).length, 1, need);
});

test('Anyone makes every change that starts switched on', () => {
  for (const level of ['A', 'AA', 'AAA']) assert.deepEqual(on('recommended', level), levels[level].filter((c) => c.defaultOn).map((c) => c.id));
  assert.deepEqual(preset('recommended').settings, {});
});

test('every preset makes every WCAG check', () => {
  for (const p of presets) {
    for (const level of ['A', 'AA', 'AAA']) {
      const missing = levels[level].filter((c) => c.standard === 'wcag' && !p.on[level].includes(c.id)).map((c) => c.id);
      assert.deepEqual(missing, [], `${p.id} ${level}`);
    }
  }
});

test('dyslexia, autism and ADHD make every change tagged as helping, and none tagged only for others', () => {
  for (const [id, helps] of [['dyslexia', 'dyslexic'], ['autism', 'autistic'], ['adhd', 'adhd']]) {
    for (const audience of AUDIENCES) {
      for (const c of levels.AA.filter((c) => c.helps.length && c.id !== 'long-sentences' && c.id !== 'leftover-text')) {
        assert.equal(on(`${id}-${audience}`).includes(c.id), c.helps.includes(helps), `${id} ${c.id}`);
      }
    }
  }
});

test('dyslexia, autism and ADHD give slides their own background colour, unless it is switched off', () => {
  const files = { ...deckFiles(), 'ppt/slides/slide1.xml': slideXml(box({ id: 2, name: 'Body', paras: para(run('Words')) })) };
  const colour = (p, enabled = {}) => {
    const o = options(p);
    return /<p:bg>.*?srgbClr val="(\w{6})"/.exec(apply(files, { ...o, enabled: { ...o.enabled, ...enabled } }, 1).slide)?.[1].toUpperCase();
  };
  for (const [need, hex, word] of [['dyslexia', 'F8FD89', 'yellow'], ['adhd', 'D6E9F8', 'blue'], ['autism', 'FFFFFF', 'white']]) {
    for (const audience of AUDIENCES) {
      const p = preset(`${need}-${audience}`);
      assert.equal(p.settings.backgroundColour, need);
      assert.match(p.description, new RegExp(`a ${word} background`));
    }
    const p = preset(`${need}-university`);
    // A deck that is white already needs no change for autism.
    if (need === 'autism') continue;
    assert.equal(colour(p), hex);
    assert.notEqual(colour(p, { 'background-colour': false }), hex);
  }
  for (const p of presets.filter((p) => !p.audience)) assert.equal(p.settings.backgroundColour, undefined, p.id);
});

test('the words match the changes', () => {
  assert.ok(on('autism-secondary').includes('calm-colours') && !on('autism-secondary').includes('dyslexia-font'));
  assert.ok(['overview-slide', 'slide-numbers', 'busy-slides'].every((id) => on('adhd-secondary').includes(id)) && !on('adhd-secondary').includes('dyslexia-font'));
  assert.ok(!['dyslexia-font', 'larger-text', 'soft-background', 'plain-backgrounds', 'background-colour'].some((id) => on('accessibility').includes(id)));
  for (const p of presets) {
    const words = `${p.description} ${p.note}`;
    const { longSentenceWords, minimumPointSize, readingLimit } = p.settings;
    if (longSentenceWords) assert.match(words, new RegExp(`more than ${longSentenceWords} words`), p.id);
    if (minimumPointSize) assert.match(words, new RegExp(`at least ${minimumPointSize} pt`), p.id);
    if (Number(readingLimit)) assert.match(words, new RegExp(`more than ${readingLimit} years`), p.id);
    if (readingLimit === 'ielts-b2') assert.match(words, /IELTS 5\.5 to 6\.5/);
  }
});

test('the same slide comes out differently for each audience', () => {
  const words = (n) => `${Array.from({ length: n }, () => 'we').join(' ')}.`;
  const files = { ...deckFiles(), 'ppt/slides/slide1.xml': slideXml(
    box({ id: 2, name: 'Title', ph: '<p:ph type="title"/>', paras: para(run('A title')) }) +
    box({ id: 3, name: 'Body', y: 1700000, cx: 11000000, cy: 4000000, paras: para(run(words(18), { sz: 1800, attrs: ' i="1"' })) })) };
  const made = (id) => {
    const { slide, result } = apply(files, options(preset(id)), 1);
    return { size: Math.max(...[...slide.slice(slide.indexOf('name="Body"')).matchAll(/ sz="(\d+)"/g)].map((m) => Number(m[1]))), italic: / i="1"/.test(slide), long: result.items.some((i) => i.id === 'long-sentences:1' && i.status === 'flag') };
  };
  assert.deepEqual(made('accessibility'), { size: 1800, italic: true, long: false });
  assert.deepEqual(made('dyslexia-secondary'), { size: 2400, italic: false, long: true });
  assert.deepEqual(made('dyslexia-primary'), { size: 2400, italic: false, long: true });
  assert.deepEqual(made('dyslexia-work'), { size: 2400, italic: false, long: false });
  assert.deepEqual(made('dyslexia-university'), { size: 2400, italic: false, long: false });
  assert.deepEqual(made('autism-secondary'), { size: 1800, italic: true, long: true });
  assert.deepEqual(made('low-vision'), { size: 3200, italic: false, long: false });
});

test('a preset lists only its own changes for a person, and Anyone and Accessibility only list everything', () => {
  const lists = (id) => preset(id).lists;
  assert.ok(['long-sentences', 'busy-slides', 'reading-level', 'leftover-text'].every((id) => lists('dyslexia-university').includes(id)));
  assert.ok(!['reading-order', 'link-text', 'text-contrast', 'figurative-language'].some((id) => lists('dyslexia-university').includes(id)));
  assert.ok(lists('low-vision').includes('text-contrast'));
  for (const { id, on } of call('catalogue').presets) assert.equal(on.AA.includes('speaking-prompts'), ['low-vision', 'accessibility'].includes(id), id);
  assert.ok(['captions', 'media-alternatives', 'speaker-notes'].every((id) => lists('deaf-hard-of-hearing').includes(id)));
  for (const id of ['recommended', 'accessibility']) assert.deepEqual([...lists(id)].sort(), levels.AAA.map((c) => c.id).sort());
});
