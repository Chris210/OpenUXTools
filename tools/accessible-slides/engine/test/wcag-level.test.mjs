// SPDX-License-Identifier: GPL-3.0-or-later
// The WCAG level chosen in Settings: which checks are made at A, AA and AAA,
// and the checks that depend on it. Run with: npm test
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { XFRM, b64, box, deckFiles, edit, engine, para, rect, run, slideXml } from './deck.mjs';

const { call, apply } = engine();
const { levels, checks } = call('catalogue');
const TITLE = box({ id: 2, name: 'Title', ph: '<p:ph type="title"/>', paras: para(run('A title')) });
const deck = (shapes, after) => ({ ...deckFiles(), 'ppt/slides/slide1.xml': slideXml(TITLE + shapes, after) });
const at = (wcagLevel, more = {}) => ({ ...more, settings: { wcagLevel, ...more.settings } });
const found = (files, level, id, more) => call('analyse', typeof files === 'string' ? files : b64(files), JSON.stringify(at(level, more))).items.find((i) => i.checkId === id && i.slide === 1);
const only = (...ids) => ({ enabled: Object.fromEntries(levels.AAA.map((c) => [c.id, ids.includes(c.id)])) });
const text = (words, more = {}) => box({ id: 3, name: 'Body', y: 1700000, cy: 3000000, paras: para(run(words, more)) });
/** A shape that is a link: a button. */
const button = (id, x, y, size, extra = '') => rect({ id, name: `Button ${id}`, x, y, cx: size, cy: size, fill: '1D1F23' })
  .replace(`name="Button ${id}"/>`, `name="Button ${id}"><a:hlinkClick r:id="" action="ppaction://hlinkshowjump?jump=nextslide"/></p:cNvPr>`) + extra;
const px = 9525;

test('each level has its own checks, and AA is the default', () => {
  assert.deepEqual(checks, levels.AA);
  const wcag = (l) => levels[l].filter((c) => c.standard === 'wcag').map((c) => c.id);
  assert.deepEqual([wcag('A').length, wcag('AA').length, wcag('AAA').length], [12, 16, 26]);
  assert.ok(wcag('A').every((id) => wcag('AA').includes(id)) && wcag('AA').every((id) => wcag('AAA').includes(id)));
  assert.ok(!wcag('A').includes('text-contrast') && !wcag('A').includes('non-text-contrast'));
  // At AAA six changes made for neurodivergent people count as WCAG checks, and none are lost.
  assert.deepEqual(levels.AAA.filter((c) => c.standard === 'wcag' && c.helps.length).map((c) => c.id).sort(), ['figurative-language', 'left-aligned', 'line-spacing', 'reduce-motion', 'slide-numbers', 'sound-effects']);
  for (const l of ['A', 'AA', 'AAA']) for (const c of levels[l]) if (c.standard === 'wcag') assert.match(c.reference, /^SC .* · A{1,3}(, A{1,3})*$/, c.id);
});

test('a check above the level is never made, even when it is switched on', () => {
  const files = deck(text('Pale words', { colour: 'DDDDDD' }));
  const on = { enabled: { 'text-contrast': true } };
  assert.equal(found(files, 'A', 'text-contrast', on), undefined);
  assert.match(apply(files, at('A', on), 1).slide, /val="DDDDDD"/);
  assert.ok(found(files, 'AA', 'text-contrast', on));
});

test('an unknown level is taken as AA', () => {
  const files = deck(text('Pale words', { colour: 'DDDDDD' }));
  assert.deepEqual(found(files, 'B', 'text-contrast'), found(files, 'AA', 'text-contrast'));
});

test('at level A, a gradient behind pale text is kept, because contrast is not corrected', () => {
  const files = edit(deck(text('Pale words', { colour: 'FFFFFF' })), 'ppt/slides/slide1.xml', (x) => x.replace('<p:cSld>', '<p:cSld><p:bg><p:bgPr><a:gradFill><a:gsLst><a:gs pos="0"><a:srgbClr val="000000"/></a:gs><a:gs pos="100000"><a:srgbClr val="222222"/></a:gs></a:gsLst><a:lin ang="0"/></a:gradFill><a:effectLst/></p:bgPr></p:bg>'));
  const { slide, result } = apply(files, at('A'), 1);
  assert.match(slide, /gradFill/);
  assert.equal(result.items.find((i) => i.id === 'plain-backgrounds:1').status, 'flag');
  assert.doesNotMatch(apply(files, at('AA'), 1).slide, /gradFill/);
});

test('contrast reported as fixed really is, on every shade of panel, at AA and AAA', () => {
  for (const [level, ids] of [['AA', ['text-contrast']], ['AAA', ['text-contrast', 'panel-colour']]]) {
    for (let g = 0; g < 256; g += 5) {
      const hex = g.toString(16).padStart(2, '0').repeat(3).toUpperCase();
      const files = deck(rect({ id: 9, name: 'Panel', y: 1500000, cy: 3500000, fill: hex }) + text('Words on a panel', { sz: 1200, colour: '999999' }));
      const again = apply(files, at(level, only(...ids)), 1).base64;
      assert.equal(found(again, level, 'text-contrast'), undefined, `${level} ${hex}`);
    }
  }
});

test('where no colour reaches 7:1, contrast alone never says fixed, but still brings text up to AA', () => {
  const files = deck(rect({ id: 9, name: 'Panel', y: 1500000, cy: 3500000, fill: '777777' }) + text('Words on a panel', { sz: 1200, colour: '999999' }));
  const { result, base64 } = apply(files, at('AAA', only('text-contrast')), 1);
  const item = result.items.find((i) => i.id === 'text-contrast:1');
  assert.equal(item.status, 'needs-review');
  assert.equal(item.changed, 0);
  assert.equal(found(base64, 'AA', 'text-contrast'), undefined);
  assert.equal(levels.AAA.find((c) => c.id === 'panel-colour').automatic, false);
});

test('a slide background or table cell that is a mid-tone is changed too', () => {
  const background = edit(deck(text('Words', { sz: 1200 })), 'ppt/slides/slide1.xml', (x) => x.replace('<p:cSld>', '<p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="777777"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>'));
  const cell = `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="7" name="Table"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x="500000" y="2000000"/><a:ext cx="4000000" cy="500000"/></p:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr/><a:tblGrid><a:gridCol w="4000000"/></a:tblGrid><a:tr h="500000"><a:tc><a:txBody><a:bodyPr/><a:lstStyle/>${para(run('Cell', { sz: 1200 }))}</a:txBody><a:tcPr><a:solidFill><a:srgbClr val="777777"/></a:solidFill></a:tcPr></a:tc></a:tr></a:tbl></a:graphicData></a:graphic></p:graphicFrame>`;
  for (const files of [background, deck(cell)]) {
    assert.ok(found(files, 'AAA', 'panel-colour'));
    const again = apply(files, at('AAA', only('text-contrast', 'panel-colour')), 1).base64;
    assert.equal(found(again, 'AAA', 'text-contrast'), undefined);
  }
});

test('large text that goes back to a small size still has enough contrast', () => {
  // 3.5:1 is enough at 24 pt, but not at the 12 pt the text returns to when it does not fit.
  const files = deck(box({ id: 3, name: 'Body', y: 5900000, cy: 800000, cx: 3000000, paras: para(run('Words that fill the small box right to its end. '.repeat(9), { sz: 1200, colour: '888888' })) }));
  assert.equal(found(apply(files, at('AA'), 1).base64, 'AA', 'text-contrast'), undefined);
});

test('small buttons grow where there is room, and are listed where there is not', () => {
  const pair = deck(button(20, 3000000, 3000000, 12 * px) + button(21, 3000000 + 14 * px, 3000000, 12 * px));
  assert.equal(found(pair, 'A', 'target-size'), undefined);
  assert.equal(found(pair, 'AA', 'target-size').count, 2);
  // On its own, a small button passes AA: 24 pixel circles would not touch.
  const alone = deck(button(20, 3000000, 3000000, 12 * px));
  assert.equal(found(alone, 'AA', 'target-size'), undefined);
  const { base64, slide } = apply(alone, at('AAA', only('target-size')), 1);
  assert.match(slide, new RegExp(`<a:ext cx="${44 * px}" cy="${44 * px}"/>`));
  assert.equal(found(base64, 'AAA', 'target-size'), undefined);
  const boxedIn = deck(rect({ id: 30, name: 'Above', y: 2000000, cy: 999000, fill: '1D1F23' }) + button(20, 3000000, 3000000, 12 * px));
  const listed = apply(boxedIn, at('AAA', only('target-size')), 1).result.items.find((i) => i.id === 'target-size:1');
  assert.equal(listed.status, 'flag');
  assert.equal(listed.changed, 0);
  // A link inside a sentence is exempt.
  assert.equal(found(deck(text('here', { fill: '<a:hlinkClick r:id="rId9"/>', sz: 1200 })), 'AAA', 'target-size'), undefined);
});

test('video and sound are listed at every level, asking for more at each', () => {
  const media = (kind, id) => `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="Clip" descr="A clip"/><p:cNvPicPr/><p:nvPr><a:${kind} r:link="rId9"/></p:nvPr></p:nvPicPr><p:blipFill><a:blip/></p:blipFill><p:spPr>${XFRM(0, 3000000, 900000, 900000)}</p:spPr></p:pic>`;
  const files = deck(media('videoFile', 40) + media('audioFile', 41));
  assert.match(found(files, 'A', 'media-alternatives').detail, /transcript or an audio description/);
  assert.match(found(files, 'AA', 'media-alternatives').detail, /audio description of what/);
  assert.match(found(files, 'AAA', 'media-alternatives').detail, /background sound.*sign language/);
  assert.match(found(files, 'AAA', 'flashing').detail, /however small/);
});

test('pictures of text are listed from the words the Mac read, but not logos or decoration', () => {
  const pic = (extra = '') => deck(`<p:pic><p:nvPicPr><p:cNvPr id="40" name="Scan" descr="A scan">${extra}</p:cNvPr><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId77"/></p:blipFill><p:spPr>${XFRM(0, 3000000, 900000, 900000)}</p:spPr></p:pic>`);
  const linked = (files) => edit(files, 'ppt/slides/_rels/slide1.xml.rels', (x) => x.replace('</Relationships>', '<Relationship Id="rId77" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/scan.png"/></Relationships>'));
  const read = (words) => ({ pictureText: { 'ppt/media/scan.png': words } });
  const files = linked(pic());
  assert.match(found(files, 'AA', 'text-pictures', read('Five words in this picture'))?.detail, /Five words/);
  assert.equal(found(files, 'AA', 'text-pictures', read('Open UX')), undefined);
  assert.equal(found(files, 'AA', 'text-pictures'), undefined);
  assert.equal(found(files, 'A', 'text-pictures', read('Five words in this picture')), undefined);
});

test('long lines and close paragraphs are listed at AAA only', () => {
  const words = 'Some words that carry on across the slide without a break. '.repeat(4);
  const wide = deck(box({ id: 3, name: 'Body', x: 0, y: 1700000, cx: 12000000, cy: 3000000, paras: para(run(words, { sz: 1200 })) + para(run(words, { sz: 1200 })) }));
  assert.equal(found(wide, 'AA', 'line-length'), undefined);
  assert.match(found(wide, 'AAA', 'line-length').detail, /2 paragraphs with lines longer.*1 paragraph too close/);
  const good = deck(box({ id: 3, name: 'Body', x: 0, y: 1700000, cx: 6000000, cy: 3000000, paras: [0, 1].map(() => para(run(words, { sz: 2000 }), '<a:pPr><a:spcBef><a:spcPct val="80000"/></a:spcBef></a:pPr>')).join('') }));
  assert.equal(found(good, 'AAA', 'line-length'), undefined);
  const chinese = deck(box({ id: 3, name: 'Body', x: 0, y: 1700000, cx: 12000000, cy: 3000000, paras: para(run('这是一行很长的中文文字'.repeat(8), { sz: 1200 })) }));
  assert.ok(found(chinese, 'AAA', 'line-length'));
});

test('abbreviations are listed once, with the full form when the deck has it', () => {
  const one = (words) => found(deck(text(words)), 'AAA', 'abbreviations')?.detail;
  assert.match(one('Advice from the WHO on sleep. The World Health Organization agrees. The WHO said so.'), /^Not explained: WHO \(perhaps “World Health Organization”\)\. /);
  assert.equal(one('The World Health Organization (WHO) gives advice. The WHO agrees.'), undefined);
  assert.equal(one('The WHO (World Health Organization) gives advice.'), undefined);
  assert.equal(one('Part II of the plan is OK.'), undefined);
  assert.equal(one('READ THIS NOW'), undefined);
  assert.equal(one('Keep YOUR notes. Your notes help.'), undefined);
  assert.match(one('We ran two RCTs with R&D staff'), /RCT, R&(amp;)?D|R&D/);
  assert.equal(found(deck(text('Advice from the WHO')), 'AA', 'abbreviations'), undefined);
});

test('reading level lists hard English text, and leaves short, plain or other-language text alone', () => {
  const hard = 'Interdisciplinary methodological considerations necessitate comprehensive evaluation of organisational infrastructure, particularly regarding accessibility implementation, institutional accountability and longitudinal sustainability across heterogeneous educational environments, notwithstanding considerable administrative complexity and budgetary uncertainty.';
  const plain = 'The cat sat on the mat. It was a good day. We went to the shop and got some milk. Then we came home and had tea. It was warm and dry in the house. We read a book.';
  assert.match(found(deck(text(hard)), 'AAA', 'reading-level').detail, /years of schooling/);
  assert.equal(found(deck(text(plain)), 'AAA', 'reading-level'), undefined);
  assert.equal(found(deck(text('Interdisciplinary methodological considerations')), 'AAA', 'reading-level'), undefined);
  const german = edit(deck(text(hard)), 'ppt/slides/slide1.xml', (x) => x.replaceAll('lang="en-GB"', 'lang="de-DE"'));
  assert.equal(found(german, 'AAA', 'reading-level'), undefined);
});

test('below AAA, reading level is good practice with a limit people can change', () => {
  const definition = (level) => levels[level].find((c) => c.id === 'reading-level');
  for (const level of ['A', 'AA']) {
    const { standard, group, automatic, behaviour } = definition(level);
    assert.deepEqual({ standard, group, automatic, behaviour }, { standard: 'neurodivergent', group: 'Language', automatic: false, behaviour: 'flag' });
  }
  const aaa = definition('AAA');
  assert.deepEqual([aaa.standard, aaa.group, aaa.automatic, aaa.reference], ['wcag', 'Understandable', true, 'SC 3.1.5 Reading Level · AAA']);

  // About 15 years: over the default nine, under a limit of 18.
  const files = deck(text('Students compare several interface patterns and explain which design supports the intended activity. They record observational evidence from each evaluation session and discuss the implications with another group. Every team then presents a considered summary of the principal usability problems.'));
  const years = (level, readingLimit) => found(files, level, 'reading-level', readingLimit ? { settings: { readingLimit } } : {});
  for (const level of ['A', 'AA']) {
    assert.match(years(level)?.detail ?? '', /years of schooling/, level);
    assert.equal(years(level, '18'), undefined, level);
  }
  assert.ok(years('AAA', '18'), 'AAA always uses nine years');
  // Below AAA it is a suggestion, not a WCAG item, and it never changes the slide.
  const only = { enabled: Object.fromEntries(levels.AA.map((c) => [c.id, c.id === 'reading-level'])) };
  assert.deepEqual([years('A').severity, years('AA').severity, years('AAA').severity], ['suggestion', 'suggestion', 'review']);
  assert.equal(apply(files, at('AA', only), 1).result.items.find((i) => i.checkId === 'reading-level').status, 'flag');
});

test('an IELTS band can be the reading level limit, except at AAA', () => {
  const { ieltsLimits } = call('catalogue');
  assert.deepEqual(ieltsLimits.map((l) => [l.bands, l.cefr, l.years]), [['4–5', 'B1', 7.9], ['5.5–6.5', 'B2', 8.4], ['7–8', 'C1', 9.6], ['8.5–9', 'C2', 9.9]]);
  // The Mac app checks profile files against its own copy of the ids.
  const swift = readFileSync(new URL('../../macos/AccessibleSlides/Model/EngineTypes.swift', import.meta.url), 'utf8');
  assert.deepEqual(/static let ids: Set<String> = \[(.*)\]/.exec(swift)[1].match(/[\w-]+/g), ieltsLimits.map((l) => l.id));

  // About 9.5 years: over the limit for IELTS 5.5–6.5 and the default nine, under the one for IELTS 7–8.
  const files = deck(text('Students compare two interface patterns and explain which design supports the task best. They record what every participant does in each session and discuss the implications with another group. Every team then gives a useful summary of the main usability problems.'));
  const detail = (level, readingLimit) => found(files, level, 'reading-level', { settings: { readingLimit } })?.detail;
  assert.match(detail('AA', 'ielts-b2') ?? '', /^Needs about 9\.\d years .* IELTS 5\.5–6\.5 \(CEFR B2\), about 8\.4 years of schooling, a rough guide\.$/);
  assert.equal(detail('AA', 'ielts-c1'), undefined);
  assert.ok(detail('AA', 'unknown'), 'an unknown limit is taken as nine years');
  assert.doesNotMatch(detail('AAA', 'ielts-c1') ?? '', /IELTS/);
  assert.ok(detail('AAA', 'ielts-c1'), 'AAA always uses nine years');
  assert.match(apply(files, at('AA', { settings: { readingLimit: 'ielts-b2' } }), 1).result.reportHtml, /Reading level limit: IELTS 5\.5–6\.5 \(CEFR B2\)/);
});

test('the same link words for different places are listed at AAA only', () => {
  const link = (id) => run('Course guide', { fill: `<a:hlinkClick r:id="${id}"/>` });
  const rels = (files) => edit(files, 'ppt/slides/_rels/slide1.xml.rels', (x) => x.replace('</Relationships>', ['a', 'b'].map((n) => `<Relationship Id="rId${n}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="https://example.com/${n}" TargetMode="External"/>`).join('') + '</Relationships>'));
  const files = (...ids) => rels(deck(box({ id: 3, name: 'Body', cy: 900000, paras: para(ids.map(link).join('')) })));
  assert.match(found(files('rIda', 'rIdb'), 'AAA', 'link-text')?.detail ?? '', /“Course guide”/);
  assert.equal(found(files('rIda', 'rIda'), 'AAA', 'link-text'), undefined);
  assert.equal(found(files('rIda', 'rIdb'), 'AA', 'link-text'), undefined);
});

test('reports name the level, never say it is met, and give each check its level', () => {
  for (const level of ['A', 'AA', 'AAA']) {
    const { reportHtml, reportCsv } = apply(deck(text('Pale words', { colour: 'DDDDDD' })), at(level), 1).result;
    assert.ok(reportHtml.includes(`was checked against WCAG 2.2 level ${level}. Automatic checks cannot prove`));
    assert.equal(reportHtml.includes('EverySlide’s own reading'), level === 'AAA');
    assert.equal(reportHtml.includes('SC 3.1.6 Pronunciation'), level === 'AAA');
    assert.equal(/text contrast/i.test(reportCsv), level !== 'A');
    const rows = reportCsv.trim().split('\r\n').slice(1);
    assert.ok(rows.every((r) => r.endsWith(`"WCAG 2.2 ${level}"`)));
    assert.ok(rows.filter((r) => r.includes('"SC ')).every((r) => /"SC [^"·]*","A{1,3}(, A{1,3})*"/.test(r)));
  }
});

test('a second run at AAA finds nothing it said it had fixed', () => {
  const { base64, result } = apply(deckFiles(), at('AAA', { enabled: { 'panel-colour': true } }), 1);
  const again = call('analyse', base64, JSON.stringify(at('AAA'))).items;
  for (const id of ['text-contrast', 'panel-colour', 'target-size', 'slide-numbers', 'left-aligned', 'reduce-motion']) {
    const left = result.items.filter((i) => i.checkId === id && i.changed < i.count).length;
    if (!left) assert.deepEqual(again.filter((i) => i.checkId === id).map((i) => i.detail), [], id);
  }
});
