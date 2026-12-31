// SPDX-License-Identifier: GPL-3.0-or-later
// The colours a table takes from its table style: header row, banded rows and
// so on. The style is in the file only when PowerPoint wrote it there, so its
// default style is kept here too.

import { NS, desc, kid, kids, parseXml, path } from './xml.ts';
import type { Element } from './xml.ts';
import type { Slide } from './pptx.ts';

/** PowerPoint's "No Style, No Grid" table style: a table with this style colours no cells. */
const NO_TABLE_STYLE = '{2D5ABB26-0587-4C30-8999-92F81FD0307C}';

/** "Medium Style 2 – Accent 1", which PowerPoint gives every new table, as PowerPoint writes it. */
const DEFAULT_STYLE_ID = '{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}';
const part = (name: string, colour: string, fill: string, tint = '', bold = '') =>
  `<a:${name}><a:tcTxStyle${bold}><a:schemeClr val="${colour}"/></a:tcTxStyle><a:tcStyle><a:fill><a:solidFill><a:schemeClr val="${fill}">${tint}</a:schemeClr></a:solidFill></a:fill></a:tcStyle></a:${name}>`;
const DEFAULT_STYLE = `<a:tblStyle xmlns:a="${NS.a}">${part('wholeTbl', 'dk1', 'accent1', '<a:tint val="20000"/>')}` +
  ['band1H', 'band1V'].map((band) => part(band, 'dk1', 'accent1', '<a:tint val="40000"/>')).join('') +
  ['lastCol', 'firstCol', 'lastRow', 'firstRow'].map((edge) => part(edge, 'lt1', 'accent1', '', ' b="on"')).join('') +
  '</a:tblStyle>';
let defaultStyle: Element | null = null;

function styleOf(table: Element, slide: Slide): Element | null {
  const id = path(table, NS.a, 'tblPr', 'tableStyleId')?.textContent?.trim();
  if (!id) return null;
  const written = slide.tableStyles ? desc(slide.tableStyles, NS.a, 'tblStyle').find((s) => s.getAttribute('styleId') === id) : null;
  return written ?? (id === DEFAULT_STYLE_ID ? (defaultStyle ??= parseXml(DEFAULT_STYLE).documentElement) : null);
}

/** The table a cell is in, or null when this is not a cell. */
export function tableOf(cell: Element | null | undefined): Element | null {
  let table = cell?.localName === 'tc' ? cell : null;
  while (table && table.localName !== 'tbl') table = table.parentNode as Element | null;
  return table;
}

/**
 * The parts of the table style that colour a cell, the strongest first: a
 * header row wins over a first column, and both win over bands. Null when the
 * style is not known, so its colours cannot be worked out. Empty for a table with no style.
 */
export function styleParts(cell: Element, slide: Slide): Element[] | null {
  const table = tableOf(cell)!;
  if (path(table, NS.a, 'tblPr', 'tableStyleId')?.textContent?.trim() === NO_TABLE_STYLE) return [];
  const style = styleOf(table, slide);
  if (!style) return null;
  const tblPr = kid(table, NS.a, 'tblPr');
  const on = (name: string) => ['1', 'true'].includes(tblPr?.getAttribute(name) ?? '');
  const rows = kids(table, NS.a, 'tr');
  const cells = kids(cell.parentNode as Element, NS.a, 'tc');
  const row = rows.indexOf(cell.parentNode as Element);
  const column = cells.indexOf(cell);
  const band = (index: number) => (index % 2 ? 'band2' : 'band1');
  const names = [
    on('firstRow') && row === 0 && 'firstRow',
    on('lastRow') && row === rows.length - 1 && 'lastRow',
    on('firstCol') && column === 0 && 'firstCol',
    on('lastCol') && column === cells.length - 1 && 'lastCol',
    // Bands are counted from the row or column after the header.
    on('bandRow') && `${band(row - (on('firstRow') ? 1 : 0))}H`,
    on('bandCol') && `${band(column - (on('firstCol') ? 1 : 0))}V`,
    'wholeTbl',
  ];
  return names.flatMap((name) => (name ? kids(style, NS.a, name) : []));
}
