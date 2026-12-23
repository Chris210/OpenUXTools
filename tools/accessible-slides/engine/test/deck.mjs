// SPDX-License-Identifier: GPL-3.0-or-later
// Helpers that build small decks for tests from the problem deck.
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { fixture, loadEngine } from './harness.mjs';

const NAMESPACES = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
export const names = JSON.stringify({ fileName: 'deck.pptx', outputName: 'deck-accessible.pptx', date: '23 December 2026' });
export const b64 = (files) => Buffer.from(zipSync(files, { level: 1 })).toString('base64');
export const unzip = (base64) => unzipSync(Buffer.from(base64, 'base64'));
export const part = (files, name) => strFromU8(files[name]);
export const deckFiles = () => unzipSync(fixture('problem-deck.pptx'));
export const edit = (files, name, change) => { files[name] = strToU8(change(strFromU8(files[name]))); return files; };

export const XFRM = (x, y, cx, cy, rot) => `<a:xfrm${rot ? ` rot="${rot}"` : ''}><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>`;
/** A text run. `fill` is any XML to put in its properties, such as a fill or a link. */
export const run = (t, { sz, colour, fill = '', attrs = '' } = {}) =>
  `<a:r><a:rPr lang="en-GB"${sz ? ` sz="${sz}"` : ''}${attrs}>${colour ? `<a:solidFill><a:srgbClr val="${colour}"/></a:solidFill>` : ''}${fill}</a:rPr><a:t>${t}</a:t></a:r>`;
export const para = (runs, pPr = '') => `<a:p>${pPr}${runs}</a:p>`;
/** A text box, or a placeholder when `ph` is given (which then takes its place from the layout unless `cy` is set). */
export const box = ({ id, name, x = 500000, y = 1500000, cx = 7000000, cy, ph = '', bodyPr = '<a:bodyPr/>', paras }) =>
  `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr/><p:nvPr>${ph}</p:nvPr></p:nvSpPr><p:spPr>${ph && !cy ? '' : XFRM(x, y, cx, cy ?? 900000)}</p:spPr><p:txBody>${bodyPr}<a:lstStyle/>${paras}</p:txBody></p:sp>`;
export const rect = ({ id, name, x = 0, y, cx = 12192000, cy, rot, fill }) =>
  `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${XFRM(x, y, cx, cy, rot)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="${fill}"/></a:solidFill></p:spPr></p:sp>`;
export const picture = ({ id, name, x = 0, y, cx = 12192000, cy }) =>
  `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="${name}" descr="A photo"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip/></p:blipFill><p:spPr>${XFRM(x, y, cx, cy)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`;
/** A shape inside mc:AlternateContent, as PowerPoint writes newer kinds of shape. */
export const wrapped = (xml) =>
  `<mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"><mc:Choice xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main" Requires="p14">${xml}</mc:Choice><mc:Fallback/></mc:AlternateContent>`;

/** A whole slide holding only `shapes`; `after` goes after p:clrMapOvr (transition, timing). */
export const slideXml = (shapes, after = '') => strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<p:sld ${NAMESPACES}><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>${shapes}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>${after}</p:sld>`);
/** The problem deck with extra shapes on top of one slide. */
export const onSlide = (slide, shapes) => edit(deckFiles(), `ppt/slides/slide${slide}.xml`, (x) => x.replace('</p:spTree>', `${shapes}</p:spTree>`));

export const shapeXml = (slide, name, tag = 'sp') => {
  const start = slide.indexOf(`name="${name}"`);
  return start < 0 ? '' : slide.slice(start, slide.indexOf(`</p:${tag}>`, start));
};

/** The slide parts of a saved deck, in the order the deck shows them. */
export function slidesInOrder(files) {
  const rels = part(files, 'ppt/_rels/presentation.xml.rels');
  return [...part(files, 'ppt/presentation.xml').matchAll(/<p:sldId [^>]*r:id="([^"]+)"/g)]
    .map(([, id]) => rels.match(new RegExp(`<Relationship [^>]*Id="${id}"[^>]*>`))[0].match(/Target="([^"]+)"/)[1])
    .map((target) => part(files, `ppt/${target.replace(/^\/ppt\//, '')}`));
}

export function engine() {
  const { call, sandbox } = loadEngine();
  /** Runs apply and returns the result, the saved files and one slide's XML (by its number in the original deck). */
  const apply = (files, options = {}, slide = 1) => {
    const result = call('apply', b64(files), JSON.stringify(options), names);
    const out = unzip(result.fileBase64);
    const slides = slidesInOrder(out);
    const at = result.slideMap[slide - 1] - 1;
    return { result, base64: result.fileBase64, files: out, slides, slide: slides[at], pages: slides.slice(at, at + result.slideParts[slide - 1]) };
  };
  return { call, apply, sandbox };
}
