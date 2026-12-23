// SPDX-License-Identifier: GPL-3.0-or-later
// Keeps animations in step with the text they animate. An animation names the
// paragraphs it brings in by position (p:pRg st="2" end="2"), so whenever
// paragraphs are split, moved or taken out, those positions are updated.

import { NS, desc, kid, kids, path, remove } from './xml.ts';
import type { Element } from './xml.ts';

/**
 * Removes a time node, then any list it leaves empty, working up the tree.
 * If the whole animation timing ends up empty, it is removed.
 */
export function removeTimeNode(node: Element): void {
  let current: Element = node;
  for (;;) {
    const list = current.parentNode as Element | null;
    remove(current);
    if (!list || kids(list).length > 0) return;
    if (list.localName === 'tnLst') {
      const timing = list.parentNode as Element | null;
      if (timing?.localName === 'timing') remove(timing);
      return;
    }
    // An empty childTnLst sits in a p:cTn, which sits in a p:par, p:seq and so on.
    const cTn = list.parentNode as Element | null;
    const owner = cTn?.parentNode as Element | null;
    if (!cTn || !owner || owner.localName === 'timing') {
      remove(list);
      return;
    }
    current = owner;
  }
}

/** True when the timing animates single paragraphs of the shape. */
export function animatesParagraphs(timing: Element | null, shapeId: number): timing is Element {
  return !!timing && targets(timing, shapeId).some((t) => path(t, NS.p, 'txEl', 'pRg'));
}

const targets = (timing: Element, shapeId: number) =>
  desc(timing, NS.p, 'spTgt').filter((t) => t.getAttribute('spid') === String(shapeId));

/** The whole effect (one entry in PowerPoint's Animation pane) a target belongs to, else its one behaviour. */
function effectOf(target: Element): Element | null {
  let behaviour: Element | null = null;
  for (let node = target.parentNode as Element | null; node && node.localName !== 'timing'; node = node.parentNode as Element | null) {
    if (!behaviour && (node.parentNode as Element | null)?.localName === 'childTnLst') behaviour = node;
    if (node.localName === 'par' && /^(click|with|after)Effect$/.test(kid(node, NS.p, 'cTn')?.getAttribute('nodeType') ?? '')) return node;
  }
  return behaviour;
}

/**
 * Updates the animations of a shape's paragraphs. `now` gives, for each old
 * position, the positions its text is at now: none when it has gone from this
 * slide, several when it became several paragraphs. Effects left with no
 * paragraph are removed, so no click does nothing. Returns false when no
 * animation is left at all.
 */
export function moveParagraphAnimations(timing: Element, shapeId: number, now: number[][]): boolean {
  for (const target of targets(timing, shapeId)) {
    const range = path(target, NS.p, 'txEl', 'pRg');
    if (!range) continue;
    const start = Number(range.getAttribute('st') ?? 0);
    const end = Number(range.getAttribute('end') ?? start);
    const places = now.slice(start, end + 1).flat();
    if (places.length) {
      range.setAttribute('st', String(Math.min(...places)));
      range.setAttribute('end', String(Math.max(...places)));
      continue;
    }
    const effect = effectOf(target);
    // Already taken out with another target of the same effect.
    if (effect?.parentNode) removeTimeNode(effect);
  }
  if (!targets(timing, shapeId).length) {
    // The list of animated text boxes must not name one with no animation.
    const builds = kid(timing, NS.p, 'bldLst');
    if (builds) {
      for (const build of kids(builds)) if (build.getAttribute('spid') === String(shapeId)) remove(build);
      if (!kids(builds).length) remove(builds);
    }
  }
  return kids(kid(timing, NS.p, 'tnLst') ?? timing).length > 0;
}
