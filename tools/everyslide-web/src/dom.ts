// SPDX-License-Identifier: GPL-3.0-or-later
// Small helpers for building the page.

import { ICONS } from './icons.ts';
import type { IconName } from './icons.ts';

type Child = Node | string | null | undefined | false | 0;
type Props = Record<string, unknown> & { class?: string };

/**
 * Makes an element. Properties starting with "on" are event listeners, true
 * and false set or leave out an attribute, and everything else is an
 * attribute. Text is always added as text, never as HTML.
 */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (name.startsWith('on')) el.addEventListener(name.slice(2), value as EventListener);
    else el.setAttribute(name, value === true ? '' : String(value));
  }
  el.append(...children.filter((c): c is Node | string => !!c));
  return el;
}

/** An icon beside words that say the same, so screen readers skip it. */
export function icon(name: IconName, className = ''): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', `icon ${className}`.trim());
  svg.innerHTML = ICONS[name];
  return svg;
}

type Kind = 'primary' | 'secondary' | 'quiet';

export function button(kind: Kind, label: string, onclick: (event: MouseEvent) => void, before?: IconName, after?: IconName): HTMLButtonElement {
  return h('button', { type: 'button', class: `button button--${kind}`, onclick }, before && icon(before), h('span', {}, label), after && icon(after));
}

/** A link to another site. It opens in a new tab so the deck on this page is not lost. */
export function outsideLink(kind: Kind, label: string, href: string, before: IconName = 'external'): HTMLAnchorElement {
  return h('a', { class: `button button--${kind}`, href, target: '_blank', rel: 'noopener noreferrer' }, icon(before), h('span', {}, label), h('span', { class: 'oux-visually-hidden' }, '(opens in a new tab)'));
}

/** The words and spinner a button shows while its work runs. Reduced motion gets a still hourglass (see styles.css). */
export const working = (label: string) => [icon('spinner', 'spinner'), icon('hourglass', 'hourglass'), h('span', {}, label)];

export function notice(kind: 'info' | 'check' | 'done' | 'problem', title: string, text = ''): HTMLElement {
  const icons = { info: 'info', check: 'alert', done: 'check', problem: 'fail' } as const;
  return h('div', { class: `notice notice--${kind}` }, icon(icons[kind]), h('div', {}, h('p', { class: 'strong' }, title), text && h('p', { class: 'small muted' }, text)));
}

/**
 * Asks a yes or no question. It grows out of the control that opened it.
 * Escape and "no" both keep things as they are, and the browser puts the
 * keyboard back where it was.
 */
export function confirmChoice(title: string, text: string, no: string, yes: string): Promise<boolean> {
  const from = (document.activeElement ?? document.body).getBoundingClientRect();
  return new Promise((resolve) => {
    const dialog = h('dialog', { class: 'dialog', 'aria-labelledby': 'dialog-title', 'aria-describedby': 'dialog-text' },
      h('h2', { id: 'dialog-title', class: 'h2' }, title),
      h('p', { id: 'dialog-text' }, text),
      h('div', { class: 'dialog__buttons' },
        button('secondary', no, () => dialog.close()),
        button('primary', yes, () => dialog.close('yes'))));
    dialog.addEventListener('close', () => {
      dialog.remove();
      resolve(dialog.returnValue === 'yes');
    });
    openDialog(dialog, from);
  });
}

/** Shows a dialog that grows out of the control that opened it. */
export function openDialog(dialog: HTMLDialogElement, from: DOMRect): void {
  document.body.append(dialog);
  dialog.showModal();
  const box = dialog.getBoundingClientRect();
  if (from.width && from.height < innerHeight) dialog.style.transformOrigin = `${from.x + from.width / 2 - box.x}px ${from.y + from.height / 2 - box.y}px`;
}

/** An ordinary browser download, which works in every browser. */
export function saveFile(content: BlobPart, name: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = h('a', { href: url, download: name, hidden: true });
  document.body.append(link);
  link.click();
  link.remove();
  // Long enough for a large deck to be written on a slow disk.
  setTimeout(() => URL.revokeObjectURL(url), 120_000);
}
