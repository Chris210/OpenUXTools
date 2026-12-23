// SPDX-License-Identifier: GPL-3.0-or-later
// Large decks (Chris's 215 MB lecture with six videos, 23 December 2026).
// The Mac app sends the engine a deck whose pictures, video and sound are
// empty, and puts them back afterwards (macos DeckPackage.swift, tested in
// macos/Tests). That is safe only while the engine never needs their bytes,
// which these tests hold it to.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { fixture, loadEngine } from './harness.mjs';

const { call } = loadEngine();
const names = JSON.stringify({ fileName: 'deck.pptx', outputName: 'deck-accessible.pptx', date: '23 December 2026' });
const base64 = (files) => Buffer.from(zipSync(files)).toString('base64');
const unzip = (text) => unzipSync(Buffer.from(text, 'base64'));
const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
/** Parts the engine reads; must match DeckPackage.engineReads. */
const engineReads = (name) => /\.(xml|rels|vml|gif)$/i.test(name);
const VIDEO = new Uint8Array(200_000).map((_, i) => (i * 31) % 251);

/** The sample deck with a video on slide 1, as PowerPoint and Keynote write one. */
function deckWithVideo() {
  const files = unzipSync(fixture('problem-deck.pptx'));
  const poster = Object.keys(files).find((n) => /^ppt\/media\/.*\.(png|jpe?g)$/.test(n));
  files['ppt/media/media1.mp4'] = VIDEO;
  const rels = 'ppt/slides/_rels/slide1.xml.rels';
  files[rels] = strToU8(strFromU8(files[rels]).replace('</Relationships>',
    `<Relationship Id="rId91" Type="http://schemas.microsoft.com/office/2007/relationships/media" Target="../media/media1.mp4"/><Relationship Id="rId92" Type="${R}/video" Target="../media/media1.mp4"/><Relationship Id="rId93" Type="${R}/image" Target="../media/${poster.split('/').pop()}"/></Relationships>`));
  const slide = 'ppt/slides/slide1.xml';
  files[slide] = strToU8(strFromU8(files[slide])
    .replace('</p:spTree>', `<p:pic><p:nvPicPr><p:cNvPr id="901" name="Lecture.mp4"/><p:cNvPicPr/><p:nvPr><a:videoFile xmlns:r="${R}" r:link="rId92"/><p:extLst><p:ext uri="{DAA4B4D4-6D71-4841-9C94-3DE7FCFB9230}"><p14:media xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main" xmlns:r="${R}" r:embed="rId91"/></p:ext></p:extLst></p:nvPr></p:nvPicPr><p:blipFill><a:blip xmlns:r="${R}" r:embed="rId93"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="914400" cy="914400"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic></p:spTree>`)
    .replace('</p:sld>', '<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst><p:video><p:cMediaNode vol="80000"><p:cTn id="2" fill="hold" display="0"/><p:tgtEl><p:spTgt spid="901"/></p:tgtEl></p:cMediaNode></p:video></p:childTnLst></p:cTn></p:par></p:tnLst></p:timing></p:sld>'));
  return { files, poster };
}

const withoutMedia = (files) => Object.fromEntries(Object.entries(files).map(([n, d]) => [n, engineReads(n) ? d : new Uint8Array()]));

test('the checks find the same things when pictures and video are empty', () => {
  const { files } = deckWithVideo();
  const whole = call('analyse', base64(files), '{}');
  assert.ok(whole.images.some((i) => i.kind === 'video'), 'the sample deck has a video');
  assert.deepEqual(call('analyse', base64(withoutMedia(files)), '{}'), whole);
});

test('the fixes are the same when pictures and video are empty, and every part is still listed', () => {
  const { files } = deckWithVideo();
  const whole = call('apply', base64(files), '{}', names);
  const light = call('apply', base64(withoutMedia(files)), '{}', names);
  const a = unzip(whole.fileBase64);
  const b = unzip(light.fileBase64);
  assert.deepEqual(Object.keys(b), Object.keys(a));
  for (const name of Object.keys(a)) {
    if (engineReads(name)) assert.equal(strFromU8(b[name]), strFromU8(a[name]), name);
    else {
      // Still under the name it had in the original, so the app can put it back.
      assert.equal(b[name].length, 0, `${name} stays empty`);
      assert.deepEqual(a[name], files[name], `${name} is the original's`);
    }
  }
  assert.deepEqual({ ...light, fileBase64: '' }, { ...whole, fileBase64: '' });
});

test('a one-slide preview shows the poster picture and leaves the video out', () => {
  const { files, poster } = deckWithVideo();
  const deck = base64(files);
  const copy = unzip(call('slide', deck, 1));
  assert.ok(!copy['ppt/media/media1.mp4'], 'the video is not in the preview');
  assert.ok(copy[poster], 'the poster picture is');
  const slide = strFromU8(copy['ppt/slides/slide1.xml']);
  const rels = strFromU8(copy['ppt/slides/_rels/slide1.xml.rels']);
  assert.match(slide, /name="Lecture\.mp4"/);
  assert.doesNotMatch(slide, /videoFile|p14:media|<p:timing/);
  assert.doesNotMatch(rels, /media1\.mp4/);
  for (const [, id] of slide.matchAll(/r:(?:embed|link|id)="([^"]+)"/g)) assert.ok(rels.includes(`Id="${id}"`), `${id} has a target`);
});

test('the saved copy keeps the video', () => {
  const { files } = deckWithVideo();
  const out = unzip(call('apply', base64(files), '{}', names).fileBase64);
  assert.deepEqual(out['ppt/media/media1.mp4'], VIDEO);
  assert.match(strFromU8(out['ppt/slides/slide1.xml']), /videoFile/);
});
