// SPDX-License-Identifier: GPL-3.0-or-later
// Captions for the videos in a deck. They go into the copy as a WebVTT part
// linked to the video, the way PowerPoint's Playback > Insert Captions does
// it ([MS-PPTX] 2.2.4.1 and 2.13), so people can switch them on in the slide
// show. The video itself is not changed.

import { NS, desc, kid, kids, make, plainText } from './xml.ts';
import type { Element } from './xml.ts';
import { strToU8 } from 'fflate';
import type { Package, Slide } from './pptx.ts';
import { commentId, nextFreePath, relative } from './review-notes.ts';

const TRACKS_URI = '{3AFAAA56-56D3-431D-BCD4-E75A35582382}';
const TRACK_LINK = 'http://schemas.microsoft.com/office/2017/04/relationships/track';

export interface Cue {
  /** Seconds from the start of the video. */
  start: number;
  end: number;
  text: string;
}

/** The time a caption line gives, in seconds, or null. WebVTT writes 00:01.500 and SRT 00:00:01,500. */
function seconds(time: string): number | null {
  const found = /^(?:(\d+):)?([0-5]?\d):([0-5]?\d)(?:[.,](\d{1,3}))?$/.exec(time);
  return found ? Number(found[1] ?? 0) * 3600 + Number(found[2]) * 60 + Number(found[3]) + Number(`0.${found[4] ?? 0}`) : null;
}

/**
 * Reads captions written as WebVTT (.vtt) or SubRip (.srt). `problem` is the
 * number of the first line that cannot be used, or null: words with no time
 * above them, or a time that is not written the right way.
 */
export function readCaptions(source: string): { cues: Cue[]; problem: number | null } {
  const cues: Cue[] = [];
  let problem: number | null = null;
  const lines = plainText(source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')).split('\n');
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i]!.trim()) continue;
    let from = i;
    while (i < lines.length && lines[i]!.trim()) i++;
    // Some files have no blank line between their heading and the first caption.
    if (/^WEBVTT\b/.test(lines[from]!)) while (from < i && !lines[from]!.includes('-->')) from++;
    const block = lines.slice(from, i);
    // The file's heading, and WebVTT's comments and styles, are not captions.
    if (!block.length || /^(NOTE|STYLE|REGION)\b/.test(block[0]!)) continue;
    // A name or a number may come before the time.
    const at = block[0]!.includes('-->') ? 0 : 1;
    const [start, end] = (block[at] ?? '').split('-->').map((time) => seconds(time.trim().split(/\s/)[0]!));
    const text = block.slice(at + 1).map((line) => line.trim()).join('\n');
    if (start == null || end == null || end <= start) problem ??= from + at + 1;
    else if (text) cues.push({ start, end, text });
  }
  return { cues: cues.sort((a, b) => a.start - b.start), problem };
}

const two = (n: number) => String(Math.floor(n)).padStart(2, '0');
const clock = (time: number): string => {
  const ms = Math.round(time * 1000);
  return `${two(ms / 3600000)}:${two((ms / 60000) % 60)}:${two((ms / 1000) % 60)}.${String(ms % 1000).padStart(3, '0')}`;
};

/** A "<" that starts no tag or time. Players read one as a tag and hide the words after it. */
const LONE_LESS_THAN = /<(?!\/?(?:[bciuv]|rt|ruby|lang|font)\b[^<>]*>|[\d:.]+>)/gi;

export const writeCaptions = (cues: Cue[]): string =>
  `WEBVTT\n\n${cues.map(({ start, end, text }) => `${clock(start)} --> ${clock(end)}\n${text.replace(/-->/g, '→').replace(LONE_LESS_THAN, '&lt;').replace(/\n\s*\n/g, '\n')}\n`).join('\n')}`;

const mediaOf = (video: Element): Element | null => desc(video, NS.p14, 'media').find((m) => m.getAttributeNS(NS.r, 'embed')) ?? null;

/** The video file in the deck, or null for one that is linked or online. */
export function videoPath(slide: Slide, video: Element): string | null {
  const id = mediaOf(video)?.getAttributeNS(NS.r, 'embed');
  const link = slide.rels.find((r) => r.id === id);
  return link && !link.external ? link.target : null;
}

export const hasCaptions = (video: Element): boolean => desc(video, NS.p173, 'track').length > 0;

function languageName(lang: string): string {
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' }).of(lang) ?? lang;
  } catch {
    return lang;
  }
}

/** Puts captions into the copy for one embedded video that has none. */
export function addCaptions(pkg: Package, slide: Slide, video: Element, cues: Cue[], lang: string): void {
  const media = mediaOf(video)!;
  const doc = slide.doc;
  const partPath = nextFreePath(pkg, (n) => `ppt/media/captions${n}.vtt`);
  pkg.putFile(partPath, strToU8(writeCaptions(cues)), 'text/vtt');
  const id = pkg.addRelationship(slide.path, TRACK_LINK, relative(slide.path.slice(0, slide.path.lastIndexOf('/')), partPath));
  let extLst = kid(media, NS.p14, 'extLst');
  if (!extLst) media.appendChild((extLst = make(doc, NS.p14, 'p14:extLst')));
  for (const old of kids(extLst, NS.p, 'ext')) if (old.getAttribute('uri') === TRACKS_URI) extLst.removeChild(old);
  const ext = make(doc, NS.p, 'p:ext', { uri: TRACKS_URI });
  const info = make(doc, NS.p173, 'p173:tracksInfo', { displayLoc: 'media' });
  const tracks = make(doc, NS.p173, 'p173:trackLst');
  const track = make(doc, NS.p173, 'p173:track', { id: commentId(partPath), label: languageName(lang), lang });
  track.setAttributeNS(NS.r, 'r:embed', id);
  tracks.appendChild(track);
  info.appendChild(tracks);
  ext.appendChild(info);
  extLst.appendChild(ext);
}
