// SPDX-License-Identifier: GPL-3.0-or-later
// Descriptions of charts and equations, worked out from their own data.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { strToU8 } from 'fflate';
import { XFRM, b64, box, deckFiles, edit, engine, para, run, slideXml, wrapped } from './deck.mjs';

const { call, apply } = engine();
const C = 'xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const CX = 'http://schemas.microsoft.com/office/drawing/2014/chartex';
const pts = (values) => values.map((v, i) => (v === null ? '' : `<c:pt idx="${i}"><c:v>${v}</c:v></c:pt>`)).join('');
const numbers = (tag, values, format = 'General') => `<c:${tag}><c:numRef><c:numCache><c:formatCode>${format}</c:formatCode>${pts(values)}</c:numCache></c:numRef></c:${tag}>`;
const ser = (name, labels, values, format) => `<c:ser><c:tx><c:strRef><c:strCache>${pts([name])}</c:strCache></c:strRef></c:tx><c:cat><c:strRef><c:strCache>${pts(labels)}</c:strCache></c:strRef></c:cat>${numbers('val', values, format)}</c:ser>`;
const title = (t) => `<c:title><c:tx><c:rich><a:p><a:r><a:t>${t}</a:t></a:r></a:p></c:rich></c:tx></c:title>`;
const chart = (plots, name = '', axes = '') => `<c:chartSpace ${C}><c:chart>${name && title(name)}<c:plotArea>${plots}${axes}</c:plotArea></c:chart></c:chartSpace>`;
/** A deck whose first slide has one chart, and the draft given for it. */
function draft(xml, kind = 'chart') {
  const uri = kind === 'chart' ? 'http://schemas.openxmlformats.org/drawingml/2006/chart' : CX;
  const frame = `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="6" name="Chart 1"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>${XFRM(0, 0, 9, 9).replaceAll('a:xfrm', 'p:xfrm')}<a:graphic><a:graphicData uri="${uri}"><c:chart xmlns:c="${uri}" r:id="rId99"/></a:graphicData></a:graphic></p:graphicFrame>`;
  const files = { ...deckFiles(), 'ppt/slides/slide1.xml': slideXml(kind === 'chart' ? frame : wrapped(frame)), 'ppt/charts/chart99.xml': strToU8(xml) };
  edit(files, 'ppt/slides/_rels/slide1.xml.rels', (x) => x.replace('</Relationships>', '<Relationship Id="rId99" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart99.xml"/></Relationships>'));
  return call('analyse', b64(files), '{}').images.find((i) => i.slide === 1).suggestion;
}

test('a chart is described by its kind, title, series and the ends of its data', () => {
  assert.equal(draft(chart(`<c:barChart><c:barDir val="col"/>${ser('Sales', ['Q1', 'Q2', 'Q3'], [10, 40.25, 5], '&quot;£&quot;#,##0')}</c:barChart>`, 'Sales by quarter')),
    'Column chart: Sales by quarter. 3 categories. Highest: Q2, £40.3. Lowest: Q3, £5.');
  assert.equal(draft(chart(`<c:lineChart>${ser('North', ['2019', '2026'], [0.1, 0.455], '0%')}${ser('South', ['2019', '2026'], [0.3, 0.2], '0%')}</c:lineChart>`, 'Share', `<c:valAx>${title('Share of students')}</c:valAx>`)),
    'Line chart: Share. 2 series: North and South. From 2019 to 2026. North goes from 10% to 45.5%. South goes from 30% to 20%. Highest: 2026 in North, 45.5%. Lowest: 2019 in North, 10%. Axes: Share of students.');
  assert.equal(draft(chart(`<c:pieChart>${ser('Pets', ['Cats', 'Dogs', 'Fish'], [1, 2, 1])}</c:pieChart>`)), 'Pie chart: Pets. 3 slices, largest first: Dogs, 50%; Cats, 25%; Fish, 25%.');
});

test('dates, blanks and a very long title are handled, and a chart with no data or title gets no draft', () => {
  const dated = `<c:areaChart><c:ser>${numbers('cat', [45658, 45689, 45717], 'mmm\\-yy')}${numbers('val', [1, null, 3])}</c:ser></c:areaChart>`;
  assert.equal(draft(chart(dated)), 'Area chart. From January 2025 to March 2025. Goes from 1 to 3. Highest: March 2025, 3. Lowest: January 2025, 1.');
  const years = (format) => draft(chart(`<c:lineChart><c:ser>${numbers('cat', [2019, 2020], format)}${numbers('val', [1500, 3000])}</c:ser></c:lineChart>`));
  assert.equal(years('General'), 'Line chart. From 2019 to 2020. Goes from 1,500 to 3,000. Highest: 2020, 3,000. Lowest: 2019, 1,500.');
  assert.match(years('#,##0'), /From 2,019 to 2,020/);
  assert.ok(draft(chart('<c:pieChart/>', 'x'.repeat(400))).length <= 250);
  assert.equal(draft(chart('<c:pieChart/>')), undefined);
});

test('a newer kind of chart, such as a funnel, is described too', () => {
  const cx = `<cx:chartSpace xmlns:cx="${CX}" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><cx:chartData><cx:data id="0"><cx:strDim type="cat"><cx:lvl ptCount="2"><cx:pt idx="0">Seen</cx:pt><cx:pt idx="1">Bought</cx:pt></cx:lvl></cx:strDim><cx:numDim type="val"><cx:lvl ptCount="2" formatCode="General"><cx:pt idx="0">500</cx:pt><cx:pt idx="1">20</cx:pt></cx:lvl></cx:numDim></cx:data></cx:chartData><cx:chart><cx:title><cx:tx><cx:txData><cx:v>Shop</cx:v></cx:txData></cx:tx></cx:title><cx:plotArea><cx:plotAreaRegion><cx:series layoutId="funnel"><cx:dataId val="0"/></cx:series></cx:plotAreaRegion></cx:plotArea></cx:chart></cx:chartSpace>`;
  assert.equal(draft(cx, 'chartex'), 'Funnel chart: Shop. 2 categories. Highest: Seen, 500. Lowest: Bought, 20.');
});

const M = 'xmlns:a14="http://schemas.microsoft.com/office/drawing/2010/main" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"';
const r = (t, plain) => `<m:r>${plain ? '<m:rPr><m:sty m:val="p"/></m:rPr>' : ''}<m:t>${t}</m:t></m:r>`;
const el = (name, parts, props = '') => `<m:${name}>${props && `<m:${name}Pr>${props}</m:${name}Pr>`}${Object.entries(parts).map(([k, v]) => `<m:${k}>${v}</m:${k}>`).join('')}</m:${name}>`;
const maths = (xml) => `<a14:m ${M}><m:oMathPara><m:oMath>${xml}</m:oMath></m:oMathPara></a14:m>`;
const equation = (xml, more = {}) => ({ ...deckFiles(), 'ppt/slides/slide1.xml': slideXml(wrapped(box({ id: 5, name: 'Equation', cy: 900000, paras: para(maths(xml)), ...more }))) });
const said = (xml) => call('analyse', b64(equation(xml)), '{}').images[0].suggestion;

test('equations are put into words', () => {
  const root = el('rad', { deg: '', e: `${el('sSup', { e: r('𝑏'), sup: r('2') })}${r('−4𝑎𝑐')}` }, '<m:degHide m:val="1"/>');
  for (const [xml, words] of [
    [r('𝐸=𝑚') + el('sSup', { e: r('𝑐'), sup: r('2') }), 'E equals m c squared'],
    [r('𝑥=') + el('f', { num: `${r('−𝑏±')}${root}`, den: r('2𝑎') }), 'x equals the fraction minus b plus or minus the square root of b squared minus 4 a c, end root, over 2 a, end fraction'],
    [el('nary', { sub: r('𝑖=1'), sup: r('𝑛'), e: el('sSub', { e: r('𝑥'), sub: r('𝑖') }) }, '<m:chr m:val="∑"/>'), 'the sum from i equals 1 to n of x sub i'],
    [el('func', { fName: r('sin', true), e: r('𝜃') }) + r('≤𝛺'), 'sine of theta is less than or equal to capital omega'],
    [el('d', { e: el('f', { num: r('𝑛'), den: r('𝑘') }, '<m:type m:val="noBar"/>') }), 'n choose k'],
    [el('d', { e: r('𝑥') }, '<m:begChr m:val="|"/><m:endChr m:val="|"/>') + r('=speed'), 'the absolute value of x equals speed'],
    [el('d', { e: '<m:m><m:mr><m:e><m:r><m:t>1</m:t></m:r></m:e><m:e><m:r><m:t>0</m:t></m:r></m:e></m:mr></m:m>' }), 'a 1 by 2 matrix, row 1: 1, 0, end matrix'],
    [el('func', { fName: el('limLow', { e: r('lim', true), lim: r('𝑥→0') }), e: el('f', { num: r('1'), den: r('𝑥') }) }), 'the limit as x tends to 0 of 1 over x'],
  ]) assert.equal(said(xml), `Equation: ${words}.`);
});

test('an equation keeps itself and gets its checked description; one used as a title is never written over', () => {
  const files = equation(r('𝑎=𝑏'));
  const { slide, result } = apply(files, { altText: { 's1:5': { text: 'Equation: a equals b.', decorative: false, reviewed: true } } });
  assert.ok(slide.includes('descr="Equation: a equals b."') && slide.includes('𝑎=𝑏'));
  assert.equal(result.reading[0][0].find((i) => i.name === 'Equation').text, 'Equation: a equals b.');
  assert.ok(apply(equation(r('𝑎=𝑏'), { ph: '<p:ph type="title"/>' })).slide.includes('𝑎=𝑏'));
});
