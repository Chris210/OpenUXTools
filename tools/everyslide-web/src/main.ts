// SPDX-License-Identifier: GPL-3.0-or-later
// EverySlide on the web. Starts the page, and connects the screens to the
// browser's Back button, file drops and closing the tab.

import '@openuxtools/common/base.css';
import '@openuxtools/common/everyslide.css';
import './styles.css';
import { registerOffline } from '@openuxtools/common';
import { app, go, onShow, openFile, path } from './app.ts';
import type { Screen, View } from './app.ts';
import { draw } from './frame.ts';
import { captionsView, imagesView, orderView, titlesView } from './views/checks.ts';
import { compareView } from './views/compare.ts';
import { doneView, downloadView } from './views/finish.ts';
import { fixesView } from './views/fixes.ts';
import { checkingView, helpView, startView } from './views/start.ts';

registerOffline();

const views: Record<Screen, () => View> = {
  start: startView, help: helpView, checking: checkingView, fixes: fixesView, images: imagesView, captions: captionsView,
  titles: titlesView, order: orderView, download: downloadView, done: doneView, compare: compareView,
};

/** The screen asked for, or the nearest one that still makes sense, such as after Back to a screen for a deck that is no longer open. */
function possible(screen: Screen): Screen {
  if (screen === 'compare') return screen;
  if (screen === 'help') return app.help ? screen : 'start';
  if (screen === 'checking') return app.opening && !app.deck ? screen : app.deck ? 'fixes' : 'start';
  if (!app.deck) return 'start';
  if (screen === 'done') return app.copies.length ? screen : 'download';
  return path().includes(screen) ? screen : 'fixes';
}

let first = true;
onShow((wanted) => {
  draw(views[possible(wanted)]());
  scrollTo(0, 0);
  // The heading says where you are now, to screen readers and the keyboard.
  if (!first) document.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
  first = false;
});
addEventListener('popstate', (event) => go(possible((event.state as { screen: Screen } | null)?.screen ?? 'start'), 'replace'));

// A deck can be dropped anywhere on the page. Without this, the browser would leave the page to open the file.
const hasFile = (event: DragEvent) => !!event.dataTransfer?.types.includes('Files');
const over = (on: boolean) => document.documentElement.classList.toggle('file-over', on);
addEventListener('dragover', (event) => {
  if (!hasFile(event)) return;
  event.preventDefault();
  over(true);
});
addEventListener('dragleave', (event) => { if (!event.relatedTarget) over(false); });
addEventListener('drop', (event) => {
  if (!hasFile(event)) return;
  event.preventDefault();
  over(false);
  const file = event.dataTransfer!.files[0];
  if (file && !document.querySelector('dialog')) void openFile(file);
});

// The browser shows its own words here: "Your changes are not saved" or similar.
addEventListener('beforeunload', (event) => { if (app.unsaved) event.preventDefault(); });

go(location.hash === '#compare' ? 'compare' : 'start', 'replace');
