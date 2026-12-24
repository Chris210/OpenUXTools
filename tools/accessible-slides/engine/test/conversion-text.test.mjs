// SPDX-License-Identifier: GPL-3.0-or-later
// Lists, sentences and emphasis keep their words, numbers and layout (bug
// hunt of 23 December 2026). Each test names the bug it guards against.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { b64, box, deckFiles, edit, engine, names, onSlide, para, run, shapeXml, slideXml } from './deck.mjs';

const { call, apply } = engine();
const only = (...ids) => ({ enabled: Object.fromEntries(call('catalogue').checks.map((c) => [c.id, ids.includes(c.id)])) });
const texts = (xml) => [...xml.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => m[1]);
const TITLE = box({ id: 2, name: 'Title 1', ph: '<p:ph type="title"/>', paras: para(run('Ethics')) });
const LONG = 'This level one bullet is long enough to wrap over two lines on a half-width box';
/** The deck with slide 5 holding a title and one list; `after` is timing. */
const listDeck = (paras, after = '') => {
  const files = deckFiles();
  files['ppt/slides/slide5.xml'] = slideXml(TITLE + box({ id: 3, name: 'List', ph: '<p:ph idx="1"/>', x: 838200, y: 1825625, cx: 5875361, cy: 4351338, paras }), after);
  return files;
};

test('a real bullet gets room beside it when the typed one had no indent', () => {
  // Bug: PowerPoint writes marL="0" indent="0" when bullets are turned off,
  // and that was kept, so the new bullet was drawn against the first letter.
  const none = '<a:pPr marL="0" indent="0"><a:buNone/></a:pPr>';
  const files = onSlide(2, box({ id: 60, name: 'Typed', y: 4500000, paras: para(run('• One'), none) + para(run('• Two'), none) }));
  const typed = shapeXml(apply(files, only('headings-lists'), 2).slide, 'Typed');
  assert.equal(typed.match(/<a:pPr marL="342900" indent="-342900">/g)?.length, 2);
  // The same for paragraphs turned into bullet points.
  const long = onSlide(2, box({ id: 60, name: 'Prose', y: 4500000, cy: 1800000, paras: para(run('One is here. Two is here. Three is here.', { sz: 1800 }), none) }));
  const prose = shapeXml(apply(long, only('paragraph-bullets'), 2).slide, 'Prose');
  assert.equal(prose.match(/<a:pPr marL="342900" indent="-342900">/g)?.length, 3);
});

test('a new bullet replaces the paragraph’s other bullet settings, so the file stays valid', () => {
  // Bug: a bullet font set to follow the text (a:buFontTx), or a picture
  // bullet, was left beside the new one. Two of either is not allowed, and
  // PowerPoint offers to repair the file.
  const files = onSlide(2, box({ id: 60, name: 'Typed', y: 4500000, paras: para(run('• One'), '<a:pPr><a:buFontTx/><a:buNone/></a:pPr>') + para(run('• Two')) }));
  const typed = shapeXml(apply(files, only('headings-lists'), 2).slide, 'Typed');
  assert.doesNotMatch(typed, /buFontTx/);
  assert.equal(typed.match(/<a:buFont /g).length, 2);
});

test('a sentence of figures is kept when a paragraph becomes bullet points', () => {
  // Bug: a "sentence" with no letters, such as "45%.", was thrown away.
  const files = onSlide(2, box({ id: 60, name: 'Prose', y: 4000000, cy: 2400000, paras: para(run('Use went up. 45%. Nobody expected that. We will ask why.', { sz: 1800 })) }));
  const prose = shapeXml(apply(files, only('paragraph-bullets'), 2).slide, 'Prose');
  assert.deepEqual(texts(prose), ['Use went up. 45%.', 'Nobody expected that.', 'We will ask why.']);
});

test('justified right-to-left text is aligned to the right, where it starts', () => {
  // Bug: justified Arabic and Hebrew paragraphs were moved to the left.
  const files = onSlide(2, box({ id: 60, name: 'Arabic', y: 4500000, paras: para(run('مرحبا بكم'), '<a:pPr algn="just" rtl="1"/>') + para(run('Hello'), '<a:pPr algn="just"/>') }));
  const arabic = shapeXml(apply(files, only('left-aligned'), 2).slide, 'Arabic');
  assert.match(arabic, /<a:pPr algn="r" rtl="1"\/>[\s\S]*<a:pPr algn="l"\/>/);
});

test('italics are switched off even where the template sets them', () => {
  // Bug: the run's own italic was removed, so text in a style that is itself
  // italic went back to italic.
  const files = onSlide(2, box({ id: 60, name: 'Quote', y: 4500000, paras: para(run('Stressed', { attrs: ' i="1"' })) })
    .replace('<a:lstStyle/>', '<a:lstStyle><a:lvl1pPr><a:defRPr i="1"/></a:lvl1pPr></a:lstStyle>'));
  assert.match(shapeXml(apply(files, only('bold-emphasis'), 2).slide, 'Quote'), /<a:rPr [^>]*i="0"/);
});

test('a numbered list carries on counting on the slide it continues on', () => {
  // Bug: PowerPoint numbers each text box from 1, so points 5 and 6 became
  // points 1 and 2 of the new slide.
  const number = '<a:pPr marL="514350" indent="-514350"><a:buFont typeface="+mj-lt"/><a:buAutoNum type="arabicPeriod"/></a:pPr>';
  const { pages } = apply(listDeck(Array.from({ length: 8 }, (_, n) => para(run(`Point ${n + 1}: ${LONG}`), number)).join('')), {}, 5);
  assert.ok(pages.length >= 2);
  let next = 1;
  for (const page of pages) {
    const list = shapeXml(page, 'List');
    const starts = [...list.matchAll(/<a:buAutoNum ([^>]*)\/>/g)].map((m) => Number(m[1].match(/startAt="(\d+)"/)?.[1] ?? 1));
    assert.deepEqual(starts, starts.map(() => next), 'every point of the list has the same start, as PowerPoint writes it');
    next += starts.length;
  }
  assert.equal(next, 9);
});

test('point-by-point animations follow their points when a list is split', () => {
  // Bug: the animations of a split list still named the old paragraph
  // positions, so clicks did nothing on the first slide and brought in the
  // wrong points on the next.
  const effect = (n, id) => `<p:par><p:cTn id="${id}" fill="hold"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst><p:childTnLst><p:par><p:cTn id="${id + 1}" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst><p:par><p:cTn id="${id + 2}" presetID="1" presetClass="entr" presetSubtype="0" fill="hold" grpId="0" nodeType="clickEffect"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst><p:set><p:cBhvr><p:cTn id="${id + 3}" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn><p:tgtEl><p:spTgt spid="3"><p:txEl><p:pRg st="${n}" end="${n}"/></p:txEl></p:spTgt></p:tgtEl><p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set></p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>`;
  const timing = `<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst><p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>${Array.from({ length: 8 }, (_, n) => effect(n, 3 + n * 4)).join('')}</p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst><p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq></p:childTnLst></p:cTn></p:par></p:tnLst><p:bldLst><p:bldP spid="3" grpId="0" build="p"/></p:bldLst></p:timing>`;
  const paras = Array.from({ length: 8 }, (_, n) => para(run(`Point ${n + 1}: ${LONG}`))).join('');
  const { pages } = apply(listDeck(paras, timing), { enabled: { 'reduce-motion': false } }, 5);
  assert.ok(pages.length >= 2);
  for (const page of pages) {
    const count = shapeXml(page, 'List').match(/<a:p>/g).length;
    const ranges = [...page.matchAll(/<p:pRg st="(\d+)" end="(\d+)"\/>/g)].map((m) => [Number(m[1]), Number(m[2])]);
    assert.deepEqual(ranges, Array.from({ length: count }, (_, n) => [n, n]));
    assert.equal(page.match(/nodeType="clickEffect"/g).length, count, 'one click for each point');
  }
});

test('animations still match when one paragraph becomes several bullet points', () => {
  // Bug: later paragraphs moved down but their animations did not.
  const target = (n, id) => `<p:par><p:cTn id="${id}" fill="hold" nodeType="clickEffect"><p:childTnLst><p:set><p:cBhvr><p:cTn id="${id + 1}" dur="1"/><p:tgtEl><p:spTgt spid="60"><p:txEl><p:pRg st="${n}" end="${n}"/></p:txEl></p:spTgt></p:tgtEl></p:cBhvr></p:set></p:childTnLst></p:cTn></p:par>`;
  const timing = `<p:timing><p:tnLst><p:par><p:cTn id="1" nodeType="tmRoot"><p:childTnLst>${target(0, 2)}${target(1, 4)}</p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>`;
  const files = deckFiles();
  files['ppt/slides/slide5.xml'] = slideXml(box({ id: 60, name: 'Prose', y: 1500000, cy: 4000000, paras: para(run('One is here. Two is here. Three is here.', { sz: 1800 })) + para(run('Last', { sz: 1800 })) }), timing);
  const { slide } = apply(files, only('paragraph-bullets'), 5);
  assert.deepEqual([...slide.matchAll(/<p:pRg st="(\d+)" end="(\d+)"\/>/g)].map((m) => m.slice(1).join('-')), ['0-2', '3-3']);
});

test('English text the app added never becomes the language of the deck', () => {
  // Bug: a second conversion took the language of the "Slides to review"
  // slide, in English, for the deck's, and tagged every untagged slide with it.
  const files = deckFiles();
  for (const name of Object.keys(files)) if (/^ppt\/(slides\/slide\d+|presentation)\.xml$/.test(name)) edit(files, name, (x) => x.replace(/ lang="[^"]*"/g, ''));
  const bullets = Array.from({ length: 14 }, (_, i) => `<a:p><a:r><a:t>要点${i + 1}</a:t></a:r></a:p>`).join('');
  files['ppt/slides/slide5.xml'] = slideXml(
    box({ id: 2, name: 'Title', cy: 900000, y: 300000, ph: '<p:ph type="title"/>', paras: '<a:p><a:r><a:t>很长的列表</a:t></a:r></a:p>' })
    + box({ id: 3, name: 'List', cy: 4500000, ph: '<p:ph idx="1"/>', paras: bullets })
    + box({ id: 4, name: 'Full', x: 8000000, y: 5000000, cx: 3000000, cy: 1500000, paras: `<a:p><a:r><a:rPr sz="1000"/><a:t>${'很多文字需要更多的空间。'.repeat(30)}</a:t></a:r></a:p>` }));
  const first = apply(files, {}, 5);
  assert.ok(first.slides.some((s) => s.includes('Slides to review')));
  assert.ok(first.slides.some((s) => s.includes(' (continued')));
  const again = call('apply', first.base64, '{}', names);
  assert.deepEqual(again.items.filter((i) => i.checkId === 'language' && i.changed), []);
  assert.deepEqual([...new Set(call('analyse', first.base64, '{}').slides.map((s) => s.lang))], ['']);
});

test('a long list on a slide with a link to another slide can still be split', () => {
  // Bug: a link to another slide stopped the split, so the text was given
  // back its small size instead of moving onto a new slide.
  const files = listDeck(Array.from({ length: 8 }, (_, n) => para(run(`Point ${n + 1}: ${LONG}`))).join('')
    + para(run('See slide 1', { fill: '<a:hlinkClick r:id="rId90" action="ppaction://hlinksldjump"/>' })));
  edit(files, 'ppt/slides/_rels/slide5.xml.rels', (x) => x.replace('</Relationships>', '<Relationship Id="rId90" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slide1.xml"/></Relationships>'));
  const { pages, files: saved } = apply(files, {}, 5);
  assert.ok(pages.length > 1);
  assert.match(pages.at(-1), /r:id="rId90"[^>]*action="ppaction:\/\/hlinksldjump"/);
  const rels = Object.keys(saved).filter((n) => /slides\/_rels/.test(n) && new TextDecoder().decode(saved[n]).includes('Id="rId90"'));
  assert.equal(rels.length, pages.length);
  assert.ok(rels.every((n) => /Id="rId90"[^>]*Target="slide1\.xml"/.test(new TextDecoder().decode(saved[n]))));
});
