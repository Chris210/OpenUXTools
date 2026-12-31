// SPDX-License-Identifier: GPL-3.0-or-later
// Speaking prompts at the top of the speaker notes (speaking-prompts.ts).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { b64, box, deckFiles, edit, engine, para, part, picture, run, slideXml } from './deck.mjs';

const { call, apply } = engine();
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const on = { 'speaking-prompts': true };
const image = (id, alt, name = `Photo ${id}`) => picture({ id, name, y: id * 100000, cx: 900000, cy: 900000 }).replace('descr="A photo"', `descr="${alt}"`);
const title = box({ id: 2, name: 'Title', ph: '<p:ph type="title"/>', paras: para(run('Coasts')) });
/** The problem deck with slide 5 holding only `shapes`, and notes on it when `notes` is given. */
const deck = (shapes, notes) => {
  const files = deckFiles();
  files['ppt/slides/slide5.xml'] = slideXml(title + shapes);
  if (notes === undefined) return files;
  files['ppt/notesSlides/notesSlide9.xml'] = slideXml(notes === null ? '' : box({ id: 2, name: 'Notes', ph: '<p:ph type="body" idx="1"/>', paras: notes }));
  return edit(files, 'ppt/slides/_rels/slide5.xml.rels', (x) => x.replace('</Relationships>', `<Relationship Id="rIdNotes" Type="${REL}/notesSlide" Target="../notesSlides/notesSlide9.xml"/></Relationships>`));
};
const relTarget = (files, rels, kind) => part(files, rels).match(new RegExp(`<Relationship [^>]*relationships/${kind}"[^>]*>`))?.[0].match(/Target="([^"]+)"/)[1];
/** The lines of slide 5's notes in a saved copy. */
const notesOf = (files) => {
  const target = relTarget(files, 'ppt/slides/_rels/slide5.xml.rels', 'notesSlide');
  if (!target) return null;
  return [...part(files, target.replace('../', 'ppt/')).matchAll(/<a:p>(.*?)<\/a:p>|<a:p\/>/gs)].map(([, p = '']) => [...p.matchAll(/<a:t>([^<]*)</g)].map((t) => t[1]).join(''));
};
const item = (result) => result.items.find((i) => i.id === 'speaking-prompts:5');
const HEADING = 'Speaking prompts (EverySlide)';

test('only alt text a person has checked is quoted, and the rest becomes plain reminders', () => {
  const files = deck(image(5, 'Waves on a\n shingle beach') + image(6, '') + image(7, 'photo.png') + image(8, ''));
  const altText = { 's5:6': { text: 'A guess', decorative: false, reviewed: false }, 's5:8': { text: '', decorative: true, reviewed: true } };
  const { result, files: out } = apply(files, { enabled: on, altText });
  assert.deepEqual(notesOf(out), [HEADING, 'Describe the picture: Waves on a shingle beach', 'Say what the 2 pictures show and why they are here.']);
  assert.deepEqual([item(result).status, item(result).count, item(result).left], ['fixed', 2, 0]);
  altText['s5:6'].reviewed = true;
  assert.equal(notesOf(apply(files, { enabled: on, altText }).files)[2], 'Describe the picture: A guess');
});

test('a presentation with no notes gets a notes master, its theme and one page for each slide with prompts', () => {
  const { files } = apply(deck(image(5, 'Waves on shingle')), { enabled: on });
  assert.match(part(files, 'ppt/presentation.xml'), /<\/p:sldMasterIdLst><p:notesMasterIdLst><p:notesMasterId r:id="[^"]+"\/><\/p:notesMasterIdLst>/);
  const types = part(files, '[Content_Types].xml');
  const names = Object.keys(files).filter((n) => /^ppt\/(notesSlides|notesMasters)\/[^/]+\.xml$/.test(n));
  assert.equal(names.filter((n) => n.includes('Master')).length, 1);
  for (const n of names) assert.equal(types.split(`PartName="/${n}"`).length, 2, n);
  const theme = relTarget(files, 'ppt/notesMasters/_rels/notesMaster1.xml.rels', 'theme').replace('../', 'ppt/');
  assert.ok(files[theme] && types.includes(`PartName="/${theme}"`));
  assert.notEqual(theme, relTarget(files, 'ppt/slideMasters/_rels/slideMaster1.xml.rels', 'theme').replace('../', 'ppt/'));
  const page = relTarget(files, 'ppt/slides/_rels/slide5.xml.rels', 'notesSlide').replace('../notesSlides/', 'ppt/notesSlides/_rels/');
  assert.equal(relTarget(files, `${page}.rels`, 'slide'), '../slides/slide5.xml');
  assert.equal(relTarget(files, `${page}.rels`, 'notesMaster'), '../notesMasters/notesMaster1.xml');
});

test('the presenter’s own notes stay below, and a second run changes nothing', () => {
  const first = apply(deck(image(5, 'Waves on shingle'), para(run('Welcome back.')) + para(run('Ask about Dorset.'))), { enabled: on });
  const expected = [HEADING, 'Describe the picture: Waves on shingle', '', 'Welcome back.', 'Ask about Dorset.'];
  assert.deepEqual(notesOf(first.files), expected);
  const again = apply(first.files, { enabled: on });
  assert.deepEqual(notesOf(again.files), expected);
  assert.equal(item(again.result), undefined);
  // Notes with no text, and a notes page with no place for notes, both get the prompts.
  assert.equal(notesOf(apply(deck(image(5, 'Waves on shingle'), '<a:p/>'), { enabled: on }).files).length, 2);
  assert.equal(notesOf(apply(deck(image(5, 'Waves on shingle'), null), { enabled: on }).files).length, 2);
});

test('prompts alone do not count as speaker notes', () => {
  const missing = (files) => call('analyse', b64(files), '{}').items.find((i) => i.checkId === 'speaker-notes').detail;
  const prompted = apply(deck(image(5, 'Waves on shingle')), { enabled: on }).files;
  assert.match(missing(prompted), /slides 2 to 5\./);
  assert.match(missing(deck(image(5, 'x'), para(run('Welcome.')))), /slides 2 to 4\./);
});

test('a picture the notes already describe is left out, and a slide with nothing to describe has no prompts', () => {
  const described = apply(deck(image(5, 'Waves on shingle'), para(run('Here are waves, on shingle: waves on shingle!'))), { enabled: on });
  assert.equal(item(described.result), undefined);
  assert.equal(notesOf(apply(deck(''), { enabled: on }).files), null);
});

test('tables, described groups and undescribed diagrams each get their own words', () => {
  const table = '<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="20" name="Table"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x="0" y="0"/><a:ext cx="10" cy="10"/></p:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblGrid><a:gridCol w="10"/></a:tblGrid><a:tr h="10"><a:tc><a:txBody><a:bodyPr/><a:p/></a:txBody><a:tcPr/></a:tc></a:tr></a:tbl></a:graphicData></a:graphic></p:graphicFrame>';
  const group = (id, descr, shapes) => `<p:grpSp><p:nvGrpSpPr><p:cNvPr id="${id}" name="Group" descr="${descr}"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>${shapes}</p:grpSp>`;
  const circle = (id) => `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Oval"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:prstGeom prst="ellipse"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="003366"/></a:solidFill></p:spPr></p:sp>`;
  const files = deck(table + table.replace('id="20" name="Table"', 'id="21" name="Table" descr="Rainfall by month"') + group(30, 'The water cycle', image(31, 'Cloud')) + group(40, '', circle(41) + circle(42)));
  const lines = item(call('analyse', b64(files), '{}')).suggestion.split('\n');
  assert.deepEqual(lines, ['Say what the table compares and its main point.', 'Describe the table: Rainfall by month', 'Describe the diagram: The water cycle', 'Say what the diagram shows and its main point.']);
});

test('a person’s own wording is used, and can be undone', () => {
  const files = deck(image(5, 'Waves on shingle'));
  const mine = { enabled: on, speakingPrompts: { 5: 'Waves & shingle\u000b\n\n  Ask who has been  ' } };
  const { result, files: out } = apply(files, mine);
  assert.deepEqual(notesOf(out), [HEADING, 'Waves &amp; shingle', 'Ask who has been']);
  assert.ok(result.areas['speaking-prompts:5'].length);
  assert.equal(notesOf(apply(files, { enabled: on, speakingPrompts: { 5: ' \n' } }).files)[1], 'Describe the picture: Waves on shingle');
  const undone = apply(files, { ...mine, excluded: ['speaking-prompts:5'] });
  assert.equal(item(undone.result).status, 'excluded');
  assert.equal(notesOf(undone.files), null);
  assert.equal(item(apply(files).result).status, 'off');
});
