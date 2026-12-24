// SPDX-License-Identifier: GPL-3.0-or-later
// The saved copy is a file PowerPoint opens without repairing it (bug hunt of
// 23 December 2026). Each test names the bug it guards against.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { strToU8 } from 'fflate';
import { b64, box, deckFiles, edit, engine, onSlide, para, part, run } from './deck.mjs';

const { call, apply } = engine();
const P188 = 'http://schemas.microsoft.com/office/powerpoint/2018/8/main';
const REL_2018 = 'http://schemas.microsoft.com/office/2018/10/relationships';
const PERSON = '{11111111-2222-4333-8444-555555555555}';
const overlong = (id) => box({ id, name: 'Long', y: 5000000, cx: 3000000, cy: 1500000, paras: para(run('Many words that need room on the slide. '.repeat(12), { sz: 1000 })) });

/** A deck in PowerPoint's newer comment format, with one comment by a person on slide 2. */
function modernDeck() {
  const files = onSlide(2, overlong(60));
  files['ppt/authors.xml'] = strToU8(`<p188:authorLst xmlns:p188="${P188}"><p188:author id="${PERSON}" name="Sam" initials="S" userId="S::sam@example.org" providerId="AD"/></p188:authorLst>`);
  files['ppt/comments/modernComment_101_0.xml'] = strToU8(`<p188:cmLst xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p188="${P188}"><p188:cm id="{22222222-2222-4333-8444-555555555555}" authorId="${PERSON}" created="2026-01-02T03:04:05.000"><pc:sldMkLst xmlns:pc="http://schemas.microsoft.com/office/powerpoint/2013/main/command"><pc:docMk/><pc:sldMk cId="0" sldId="257"/></pc:sldMkLst><p188:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-GB"/><a:t>Is this right?</a:t></a:r></a:p></p188:txBody></p188:cm></p188:cmLst>`);
  edit(files, 'ppt/_rels/presentation.xml.rels', (x) => x.replace('</Relationships>', `<Relationship Id="rId901" Type="${REL_2018}/authors" Target="authors.xml"/></Relationships>`));
  edit(files, 'ppt/slides/_rels/slide2.xml.rels', (x) => x.replace('</Relationships>', `<Relationship Id="rId901" Type="${REL_2018}/comments" Target="../comments/modernComment_101_0.xml"/></Relationships>`));
  edit(files, '[Content_Types].xml', (x) => x.replace('</Types>', '<Override PartName="/ppt/authors.xml" ContentType="application/vnd.ms-powerpoint.authors+xml"/><Override PartName="/ppt/comments/modernComment_101_0.xml" ContentType="application/vnd.ms-powerpoint.comments+xml"/></Types>'));
  return files;
}

test('a deck with the newer kind of comments gets that kind, never both', () => {
  // Bug: an old-style comment was written into the newer comments file,
  // which PowerPoint cannot read.
  const { files, result, base64 } = apply(modernDeck(), {}, 2);
  assert.deepEqual(result.commentedSlides, [2]);
  const comments = part(files, 'ppt/comments/modernComment_101_0.xml');
  assert.doesNotMatch(comments, /<p:cm[ >]/);
  assert.match(comments, /Is this right\?/);
  const added = comments.match(/<p188:cm [\s\S]*?<\/p188:cm>/g);
  assert.equal(added.length, 3); // theirs, one about text size and one about long paragraphs
  assert.match(added[1], /The text in "Long" was left at its original size/);
  const [, author] = added[1].match(/authorId="(\{[0-9A-F-]{36}\})"/);
  assert.match(part(files, 'ppt/authors.xml'), new RegExp(`<p188:author id="${author}" name="EverySlide"`.replace(/[{}]/g, '\\$&')));
  assert.equal(files['ppt/commentAuthors.xml'], undefined);
  // A second run leaves the comments as they were.
  const again = apply(Object.fromEntries(Object.entries(files)), {}, 2);
  assert.equal(part(again.files, 'ppt/comments/modernComment_101_0.xml').match(/<p188:cm /g).length, 3);
  assert.ok(base64);
});

test('a deck in the newer format gets a new comments file for a slide that has none', () => {
  const files = modernDeck();
  edit(files, 'ppt/slides/slide3.xml', (x) => x.replace('</p:spTree>', `${overlong(61)}</p:spTree>`));
  const saved = apply(files, {}, 3).files;
  const rels = part(saved, 'ppt/slides/_rels/slide3.xml.rels');
  const [, target] = rels.match(new RegExp(`Type="${REL_2018}/comments" Target="\\.\\./([^"]+)"`));
  assert.match(part(saved, `ppt/${target}`), /<p188:cm /);
  assert.match(part(saved, '[Content_Types].xml'), new RegExp(`PartName="/ppt/${target}" ContentType="application/vnd.ms-powerpoint.comments\\+xml"`));
});

test('parts that start with a byte order mark are read and saved cleanly', () => {
  // Bug: some apps start each part with a byte order mark. The Mac's
  // JavaScript engine kept it as text, giving a second XML declaration.
  const files = deckFiles();
  for (const name of Object.keys(files)) if (/\.(xml|rels)$/.test(name)) files[name] = new Uint8Array([0xef, 0xbb, 0xbf, ...files[name]]);
  const { files: saved, slide } = apply(files, {}, 1);
  assert.equal(slide.match(/<\?xml/g).length, 1);
  assert.doesNotMatch(part(saved, 'ppt/slides/slide1.xml').slice(0, 1), /\uFEFF/);
  assert.equal(call('slide', b64(files), 1).length > 0, true);
});

test('characters XML does not allow never reach the file', () => {
  // Bug: a control character pasted into alt text or a title (Word and PDF
  // text can hold them) made the whole file unreadable.
  const files = deckFiles();
  const image = call('analyse', b64(files), '{}').images.find((i) => i.slide === 2);
  const { slide } = apply(files, {
    altText: { [image.key]: { text: 'A chart\u000Bof \u0000results \uD83D', decorative: false, reviewed: true } },
    titles: { 2: { text: 'Two\u000Blines\nhere \uDE00', reviewed: true } },
  }, 2);
  assert.doesNotMatch(slide, /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFD-\uFFFF]/);
  assert.match(slide, /descr="A chart of results"/);
  assert.match(slide, /<a:t>Two lines here<\/a:t>/);
});

test('new slides get a number PowerPoint allows when the deck uses the highest one', () => {
  // Bug: the new slide's id was the highest plus one, past PowerPoint's limit.
  const files = edit(onSlide(2, overlong(60)), 'ppt/presentation.xml', (x) => x.replace(/<p:sldId id="\d+"/, '<p:sldId id="2147483647"'));
  const { files: saved, result } = apply(files, {}, 2);
  assert.equal(result.slidesAddedAtStart, 1);
  const ids = [...part(saved, 'ppt/presentation.xml').matchAll(/<p:sldId [^>]*?\bid="(\d+)"/g)].map((m) => Number(m[1]));
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.every((id) => id >= 256 && id < 2147483648), ids.join());
});
