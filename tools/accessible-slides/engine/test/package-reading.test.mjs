// SPDX-License-Identifier: GPL-3.0-or-later
// The quick paths for reading and writing decks must give the same result as
// the plain ones: unchanged parts copied as packed, base64 with and without
// the built-in functions, and idioms ruled out by a word first.
import assert from 'node:assert/strict';
import test from 'node:test';
import { strToU8, unzipSync, zipSync } from 'fflate';
import { decodeInScript, encodeInScript } from '../src/base64.ts';
import { IDIOMS, findIdioms } from '../src/figurative.ts';
import { Zip } from '../src/zip.ts';
import { fixture, loadEngine } from './harness.mjs';

const same = (a, b) => assert.ok(Buffer.from(a).equals(Buffer.from(b)));

test('base64 without the built-in functions matches Node for every length', () => {
  const bytes = Uint8Array.from({ length: 9000 }, (_, i) => (i * 7919) >> 3);
  for (const length of [...Array(70).keys(), 8999, 9000]) {
    const part = bytes.subarray(0, length);
    const text = Buffer.from(part).toString('base64');
    assert.equal(encodeInScript(part), text);
    same(decodeInScript(text), part);
    same(decodeInScript(text.replace(/(.{76})/g, '$1\r\n')), part);
  }
});

test('a ZIP keeps unchanged parts exactly as they were packed', () => {
  const text = strToU8('<a>Slide text, slide text, slide text</a>'.repeat(50));
  const original = zipSync({ 'one.xml': [text, { level: 9 }], 'médiá.xml': text, 'empty.png': new Uint8Array(), 'two.xml': text });
  const zip = new Zip(original);
  assert.deepEqual(zip.names(), ['one.xml', 'médiá.xml', 'empty.png', 'two.xml']);
  zip.set('two.xml', strToU8('changed'));
  zip.set('new.xml', text);
  const out = zip.write(() => false);
  const parts = unzipSync(out);
  assert.deepEqual(Object.keys(parts), ['one.xml', 'médiá.xml', 'empty.png', 'two.xml', 'new.xml']);
  same(parts['one.xml'], text);
  same(parts['médiá.xml'], text);
  same(parts['two.xml'], strToU8('changed'));
  same(parts['new.xml'], text);
  assert.equal(parts['empty.png'].length, 0);
  const packed = (bytes) => {
    const at = Buffer.from(bytes).indexOf('one.xml') + 'one.xml'.length;
    return Buffer.from(bytes).subarray(at, at + 40);
  };
  same(packed(out), packed(original));
});

test('a part list and replacements make a smaller ZIP without changing the first one', () => {
  const zip = new Zip(zipSync({ 'a.xml': strToU8('a'), 'b.xml': strToU8('b'), 'c.xml': strToU8('c') }));
  const parts = unzipSync(zip.write(() => true, ['a.xml', 'c.xml'], new Map([['c.xml', strToU8('C')]])));
  assert.deepEqual(Object.keys(parts), ['a.xml', 'c.xml']);
  same(parts['c.xml'], strToU8('C'));
  same(zip.get('c.xml'), strToU8('c'));
});

test('bytes that are not a ZIP file are refused', () => {
  for (const bytes of [new Uint8Array(), strToU8('not a zip'), new Uint8Array(100)]) assert.throws(() => new Zip(bytes));
});

test('one-slide copies of a remembered deck do not depend on the slides made before', () => {
  const deck = fixture('problem-deck.pptx').toString('base64');
  const first = loadEngine();
  first.call('remember', 'before', '1', deck);
  const parts = (base64) => Object.entries(unzipSync(Buffer.from(base64, 'base64'))).map(([name, data]) => [name, Buffer.from(data).toString('latin1')]);
  for (const number of [2, 1, 3, 2, 4]) {
    const fresh = loadEngine().call('slide', deck, number);
    assert.deepEqual(parts(first.call('rememberedSlide', 'before', '1', number)), parts(fresh));
  }
});

test('ruling idioms out by a word loses none of them', () => {
  for (const idiom of IDIOMS.filter((i) => i.word)) {
    assert.ok(findIdioms(`We said ${idiom.phrase.toUpperCase()}, twice.`).includes(idiom), idiom.phrase);
  }
});

test('a language hint changes only slides whose language is marked for review', () => {
  // The Mac app skips its second check of a deck on the strength of this.
  const { call } = loadEngine();
  for (const name of ['problem-deck.pptx', 'from-pdf.pptx']) {
    const deck = fixture(name).toString('base64');
    const plain = call('analyse', deck, '{}');
    const reported = new Set(plain.items.filter((i) => i.checkId === 'language' && i.severity === 'review').map((i) => i.slide));
    const others = plain.slides.map((s) => s.slide).filter((n) => !reported.has(n));
    const languageHints = Object.fromEntries(others.map((n) => [n, 'fr-FR']));
    assert.deepEqual(call('analyse', deck, JSON.stringify({ languageHints })), plain);
  }
});
