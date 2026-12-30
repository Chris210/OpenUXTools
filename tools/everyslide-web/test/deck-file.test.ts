// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { strToU8, unzipSync, zipSync } from 'fflate';
import { apply, singleSlide } from '@openuxtools/accessible-slides/engine/index.ts';
import { DeckFile, FileChanged, zipFiles } from '../src/deck-file.ts';

const VIDEO = new Uint8Array(300_000).map((_, i) => (i * 31) % 251);
const parts = unzipSync(readFileSync(new URL('../../accessible-slides/engine/test/fixtures/problem-deck.pptx', import.meta.url)));
// One part packed and one stored, as PowerPoint writes them.
const deck = zipSync({ ...parts, 'ppt/media/film.mp4': [VIDEO, { level: 0 }], 'ppt/media/drawing é.emf': VIDEO }) as Uint8Array<ArrayBuffer>;
const picture = Object.keys(parts).find((name) => /media\/.*\.(png|jpe?g)$/.test(name))!;
const unzip = async (blob: Blob) => unzipSync(new Uint8Array(await blob.arrayBuffer()));

test('the engine gets every part, with pictures and video empty', async () => {
  const { light } = await DeckFile.open(new Blob([deck]));
  const got = unzipSync(light);
  assert.deepEqual(Object.keys(got), Object.keys(unzipSync(deck)));
  assert.equal(got['ppt/media/film.mp4']!.length, 0);
  assert.equal(got[picture]!.length, 0);
  assert.deepEqual(got['ppt/presentation.xml'], parts['ppt/presentation.xml']);
});

test('the copy is the one the engine makes from the whole file', async () => {
  const file = await DeckFile.open(new Blob([deck]));
  const copy = await unzip(await file.filled(apply(file.light).bytes as Uint8Array<ArrayBuffer>));
  assert.deepEqual(copy, unzipSync(apply(deck).bytes));
  assert.deepEqual(copy['ppt/media/film.mp4'], VIDEO);
  const slide = await unzip(await file.filled(singleSlide(file.light, 1) as Uint8Array<ArrayBuffer>));
  assert.deepEqual(slide, unzipSync(singleSlide(deck, 1)));
});

test('one part can be read, packed or not', async () => {
  const file = await DeckFile.open(new Blob([deck]));
  assert.deepEqual(await file.part('ppt/media/film.mp4'), VIDEO);
  assert.deepEqual(await file.part('ppt/media/drawing é.emf'), VIDEO);
  assert.equal(await file.part('ppt/media/none.png'), null);
});

test('a damaged file is passed on whole, for the engine to explain', async () => {
  for (const bytes of [strToU8('hello'), deck.slice(0, 5000), new Uint8Array()] as Uint8Array<ArrayBuffer>[]) {
    assert.deepEqual((await DeckFile.open(new Blob([bytes]))).light, bytes);
  }
});

test('a file saved again after it was opened is noticed', async () => {
  const file = await DeckFile.open(new Blob([deck]));
  await file.checkUnchanged();
  Object.assign(file, { file: new Blob([zipSync({ ...parts, 'ppt/media/film.mp4': VIDEO.slice(1) }) as Uint8Array<ArrayBuffer>]) });
  await assert.rejects(file.checkUnchanged(), FileChanged);
});

test('several copies go into one ZIP that other apps accept', async () => {
  const files = { 'Vídeo (accessible, ADHD).pptx': deck, 'report.html': strToU8('<p>é</p>') as Uint8Array<ArrayBuffer>, 'film.mp4': VIDEO };
  const zip = await zipFiles(Object.entries(files).map(([name, bytes]) => ({ name, file: new Blob([bytes]) })), new Date(2026, 11, 30, 21, 58));
  assert.deepEqual({ ...(await unzip(zip)) }, files);
  const path = join(mkdtempSync(join(tmpdir(), 'everyslide-')), 'copies.zip');
  writeFileSync(path, new Uint8Array(await zip.arrayBuffer()));
  // Checks each checksum, which fflate does not.
  assert.match(execFileSync('unzip', ['-t', path], { encoding: 'utf8' }), /No errors detected/);
});
