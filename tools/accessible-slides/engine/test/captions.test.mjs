// SPDX-License-Identifier: GPL-3.0-or-later
// Captions a person writes or checks are saved with the video.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { b64, deckFiles, edit, engine, part, slideXml } from './deck.mjs';

const { call, apply } = engine();
const video = (id, media) => `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="Video ${id}" descr="A lecture"/><p:cNvPicPr/><p:nvPr><a:videoFile r:link="rId92"/>${media ? `<p:extLst><p:ext uri="{DAA4B4D4-6D71-4841-9C94-3DE7FCFB9230}"><p14:media xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main" r:embed="rId91"/></p:ext></p:extLst>` : ''}</p:nvPr></p:nvPicPr><p:blipFill><a:blip/></p:blipFill><p:spPr/></p:pic>`;
const deck = (shapes) => {
  const files = { ...deckFiles(), 'ppt/slides/slide1.xml': slideXml(shapes), 'ppt/media/media1.mp4': new Uint8Array([1, 2, 3]) };
  return edit(files, 'ppt/slides/_rels/slide1.xml.rels', (x) => x.replace('</Relationships>', '<Relationship Id="rId91" Type="http://schemas.microsoft.com/office/2007/relationships/media" Target="../media/media1.mp4"/><Relationship Id="rId92" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/video" Target="../media/media1.mp4"/></Relationships>'));
};
const srt = '1\r\n00:00:01,000 --> 00:00:02,500\r\nHello & welcome\r\nto the lecture\r\n\r\n2\r\n00:00:03,000 --> 00:00:04,000\r\nLet’s begin\r\n';
const item = (result) => result.items.find((i) => i.id === 'captions:1');

test('captions are saved as WebVTT and linked to the video, and the copy no longer lists it', () => {
  const files = deck(video(5, true));
  assert.equal(call('analyse', b64(files), '{}').images[0].videoPath, 'ppt/media/media1.mp4');
  const { files: out, slide, base64, result } = apply(files, { captions: { 's1:5': { text: srt, lang: 'en-GB', reviewed: true } } });
  assert.equal(part(out, 'ppt/media/captions1.vtt'), 'WEBVTT\n\n00:00:01.000 --> 00:00:02.500\nHello & welcome\nto the lecture\n\n00:00:03.000 --> 00:00:04.000\nLet’s begin\n');
  assert.match(part(out, '[Content_Types].xml'), /PartName="\/ppt\/media\/captions1\.vtt" ContentType="text\/vtt"/);
  const [, id] = slide.match(/<p14:extLst><p:ext uri="\{3AFAAA56-56D3-431D-BCD4-E75A35582382\}"><p173:tracksInfo [^>]*displayLoc="media"[^>]*><p173:trackLst><p173:track id="\{[0-9A-F-]{36}\}" label="British English" lang="en-GB" r:embed="(rId\d+)"\/>/);
  assert.match(part(out, 'ppt/slides/_rels/slide1.xml.rels'), new RegExp(`Id="${id}" Type="http://schemas.microsoft.com/office/2017/04/relationships/track" Target="../media/captions1.vtt"`));
  assert.deepEqual([item(result).status, item(result).left], ['fixed', 0]);
  const again = call('analyse', base64, '{}');
  assert.ok(!again.items.some((i) => i.checkId === 'captions') && !again.images.some((i) => i.videoPath));
});

test('captions nobody checked still ask for a person, and are left out when nobody will', () => {
  const captions = { 's1:5': { text: srt, lang: '', reviewed: false } };
  assert.deepEqual([item(apply(deck(video(5, true)), { captions }).result).status, item(apply(deck(video(5, true)), { captions, suggestAsComments: true }).result).status], ['needs-review', 'flag']);
});

test('one video of two, and one that is not in the deck, stay listed', () => {
  const { result, files } = apply(deck(video(5, true) + video(6, false)), { captions: { 's1:5': { text: srt, lang: 'en-GB', reviewed: true }, 's1:6': { text: srt, lang: 'en-GB', reviewed: true } } });
  assert.deepEqual([item(result).status, item(result).count, item(result).changed, item(result).left], ['needs-review', 2, 1, 1]);
  assert.ok(!files['ppt/media/captions2.vtt']);
});

test('the line that cannot be used is named', () => {
  const read = (text) => call('captions', text);
  assert.deepEqual(read(`WEBVTT - Lecture\n\nNOTE by me\n\n01:00.5 --> 01:02 align:start\nHi\n\n1:00:00.000 --> 1:00:01.000\nBye`), { count: 2, problem: null });
  assert.deepEqual(read('00:01.000 --> 00:02.000\nHi\n\nNo time here'), { count: 1, problem: 5 });
  assert.deepEqual(read('00:02.000 --> 00:01.000\nHi'), { count: 0, problem: 1 });
  assert.deepEqual(read(''), { count: 0, problem: null });
  assert.deepEqual(read('WEBVTT\nKind: captions\n00:01.000 --> 00:02.000\nHi\n\n00:03.000 --> 00:04.000\nBye'), { count: 2, problem: null });
  assert.deepEqual(read('WEBVTT\n\n00:03.000 --> 00:01.000\nBye'), { count: 0, problem: 3 });
});

test('a less-than sign is saved so that players show it, and tags stay', () => {
  const text = '00:01.000 --> 00:02.000\n<v Ann>Is 5 < 6 & <i>a</i> <b?';
  const { files } = apply(deck(video(5, true)), { captions: { 's1:5': { text, lang: 'en-GB', reviewed: true } } });
  assert.ok(part(files, 'ppt/media/captions1.vtt').endsWith('\n<v Ann>Is 5 &lt; 6 & <i>a</i> &lt;b?\n'));
});
