// SPDX-License-Identifier: GPL-3.0-or-later
// Suggested descriptions of charts and equations, worked out from the data
// PowerPoint keeps with them, so nothing is guessed from how they look. A
// person still checks each one: only they know the point of the chart.

import { NS, desc, firstDesc, kid, kids, path, textOf } from './xml.ts';
import type { Document, Element } from './xml.ts';
import { plural } from './context.ts';

// --- Charts -----------------------------------------------------------------------

/** The longest suggestion, so it stays a short description (see LONG_ALT_TEXT). */
const LONGEST = 250;

const CHART_TYPES: Record<string, string> = {
  barChart: 'Column chart', bar3DChart: 'Column chart', lineChart: 'Line chart', line3DChart: 'Line chart', pieChart: 'Pie chart', pie3DChart: 'Pie chart',
  ofPieChart: 'Pie chart', doughnutChart: 'Doughnut chart', areaChart: 'Area chart', area3DChart: 'Area chart', scatterChart: 'Scatter chart',
  bubbleChart: 'Bubble chart', radarChart: 'Radar chart', stockChart: 'Stock chart', surfaceChart: 'Surface chart', surface3DChart: 'Surface chart',
  waterfall: 'Waterfall chart', treemap: 'Treemap', sunburst: 'Sunburst chart', funnel: 'Funnel chart', boxWhisker: 'Box plot', clusteredColumn: 'Histogram', regionMap: 'Map chart',
};

interface Points {
  labels: string[];
  values: number[];
  format: string;
}

/** The points PowerPoint saved with the chart, by position; blanks are left out. Works for both kinds of chart part. */
function points(data: Element | null): Map<number, string> {
  const all = data ? [...desc(data, NS.c, 'pt'), ...desc(data, NS.cx, 'pt')] : [];
  return new Map(all.map((pt) => [Number(pt.getAttribute('idx') ?? 0), (textOf(kid(pt, NS.c, 'v')) || textOf(pt)).replace(/\s+/g, ' ').trim()]));
}

const formatOf = (data: Element | null): string => (data && (textOf(firstDesc(data, NS.c, 'formatCode')) || firstDesc(data, NS.cx, 'lvl')?.getAttribute('formatCode'))) || '';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** A number the way the chart shows it: a date, a percentage or an amount of money. Labels are not `grouped`: a year is 2019, not 2,019. */
export function shown(value: string | number, format: string, from1904 = false, grouped = true): string {
  const n = Number(value);
  if (value === '' || !Number.isFinite(n)) return String(value);
  // Words in quotes and brackets are not part of the pattern.
  const pattern = format.replace(/"[^"]*"|\[[^\]]*\]|\\./g, '').split(';')[0]!;
  if (/[dy]|mmm/i.test(pattern)) {
    const date = new Date(Math.round(n + (from1904 ? 1462 : 0) - 25569) * 86400000);
    return [/d/i.test(pattern) && date.getUTCDate(), /m/i.test(pattern) && MONTHS[date.getUTCMonth()], /y/i.test(pattern) && date.getUTCFullYear()].filter(Boolean).join(' ');
  }
  const percent = pattern.includes('%');
  const size = Math.abs(percent ? n * 100 : n);
  const digits = Number(size < 1 ? size.toPrecision(2) : size.toFixed(size < 100 ? 1 : 0)).toLocaleString('en-GB', { maximumFractionDigits: 8, useGrouping: grouped });
  const money = /[£$€¥]/.exec(format.replace(/\[\$-[^\]]*\]/g, ''))?.[0] ?? '';
  return `${n < 0 ? 'minus ' : ''}${money}${digits}${percent ? '%' : ''}`;
}

/** The words of a title, typed on the chart or taken from a cell. */
function titleText(title: Element | null): string {
  if (!title) return '';
  const typed = [...desc(title, NS.a, 't')].map(textOf).join('');
  return (typed || textOf(firstDesc(title, NS.c, 'v')) || textOf(firstDesc(title, NS.cx, 'v'))).replace(/\s+/g, ' ').trim();
}

export const chartTitle = (doc: Document): string => titleText(path(doc.documentElement, NS.c, 'chart', 'title') ?? path(doc.documentElement, NS.cx, 'chart', 'title'));

const list = (words: string[]): string => (words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}` : (words[0] ?? ''));

/** What kind of chart it is, its title, and the start, end, highest and lowest of its data. Null when nothing is known but its kind. */
export function describeChart(doc: Document): string | null {
  const root = doc.documentElement!;
  const area = path(root, NS.c, 'chart', 'plotArea');
  const plots = area ? kids(area, NS.c).filter((k) => k.localName! in CHART_TYPES) : [];
  const modern = desc(root, NS.cx, 'series').filter((s) => s.getAttribute('layoutId')! in CHART_TYPES);
  const code = plots[0]?.localName ?? modern[0]?.getAttribute('layoutId');
  if (!code) return null;
  const sideways = kid(plots[0], NS.c, 'barDir')?.getAttribute('val') === 'bar';
  const kind = plots.some((p) => p.localName !== code) ? 'Combined chart' : sideways ? 'Bar chart' : CHART_TYPES[code]!;
  const from1904 = kid(root, NS.c, 'date1904')?.getAttribute('val') === '1';

  const series: (Points & { name: string })[] = plots.length
    ? plots.flatMap((plot) => kids(plot, NS.c, 'ser')).map((ser) => {
        const labels = kid(ser, NS.c, 'cat') ?? kid(ser, NS.c, 'xVal');
        const numbers = kid(ser, NS.c, 'val') ?? kid(ser, NS.c, 'yVal');
        // Labels in several levels: the first level is the one along the axis.
        const names = points(labels && (firstDesc(labels, NS.c, 'lvl') ?? labels));
        const dated = formatOf(labels);
        return { name: textOf(firstDesc(kid(ser, NS.c, 'tx'), NS.c, 'v')).trim(), ...pair(points(numbers), names, (label) => (dated ? shown(label, dated, from1904, dated.includes(',')) : label)), format: formatOf(numbers) };
      })
    : modern.flatMap((ser) => {
        // These draw groups of the data, not the numbers saved with them.
        if (['boxWhisker', 'clusteredColumn'].includes(ser.getAttribute('layoutId')!)) return [];
        const id = kid(ser, NS.cx, 'dataId')?.getAttribute('val');
        const data = desc(root, NS.cx, 'data').find((d) => d.getAttribute('id') === id) ?? null;
        const numbers = kid(data, NS.cx, 'numDim');
        return [{ name: '', ...pair(points(numbers), points(kid(kid(data, NS.cx, 'strDim'), NS.cx, 'lvl')), (label) => label), format: formatOf(numbers) }];
      });
  const drawn = series.filter((s) => s.values.length);
  const title = chartTitle(doc) || (drawn.length === 1 ? drawn[0]!.name : '');
  const axes = area ? kids(area, NS.c).filter((k) => k.localName!.endsWith('Ax')).map((axis) => titleText(kid(axis, NS.c, 'title'))).filter(Boolean) : [];
  if (!title && !drawn.length) return null;

  const sentences = [`${kind}${title ? `: ${title.replace(/[.\s]+$/, '')}` : ''}.`];
  if (drawn.length > 1) sentences.push(`${drawn.length} series${drawn.every((s) => s.name) && drawn.length <= 6 ? `: ${list(drawn.map((s) => s.name))}` : ''}.`);
  if (drawn.length) sentences.push(...facts(drawn, code));
  if (axes.length) sentences.push(`Axes: ${list(axes)}.`);
  return sentences.reduce((all, next) => (`${all} ${next}`.length <= LONGEST ? `${all} ${next}` : all)).slice(0, LONGEST);
}

function pair(values: Map<number, string>, names: Map<number, string>, name: (label: string) => string): Pick<Points, 'labels' | 'values'> {
  const known = [...values].filter(([, v]) => v !== '' && Number.isFinite(Number(v)));
  return { labels: known.map(([i]) => (names.has(i) ? name(names.get(i)!) : '')), values: known.map(([, v]) => Number(v)) };
}

/** What the data says, the most useful first: parts of a whole, change along a line, or the extremes. */
function facts(series: (Points & { name: string })[], code: string): string[] {
  const at = (s: (typeof series)[number], i: number) => `${s.labels[i] ? `${s.labels[i]}${series.length > 1 && s.name ? ` in ${s.name}` : ''}, ` : series.length > 1 && s.name ? `${s.name}, ` : ''}${shown(s.values[i]!, s.format)}`;
  const first = series[0]!;
  if (/^(pie|pie3D|ofPie|doughnut)Chart$/.test(code)) {
    const total = first.values.reduce((a, b) => a + b, 0);
    const share = (i: number) => `${first.labels[i] || `slice ${i + 1}`}, ${shown(first.values[i]! / total, '0%')}`;
    const order = first.values.map((_, i) => i).sort((a, b) => first.values[b]! - first.values[a]!);
    if (!(total > 0) || first.values.some((v) => v < 0)) return [];
    return [`${plural(order.length, 'slice')}, largest first: ${order.slice(0, 5).map(share).join('; ')}${order.length > 5 ? `; and ${order.length - 5} smaller` : ''}.`];
  }
  const all = series.flatMap((s) => s.values.map((value, i) => ({ s, i, value })));
  // Values on two scales cannot be ranked against each other.
  const comparable = new Set(series.map((s) => s.format)).size === 1;
  const highest = all.reduce((a, b) => (b.value > a.value ? b : a));
  const lowest = all.reduce((a, b) => (b.value < a.value ? b : a));
  const out: string[] = [];
  if (/^(line|line3D|area|area3D|stock)Chart$/.test(code) && first.values.length > 1) {
    const last = first.values.length - 1;
    if (first.labels[0] && first.labels[last]) out.push(`From ${first.labels[0]} to ${first.labels[last]}.`);
    for (const s of series.slice(0, 4)) {
      if (s.values.length > 1) out.push(`${series.length > 1 && s.name ? `${s.name} goes from` : 'Goes from'} ${shown(s.values[0]!, s.format)} to ${shown(s.values[s.values.length - 1]!, s.format)}.`);
    }
  } else if (first.labels[0]) out.push(`${plural(Math.max(...series.map((s) => s.values.length)), 'category', 'categories')}.`);
  if (comparable && highest.value !== lowest.value) out.push(`Highest: ${at(highest.s, highest.i)}.`, `Lowest: ${at(lowest.s, lowest.i)}.`);
  return out;
}

// --- Equations ----------------------------------------------------------------------

export const equations = (el: Element): Element[] => desc(el, NS.m, 'oMath');

/** True for an equation made with the older Equation Editor or MathType: a picture, with nothing to describe it from. */
export const isOldEquation = (el: Element): boolean => desc(el, NS.p, 'oleObj').some((ole) => /^Equation\./i.test(ole.getAttribute('progId') ?? ''));

/** The equations of a text box in words, as they would be read aloud. Null when there is none. */
export function describeEquations(el: Element): string | null {
  const said = equations(el).map((math) => tidy(inside(math))).filter(Boolean);
  return said.length ? `${said.length === 1 ? 'Equation' : 'Equations'}: ${said.join('; ')}.` : null;
}

const tidy = (words: string) => words.replace(/\s+([,;])/g, '$1').replace(/\s+/g, ' ').trim();

const SYMBOLS: Record<string, string> = {
  '+': 'plus', '−': 'minus', '-': 'minus', '–': 'minus', '±': 'plus or minus', '∓': 'minus or plus', '×': 'times', '⋅': 'times', '·': 'times', '∙': 'times', '*': 'times', '∗': 'times', '÷': 'divided by', '/': 'divided by', '∕': 'divided by',
  '=': 'equals', '≠': 'is not equal to', '≈': 'is approximately equal to', '≅': 'is congruent to', '≡': 'is identical to', '∼': 'is distributed as', '~': 'is distributed as', '∝': 'is proportional to',
  '<': 'is less than', '>': 'is greater than', '≤': 'is less than or equal to', '≥': 'is greater than or equal to', '≪': 'is much less than', '≫': 'is much greater than',
  '∞': 'infinity', '∂': 'partial', '∇': 'del', '∆': 'delta', '∑': 'the sum of', '∏': 'the product of', '∫': 'the integral of', '√': 'the square root of', '%': 'percent', '°': 'degrees', '∘': 'composed with', '!': 'factorial', '′': 'prime', '″': 'double prime', "'": 'prime',
  '∈': 'is in', '∉': 'is not in', '⊂': 'is a subset of', '⊆': 'is a subset of or equal to', '∪': 'union', '∩': 'intersection', '∅': 'the empty set', '∀': 'for all', '∃': 'there exists', '¬': 'not', '∧': 'and', '∨': 'or',
  '→': 'tends to', '←': 'left arrow', '↔': 'left and right arrow', '⇒': 'implies', '⇔': 'if and only if', '∴': 'therefore', '∵': 'because', '⟂': 'is perpendicular to', '⊥': 'is perpendicular to', '∥': 'is parallel to', '∠': 'angle',
  '(': 'open bracket', ')': 'close bracket', '[': 'open square bracket', ']': 'close square bracket', '{': 'open curly bracket', '}': 'close curly bracket', '|': 'vertical bar', '…': 'and so on', '⋯': 'and so on', '⋮': 'and so on', '⋱': 'and so on',
  '²': 'squared', '³': 'cubed', 'ℝ': 'the real numbers', 'ℕ': 'the natural numbers', 'ℤ': 'the integers', 'ℚ': 'the rational numbers', 'ℂ': 'the complex numbers', 'ℏ': 'h bar', 'ℓ': 'l',
};
const GREEK = 'alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma sigma tau upsilon phi chi psi omega'.split(' ');
const VARIANTS: Record<string, string> = { ϵ: 'epsilon', ϑ: 'theta', ϕ: 'phi', ϱ: 'rho', ϖ: 'pi', ϰ: 'kappa' };
const FUNCTIONS: Record<string, string> = { sin: 'sine', cos: 'cosine', tan: 'tangent', sinh: 'hyperbolic sine', cosh: 'hyperbolic cosine', tanh: 'hyperbolic tangent', ln: 'natural log', lim: 'the limit', max: 'the maximum', min: 'the minimum', exp: 'exponential' };

/**
 * A run of an equation, in words. Letters side by side are separate values.
 * Upright letters are a word, and so are four or more, such as "speed".
 * shortcut: four values multiplied together with no space are read as a word, split them if that is reported.
 */
function speak(text: string, upright: boolean): string {
  const out: string[] = [];
  for (const piece of text.match(/\p{L}+|\d+(?:[.,]\d+)*|\S/gu) ?? []) {
    // PowerPoint writes letters of an equation as separate slanted characters.
    const plain = piece.normalize('NFKC');
    if (FUNCTIONS[plain]) out.push(FUNCTIONS[plain]!);
    else if (/^\p{L}{2,}$/u.test(plain) && (upright || plain.length > 3)) out.push(plain);
    else for (const one of /^\d/.test(piece) ? [piece] : [...piece]) out.push(letter(one));
  }
  return out.join(' ');
}

function letter(one: string): string {
  const plain = one.normalize('NFKC');
  const greek = GREEK[plain.toLowerCase().codePointAt(0)! - 0x3b1];
  if (greek) return plain === plain.toLowerCase() ? greek : `capital ${greek}`;
  return SYMBOLS[one] ?? VARIANTS[one] ?? SYMBOLS[plain] ?? VARIANTS[plain] ?? plain;
}

/** The value of a setting such as m:chr, or `otherwise` when it is not set. */
function setting(el: Element, name: string, otherwise: string): string {
  const props = kids(el, NS.m).find((k) => k.localName!.endsWith('Pr'));
  const set = props ? kid(props, NS.m, name) : null;
  return set ? (set.getAttributeNS(NS.m, 'val') ?? '') : otherwise;
}

const inside = (el: Element | null): string => (el ? kids(el).map(say).filter(Boolean).join(' ') : '');
const isShort = (words: string) => !/\s/.test(words);

function power(sup: string): string {
  if (sup === '2') return 'squared';
  if (sup === '3') return 'cubed';
  if (/^(double )?prime$|^degrees$/.test(sup)) return sup;
  if (sup === 'composed with') return 'degrees';
  return `to the power of ${sup}${isShort(sup) || /^minus \S+$/.test(sup) ? '' : ', end power'}`;
}

const ACCENTS: Record<string, string> = { '\u0302': 'hat', '\u0303': 'tilde', '\u0304': 'bar', '\u0305': 'bar', '\u0307': 'dot', '\u0308': 'double dot', '\u20D7': 'vector', '\u030C': 'check', '\u0306': 'breve' };
const SUMS: Record<string, string> = { '∑': 'the sum', '∏': 'the product', '∫': 'the integral', '∬': 'the double integral', '∭': 'the triple integral', '∮': 'the contour integral', '⋃': 'the union', '⋂': 'the intersection', '': 'the integral' };
const PAIRS: Record<string, string> = { '||': 'the absolute value of', '‖‖': 'the norm of', '⌊⌋': 'the floor of', '⌈⌉': 'the ceiling of' };

function say(el: Element): string {
  if (el.namespaceURI !== NS.m) return '';
  const part = (name: string) => inside(kid(el, NS.m, name));
  const name = el.localName!;
  if (name === 'r') {
    const props = kid(el, NS.m, 'rPr');
    return speak(textOf(kid(el, NS.m, 't')), !!props && (!!kid(props, NS.m, 'nor') || kid(props, NS.m, 'sty')?.getAttributeNS(NS.m, 'val') === 'p'));
  }
  if (name.endsWith('Pr')) return '';
  if (name === 'f') {
    const [top, bottom] = [part('num'), part('den')];
    if (setting(el, 'type', '') === 'noBar') return `${top} choose ${bottom}`;
    return isShort(top) && isShort(bottom) ? `${top} over ${bottom}` : `the fraction ${top}, over ${bottom}, end fraction`;
  }
  if (name === 'sSup') return `${part('e')} ${power(part('sup'))}`;
  if (name === 'sSub') return `${part('e')} sub ${part('sub')}`;
  if (name === 'sSubSup') return `${part('e')} sub ${part('sub')} ${power(part('sup'))}`;
  if (name === 'sPre') return `${part('e')} with ${part('sub')} below and ${part('sup')} above, before it`;
  if (name === 'rad') {
    const root = part('deg');
    const words = part('e');
    return `${root && root !== '2' ? (root === '3' ? 'the cube root of' : `the ${root}th root of`) : 'the square root of'} ${words}${isShort(words) ? '' : ', end root'}`;
  }
  if (name === 'nary') {
    const [from, to] = [part('sub'), part('sup')];
    const sign = setting(el, 'chr', '∫');
    return `${SUMS[sign] ?? speak(sign, false)}${from ? ` ${to ? 'from' : 'over'} ${from}` : ''}${to ? ` to ${to}` : ''} of ${part('e')}`;
  }
  if (name === 'd') {
    const [open, close] = [setting(el, 'begChr', '('), setting(el, 'endChr', ')')];
    const parts = kids(el, NS.m, 'e');
    const words = parts.map(inside).join(` ${speak(setting(el, 'sepChr', '|'), false)} `);
    const only = parts.length === 1 && kids(parts[0]!).length === 1 ? kids(parts[0]!)[0]! : null;
    if (only && (only.localName === 'm' || (only.localName === 'f' && setting(only, 'type', '') === 'noBar'))) return words;
    if (open === '{' && !close) return `the cases ${words}, end cases`;
    if (PAIRS[open + close]) return `${PAIRS[open + close]} ${words}${isShort(words) ? '' : ', end'}`;
    return [open && speak(open, false), words, close && speak(close, false)].filter(Boolean).join(' ');
  }
  if (name === 'func') return `${part('fName')} of ${part('e')}`;
  if (name === 'limLow') return /^the (limit|maximum|minimum)$/.test(part('e')) ? `${part('e')} as ${part('lim')}` : `${part('e')} with ${part('lim')} below`;
  if (name === 'limUpp') return `${part('e')} with ${part('lim')} above`;
  if (name === 'acc') return `${part('e')} ${ACCENTS[setting(el, 'chr', '\u0302')] ?? 'with a mark above'}`;
  if (name === 'bar') return `${part('e')} ${setting(el, 'pos', 'bot') === 'top' ? 'bar' : 'underlined'}`;
  if (name === 'phant' && ['0', 'off', 'false'].includes(setting(el, 'show', '1'))) return '';
  if (name === 'm') {
    const rows = kids(el, NS.m, 'mr').map((row) => kids(row, NS.m, 'e').map(inside));
    return `a ${rows.length} by ${rows[0]?.length ?? 0} matrix, ${rows.map((row, i) => `row ${i + 1}: ${row.join(', ')}`).join('; ')}, end matrix`;
  }
  if (name === 'eqArr') return kids(el, NS.m, 'e').map(inside).join('; ');
  return inside(el);
}
