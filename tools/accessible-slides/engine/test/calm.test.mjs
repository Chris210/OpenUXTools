// SPDX-License-Identifier: GPL-3.0-or-later
// Tests for the calmer, more predictable slide changes added in December
// 2026 (pattern fills, calmer colours, sound effects, long sentences, figures
// of speech, consistent layout, overview slide, busy slides by object count),
// and for bugs found by running the engine on real lecture decks.
// Run with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { fixture, loadEngine } from './harness.mjs';

const { call } = loadEngine();
const names = JSON.stringify({ fileName: 'deck.pptx', outputName: 'deck-accessible.pptx', date: '15 December 2026' });
const b64 = (files) => Buffer.from(zipSync(files)).toString('base64');
const unzip = (base64) => unzipSync(Buffer.from(base64, 'base64'));
const text = (files, name) => strFromU8(files[name]);
const xfrm = (x, y, cx, cy) => `<a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>`;
const fresh = () => unzipSync(fixture('problem-deck.pptx'));
const edit = (files, slide, fn) => {
  const name = `ppt/slides/slide${slide}.xml`;
  files[name] = strToU8(fn(text(files, name)));
  return files;
};
const addShapes = (files, slide, xml) => edit(files, slide, (s) => s.replace('</p:spTree>', `${xml}</p:spTree>`));
const textBox = (id, words, { x = 400000, y = 1600000, cx = 8000000, cy = 900000 } = {}) =>
  `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Text ${id}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm(x, y, cx, cy)}</p:spPr>` +
  `<p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-GB" sz="2800"/><a:t>${words}</a:t></a:r></a:p></p:txBody></p:sp>`;
const shape = (id, fillXml, { x = 600000, y = 4200000, cx = 3000000, cy = 1800000 } = {}) =>
  `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Shape ${id}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm(x, y, cx, cy)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>${fillXml}</p:spPr></p:sp>`;
const pattern = (prst, fg, bg) => `<a:pattFill prst="${prst}"><a:fgClr><a:srgbClr val="${fg}"/></a:fgClr><a:bgClr><a:srgbClr val="${bg}"/></a:bgClr></a:pattFill>`;
const ids = (items) => new Set(items.map((i) => i.id));
const statusOf = (items, id) => items.find((i) => i.id === id)?.status;

// --- Catalogue and "Helps" tags ------------------------------------------------

test('every change has a known group, and "Helps" tags only on neurodivergent changes', () => {
  const { checks, groups } = call('catalogue');
  const groupNames = new Set(groups.map((g) => g.name));
  for (const c of checks) {
    assert.ok(groupNames.has(c.group), `${c.id} group ${c.group}`);
    assert.ok(Array.isArray(c.helps), c.id);
    assert.ok(c.helps.every((h) => ['autistic', 'dyslexic', 'adhd'].includes(h)), c.id);
    if (c.standard === 'wcag') assert.deepEqual(c.helps, [], c.id);
  }
  const autistic = checks.filter((c) => c.helps.includes('autistic')).map((c) => c.id).sort();
  assert.deepEqual(autistic, ['background-colour', 'busy-slides', 'calm-colours', 'consistent-layout', 'figurative-language', 'long-sentences', 'paragraph-bullets', 'pattern-fills', 'plain-backgrounds', 'reduce-motion', 'reward-symbols', 'sound-effects']);
  assert.deepEqual(checks.filter((c) => c.group === 'Language').map((c) => c.id), ['long-sentences', 'reading-level', 'figurative-language', 'paragraph-bullets']);
});

// --- Pattern fills -------------------------------------------------------------

test('patterned fills in shapes and table cells become a plain colour, once', () => {
  const table = `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="61" name="Table 60"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x="6000000" y="4200000"/><a:ext cx="4000000" cy="800000"/></p:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr/><a:tblGrid><a:gridCol w="4000000"/></a:tblGrid><a:tr h="800000"><a:tc><a:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-GB"/><a:t>Cell</a:t></a:r></a:p></a:txBody><a:tcPr>${pattern('dkDnDiag', '000000', 'FFFFFF')}</a:tcPr></a:tc></a:tr></a:tbl></a:graphicData></a:graphic></p:graphicFrame>`;
  const files = addShapes(fresh(), 5, shape(60, pattern('pct20', '000000', 'FFFFFF')) + table);
  const deck = b64(files);
  assert.ok(ids(call('analyse', deck, '{}').items).has('pattern-fills:5'));
  const result = call('apply', deck, '{}', names);
  assert.equal(statusOf(result.items, 'pattern-fills:5'), 'fixed');
  const slide = text(unzip(result.fileBase64), 'ppt/slides/slide5.xml');
  assert.doesNotMatch(slide, /pattFill/);
  // 20% black dots on white look like a light grey: 80% of 255 = 204 (CC).
  assert.match(slide, /name="Shape 60".*?<a:srgbClr val="CCCCCC"\/>/s);
  assert.ok(!ids(call('analyse', result.fileBase64, '{}').items).has('pattern-fills:5'));
});

// --- Calm colours ----------------------------------------------------------------

test('calmer colours soften large bright shapes only when switched on', () => {
  const deck = b64(addShapes(fresh(), 5, shape(62, '<a:solidFill><a:srgbClr val="FF0000"/></a:solidFill>') + shape(63, '<a:solidFill><a:srgbClr val="FF0000"/></a:solidFill>', { cx: 200000, cy: 200000 })));
  const off = call('apply', deck, '{}', names);
  assert.equal(statusOf(off.items, 'calm-colours:5'), 'off');
  assert.match(text(unzip(off.fileBase64), 'ppt/slides/slide5.xml'), /FF0000/);
  const on = call('apply', deck, JSON.stringify({ enabled: { 'calm-colours': true } }), names);
  assert.equal(statusOf(on.items, 'calm-colours:5'), 'needs-review');
  assert.equal(on.items.find((i) => i.id === 'calm-colours:5').count, 1, 'the small shape is not counted');
  const slide = text(unzip(on.fileBase64), 'ppt/slides/slide5.xml');
  assert.match(slide, /name="Shape 62".*?<a:srgbClr val="BF4040"\/>/s); // same hue, 50% saturation
  assert.match(slide, /name="Shape 63".*?FF0000/s);
});

// --- Sound effects and autoplay ---------------------------------------------------

const transitionWithSound = '<p:transition><p:sndAc><p:stSnd><p:snd r:embed="rId9" name="applause.wav"/></p:stSnd></p:sndAc></p:transition>';
const animationWithSound = (autoplay) =>
  '<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>' +
  '<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>' +
  // Click group 1: an entrance effect with a sound effect.
  '<p:par><p:cTn id="3" fill="hold"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst><p:childTnLst><p:par><p:cTn id="4" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>' +
  '<p:par><p:cTn id="5" presetID="10" presetClass="entr" nodeType="clickEffect" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>' +
  '<p:set><p:cBhvr><p:cTn id="6" dur="1" fill="hold"/><p:tgtEl><p:spTgt spid="3"/></p:tgtEl><p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set>' +
  '<p:audio><p:cMediaNode vol="80000"><p:cTn id="7" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn><p:tgtEl><p:sndTgt r:embed="rId9" name="whoosh.wav"/></p:tgtEl></p:cMediaNode></p:audio>' +
  '</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>' +
  (autoplay
    ? '<p:par><p:cTn id="8" fill="hold"><p:stCondLst><p:cond delay="indefinite"/><p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond></p:stCondLst><p:childTnLst><p:par><p:cTn id="9" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>' +
      '<p:par><p:cTn id="10" presetID="1" presetClass="mediacall" nodeType="afterEffect" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst><p:cmd type="call" cmd="playFrom(0.0)"><p:cBhvr><p:cTn id="11" dur="5000" fill="hold"/><p:tgtEl><p:spTgt spid="2"/></p:tgtEl></p:cBhvr></p:cmd></p:childTnLst></p:cTn></p:par>' +
      '</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>'
    : '') +
  '</p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst><p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq>' +
  '</p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>';

test('transition and animation sounds are removed, keeping the animation when motion stays', () => {
  const files = edit(fresh(), 5, (s) => s.replace('<p:clrMapOvr>', '<p:clrMapOvr>').replace('</p:cSld>', '</p:cSld>').replace('</p:clrMapOvr>', `</p:clrMapOvr>${transitionWithSound}${animationWithSound(false)}`));
  const deck = b64(files);
  const found = call('analyse', deck, '{}').items.find((i) => i.id === 'sound-effects:5');
  assert.match(found.detail, /1 transition sound and 1 animation sound/);
  // Reduce motion off, so the animation itself must survive.
  const result = call('apply', deck, JSON.stringify({ enabled: { 'reduce-motion': false } }), names);
  assert.equal(statusOf(result.items, 'sound-effects:5'), 'fixed');
  const slide = text(unzip(result.fileBase64), 'ppt/slides/slide5.xml');
  assert.doesNotMatch(slide, /sndAc|sndTgt|p:audio/);
  assert.match(slide, /presetClass="entr"/);
  assert.match(slide, /<p:transition\/>|<p:transition><\/p:transition>/);
  assert.ok(!ids(call('analyse', result.fileBase64, '{}').items).has('sound-effects:5'));
});

test('a video that starts by itself is listed, not changed', () => {
  const files = edit(fresh(), 5, (s) => s.replace('</p:clrMapOvr>', `</p:clrMapOvr>${animationWithSound(true)}`));
  const result = call('apply', b64(files), JSON.stringify({ enabled: { 'reduce-motion': false } }), names);
  const item = result.items.find((i) => i.id === 'sound-effects:5');
  assert.match(item.detail, /1 video or sound starts playing by itself/);
  assert.match(text(unzip(result.fileBase64), 'ppt/slides/slide5.xml'), /playFrom/);
  // Played on click: not listed.
  const onClick = edit(fresh(), 5, (s) => s.replace('</p:clrMapOvr>', `</p:clrMapOvr>${animationWithSound(true).replace('<p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond>', '')}`));
  const again = call('analyse', b64(onClick), '{}').items.find((i) => i.id === 'sound-effects:5');
  assert.doesNotMatch(again.detail, /by itself/);
});

// --- Language ----------------------------------------------------------------------

test('long sentences and figures of speech are listed, and the wording is never changed', () => {
  const long = 'This very long sentence keeps going with many extra words so that students who read it on the slide lose track of the point.';
  const short = 'Short sentences are easier to read. They help everyone.';
  const idiom = 'Writing the proposal is a piece of cake if you think outside the box. Cake is served at noon.';
  const deck = b64(addShapes(fresh(), 5, textBox(64, long) + textBox(65, short, { y: 2600000 }) + textBox(66, idiom, { y: 3600000 })));
  const result = call('apply', deck, '{}', names);
  const sentences = result.items.find((i) => i.id === 'long-sentences:5');
  assert.equal(sentences.status, 'flag');
  assert.equal(sentences.count, 1);
  assert.match(sentences.detail, /more than 20 words, starting “This very long sentence/);
  const figures = result.items.find((i) => i.id === 'figurative-language:5');
  assert.equal(figures.status, 'flag');
  assert.equal(figures.count, 2);
  assert.match(figures.detail, /“piece of cake” \(plainer: “easy”\)/);
  assert.match(figures.detail, /“think outside the box”/);
  const slide = text(unzip(result.fileBase64), 'ppt/slides/slide5.xml');
  assert.ok(slide.includes('piece of cake') && slide.includes('lose track of the point.'));
  // The threshold can be changed.
  const relaxed = call('analyse', deck, JSON.stringify({ settings: { longSentenceWords: 30 } }));
  assert.ok(!ids(relaxed.items).has('long-sentences:5'));
});

// --- Consistent layout ---------------------------------------------------------------

test('a title moved away from the template goes back when nothing is in the way', () => {
  const files = edit(fresh(), 5, (s) => s.replace('<p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr/>', `<p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr>${xfrm(457200, 5200000, 8229600, 1143000)}</p:spPr>`));
  const result = call('apply', b64(files), '{}', names);
  assert.equal(statusOf(result.items, 'consistent-layout:5'), 'needs-review');
  const slide = text(unzip(result.fileBase64), 'ppt/slides/slide5.xml');
  assert.match(slide, /<p:ph type="title"\/><\/p:nvPr><\/p:nvSpPr><p:spPr\/>|<p:ph type="title"\/><\/p:nvPr><\/p:nvSpPr><p:spPr><\/p:spPr>/);
  assert.ok(!ids(call('analyse', result.fileBase64, '{}').items).has('consistent-layout:5'));
});

test('a moved title is only listed when going back would cover something', () => {
  let files = edit(fresh(), 5, (s) => s.replace('<p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr/>', `<p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr>${xfrm(457200, 5200000, 8229600, 1143000)}</p:spPr>`));
  files = addShapes(files, 5, textBox(67, 'Logo strip', { x: 457200, y: 300000, cx: 8000000, cy: 600000 }));
  const result = call('apply', b64(files), '{}', names);
  assert.equal(statusOf(result.items, 'consistent-layout:5'), 'flag');
  assert.match(text(unzip(result.fileBase64), 'ppt/slides/slide5.xml'), /y="5200000"/);
});

// --- Overview slide -------------------------------------------------------------------

function withSections(files) {
  const name = 'ppt/presentation.xml';
  const sections = '<p:extLst><p:ext uri="{521415D9-36F7-43E2-AB2F-B90AF26B5E84}"><p14:sectionLst xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main">' +
    '<p14:section name="Planning" id="{11111111-1111-1111-1111-111111111111}"><p14:sldIdLst><p14:sldId id="256"/><p14:sldId id="257"/></p14:sldIdLst></p14:section>' +
    '<p14:section name="Interviews" id="{22222222-2222-2222-2222-222222222222}"><p14:sldIdLst><p14:sldId id="258"/><p14:sldId id="259"/></p14:sldIdLst></p14:section>' +
    '<p14:section name="Ethics" id="{33333333-3333-3333-3333-333333333333}"><p14:sldIdLst><p14:sldId id="260"/></p14:sldIdLst></p14:section>' +
    '</p14:sectionLst></p:ext></p:extLst>';
  files[name] = strToU8(text(files, name).replace('</p:presentation>', `${sections}</p:presentation>`));
  return files;
}

test('the overview slide lists the sections at the start, numbered with the rest, and is added once', () => {
  const deck = b64(withSections(fresh()));
  const options = JSON.stringify({ enabled: { 'overview-slide': true, 'slide-numbers': true } });
  const result = call('apply', deck, options, names);
  assert.equal(statusOf(result.items, 'overview-slide:0'), 'fixed');
  const out = unzip(result.fileBase64);
  const pres = text(out, 'ppt/presentation.xml');
  const firstRid = /<p:sldIdLst><p:sldId id="\d+" r:id="(rId\d+)"/.exec(pres)[1];
  const target = new RegExp(`Id="${firstRid}"[^>]*Target="slides/(slide\\d+\\.xml)"|Target="slides/(slide\\d+\\.xml)"[^>]*Id="${firstRid}"`).exec(text(out, 'ppt/_rels/presentation.xml.rels'));
  const first = text(out, `ppt/slides/${target[1] ?? target[2]}`);
  assert.match(first, /In this presentation/);
  assert.match(first, /<a:t>Planning<\/a:t>.*<a:t>Interviews<\/a:t>.*<a:t>Ethics<\/a:t>/s);
  assert.match(first, /Slide 1 of 6/);
  assert.match(text(out, 'ppt/slides/slide1.xml'), /Slide 2 of 6/);
  assert.match(text(out, 'ppt/slides/slide5.xml'), /Slide 6 of 6/);
  assert.ok(result.slidesAddedAtStart >= 1);
  // Running again adds no second overview and no new numbers.
  const again = call('apply', result.fileBase64, options, names);
  assert.ok(!again.items.some((i) => i.checkId === 'overview-slide'));
  assert.ok(!again.items.some((i) => i.checkId === 'slide-numbers' && i.status === 'fixed'));
  assert.equal(again.slidesAddedAtStart, 0);
});

test('without sections, the overview lists slides that use a divider or chapter layout', () => {
  // Found on real lecture decks: templates call their section slides
  // "Divider" or "Chapter Title", not PowerPoint's Section Header.
  const files = fresh();
  const name = 'ppt/slideLayouts/slideLayout2.xml';
  files[name] = strToU8(text(files, name).replace(/<p:cSld name="[^"]*"/, '<p:cSld name="Divider"'));
  const item = call('analyse', b64(files), '{}').items.find((i) => i.id === 'overview-slide:0');
  assert.match(item.detail, /listing “[^”]*”, “Analysis”, “Ethics”/);
  const result = call('apply', b64(files), JSON.stringify({ enabled: { 'overview-slide': true } }), names);
  assert.equal(statusOf(result.items, 'overview-slide:0'), 'fixed');
  assert.equal(result.slidesAddedAtStart >= 1, true);
});

test('the overview never lists the stand-in "Slide N" title of a divider with no words', () => {
  // Found on a real lecture deck: a picture-only divider slide was listed as "Slide 64".
  const files = fresh();
  const name = 'ppt/slideLayouts/slideLayout2.xml';
  files[name] = strToU8(text(files, name).replace(/<p:cSld name="[^"]*"/, '<p:cSld name="Divider"'));
  const rels = 'ppt/slides/_rels/slide2.xml.rels';
  files[rels] = strToU8(text(files, rels).replace(/slideLayout\d+\.xml/, 'slideLayout2.xml'));
  edit(files, 2, (s) => s.replace(/<p:sp>.*<\/p:sp>/s, ''));
  const result = call('apply', b64(files), JSON.stringify({ enabled: { 'overview-slide': true, 'slide-titles': true } }), names);
  const item = result.items.find((i) => i.id === 'overview-slide:0');
  assert.equal(item.status, 'fixed');
  assert.doesNotMatch(item.detail, /Slide \d/);
  assert.doesNotMatch(text(unzip(result.fileBase64), 'ppt/slides/slide1.xml'), /<a:t>Slide 3<\/a:t>/);
});

// --- Busy slides by objects --------------------------------------------------------------

test('busy slides counts objects as well as words', () => {
  const many = Array.from({ length: 7 }, (_, i) => shape(70 + i, '<a:solidFill><a:srgbClr val="DDDDDD"/></a:solidFill>', { x: 300000 + i * 1000000, cx: 900000, cy: 900000 })).join('');
  const deck = b64(addShapes(fresh(), 5, many));
  const item = call('analyse', deck, '{}').items.find((i) => i.id === 'busy-slides:5');
  assert.match(item.detail, /8 objects, more than 6/);
  assert.ok(!call('analyse', deck, JSON.stringify({ settings: { busySlideObjects: 10 } })).items.some((i) => i.id === 'busy-slides:5'));
});

// --- Bugs found on real lecture decks -------------------------------------------------------

test('titles written for untitled slides are never duplicates of each other or of existing titles', () => {
  // Bug: seven untitled slides starting "Your Personas Probably Suck" were all
  // given that title, and a second run then flagged them as duplicates.
  const files = fresh();
  for (const n of [4, 5]) edit(files, n, (s) => s.replace(/<p:sp><p:nvSpPr><p:cNvPr id="2" name="Title 1"\/>.*?<\/p:sp>/s, '').replace('</p:spTree>', `${textBox(90, 'Your personas probably suck')}</p:spTree>`));
  const result = call('apply', b64(files), '{}', names);
  const titles = result.items.filter((i) => i.checkId === 'slide-titles').map((i) => i.suggestion);
  assert.equal(new Set(titles).size, titles.length, titles.join(' | '));
  const again = call('analyse', result.fileBase64, '{}');
  assert.ok(!again.items.some((i) => i.checkId === 'slide-titles'), JSON.stringify(again.items.filter((i) => i.checkId === 'slide-titles')));
});

test('the "Slides to review" slide is not numbered, busy or checked on a second run', () => {
  // Bug: on a second run the review slide got "Slide 1 of 6" and was flagged as busy.
  const long = Array.from({ length: 12 }, (_, i) => `Point ${i + 1} is about something important for the project.`).join(' ');
  const deck = b64(addShapes(fresh(), 5, `<p:sp><p:nvSpPr><p:cNvPr id="91" name="Caption"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm(400000, 6200000, 11000000, 500000)}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-GB" sz="1200"/><a:t>${long}</a:t></a:r></a:p></p:txBody></p:sp>`));
  const options = JSON.stringify({ enabled: { 'slide-numbers': true, 'busy-slides': true } });
  const first = call('apply', deck, options, names);
  assert.equal(first.slidesAddedAtStart, 1, 'expected a review slide');
  const second = call('apply', first.fileBase64, options, names);
  assert.ok(!second.items.some((i) => i.slide === 1 && ['slide-numbers', 'busy-slides', 'long-sentences'].includes(i.checkId)), JSON.stringify(second.items.filter((i) => i.slide === 1)));
});
