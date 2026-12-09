// SPDX-License-Identifier: GPL-3.0-or-later
import '@openuxtools/common/base.css';
import './styles.css';
import { announce, initThemePicker, initTool, isDesktopApp } from '@openuxtools/common';

initTool();

const themeSelect = document.querySelector<HTMLSelectElement>('#theme');
if (themeSelect) initThemePicker(themeSelect);

const platform = document.querySelector('#platform');
if (platform) platform.textContent = isDesktopApp() ? 'Desktop app' : 'Web browser';

const offline = document.querySelector('#offline');
if (offline) {
  if (isDesktopApp()) {
    offline.textContent = 'Built in: all files are on this computer';
  } else if (!('serviceWorker' in navigator)) {
    offline.textContent = 'Not supported by this browser';
  } else if (import.meta.env.DEV) {
    offline.textContent = 'Off in development mode';
  } else {
    offline.textContent = 'Setting up…';
    navigator.serviceWorker.ready.then(() => {
      offline.textContent = 'Ready: this tool now works without a connection';
    });
  }
}

document.querySelector('#announce')?.addEventListener('click', () => {
  announce('Announcement received. Screen reader support is working.');
});
