// SPDX-License-Identifier: GPL-3.0-or-later
// Fonts offered in Settings are kept (Chris, 16 December 2026): text, theme,
// master and layout fonts that are already one of the font choices are left
// as they are, whichever one is chosen. Run with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { fixture, loadEngine } from './harness.mjs';

const { call } = loadEngine();
const names = JSON.stringify({ fileName: 'deck.pptx', outputName: 'deck-accessible.pptx', date: '16 December 2026' });
const theme = 'ppt/theme/theme1.xml';
const master = 'ppt/slideMasters/slideMaster1.xml';
const slide = 'ppt/slides/slide2.xml';

/** The fixture with its theme fonts, master fonts and three runs on slide 2 set to the given faces. */
function deck({ themeFont = 'Calibri', masterFont = null, runs = ['Times New Roman', 'Times New Roman', 'Times New Roman'] } = {}) {
  const files = unzipSync(fixture('problem-deck.pptx'));
  files[theme] = strToU8(strFromU8(files[theme]).replaceAll('<a:latin typeface="Calibri"', `<a:latin typeface="${themeFont}"`));
  if (masterFont) files[master] = strToU8(strFromU8(files[master]).replace(/<a:latin typeface="\+m[jn]-lt"\/>/g, `<a:latin typeface="${masterFont}"/>`));
  let n = 0;
  files[slide] = strToU8(strFromU8(files[slide]).replace(/<a:r>(<a:rPr>)?/g, (_m, hasPr) => {
    const face = runs[n++ % runs.length];
    return hasPr ? `<a:r><a:rPr><a:latin typeface="${face}"/>` : `<a:r><a:rPr><a:latin typeface="${face}"/></a:rPr>`;
  }).replace(/<a:latin typeface="([^"]*)"\/><a:hlinkClick/, '<a:latin typeface="$1"/><a:hlinkClick'));
  return Buffer.from(zipSync(files)).toString('base64');
}
const faces = (xml) => [...xml.matchAll(/<a:latin typeface="([^"]*)"/g)].map((m) => m[1]);
const out = (input, options = '{}') => unzipSync(Buffer.from(call('apply', input, options, names).fileBase64, 'base64'));

test('the catalogue lists the font choices, starting with the default', () => {
  const catalogue = call('catalogue');
  assert.deepEqual(catalogue.fonts, ['Atkinson Hyperlegible Next', 'Arial', 'Verdana', 'OpenDyslexic']);
  assert.equal(catalogue.settings.font, catalogue.fonts[0]);
  assert.match(catalogue.checks.find((c) => c.id === 'dyslexia-font').description, /Arial, Verdana or OpenDyslexic is left as it is/);
});

test('text in a font from the list is kept; other text gets the chosen font', () => {
  const input = deck({ runs: ['Arial', 'Times New Roman', 'Verdana'] });
  const result = faces(strFromU8(out(input)[slide]));
  assert.deepEqual(result, ['Arial', 'Atkinson Hyperlegible Next', 'Verdana']);
  const item = call('analyse', input, '{}').items.find((i) => i.id === 'dyslexia-font:2');
  assert.equal(item.count, 1);
  assert.match(item.detail, /Times New Roman/);
  assert.doesNotMatch(item.detail, /Arial|Verdana/);
});

test('names are matched without regard to case', () => {
  const input = deck({ runs: ['arial', 'VERDANA', 'atkinson hyperlegible next'] });
  assert.equal(call('analyse', input, '{}').items.find((i) => i.id === 'dyslexia-font:2'), undefined);
  assert.deepEqual(faces(strFromU8(out(input)[slide])), ['arial', 'VERDANA', 'atkinson hyperlegible next']);
});

test('the rule holds whichever font is chosen', () => {
  const input = deck({ runs: ['Atkinson Hyperlegible Next', 'Calibri', 'Arial'] });
  const options = JSON.stringify({ settings: { font: 'Verdana' } });
  assert.deepEqual(faces(strFromU8(out(input, options)[slide])), ['Atkinson Hyperlegible Next', 'Verdana', 'Arial']);
});

test('theme and master fonts from the list are kept', () => {
  const input = deck({ themeFont: 'Arial', masterFont: 'Verdana', runs: ['Arial'] });
  assert.equal(call('analyse', input, '{}').items.find((i) => i.id === 'dyslexia-font:0'), undefined);
  const files = out(input);
  assert.ok(faces(strFromU8(files[theme])).filter((f) => f === 'Arial').length >= 2);
  assert.ok(faces(strFromU8(files[master])).every((f) => f === 'Verdana'));
});

test('theme and master fonts not in the list are still replaced', () => {
  const input = deck({ themeFont: 'Calibri', masterFont: 'Courier New', runs: ['Arial'] });
  const item = call('analyse', input, '{}').items.find((i) => i.id === 'dyslexia-font:0');
  assert.match(item.detail, /Calibri/);
  assert.match(item.detail, /Courier New/);
  const files = out(input);
  assert.doesNotMatch(strFromU8(files[theme]), /typeface="Calibri"/);
  assert.doesNotMatch(strFromU8(files[master]), /Courier New/);
});

test('OpenDyslexic keeps single line spacing, which is already 1.5 lines of other fonts', () => {
  const input = fixture('problem-deck.pptx').toString('base64');
  const spacings = (font) => {
    const files = out(input, JSON.stringify({ settings: { font } }));
    return Object.keys(files).filter((f) => /slides\/slide\d+\.xml$/.test(f)).flatMap((f) => [...strFromU8(files[f]).matchAll(/<a:lnSpc><a:spcPct val="(\d+)"/g)].map((m) => Number(m[1])));
  };
  assert.ok(spacings('Verdana').includes(150000));
  assert.ok(!spacings('OpenDyslexic').includes(150000));
});
