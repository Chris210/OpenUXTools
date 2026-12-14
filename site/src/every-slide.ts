// SPDX-License-Identifier: GPL-3.0-or-later
import '@openuxtools/common/base.css';
import './every-slide.css';
import { getTheme } from '@openuxtools/common';

const theme = getTheme();
if (theme !== 'system') document.documentElement.dataset.theme = theme;

async function showReleases(target: HTMLElement) {
  const response = await fetch('./appcast.xml', { cache: 'no-cache' });
  if (!response.ok) return;
  const feed = new DOMParser().parseFromString(await response.text(), 'application/xml');
  if (!feed.querySelector('rss > channel')) return;

  const list = document.createElement('ul');
  const sparkle = 'http://www.andymatuschak.org/xml-namespaces/sparkle';
  for (const item of feed.querySelectorAll('rss > channel > item')) {
    const version = item.getElementsByTagNameNS(sparkle, 'shortVersionString')[0]?.textContent;
    const build = item.getElementsByTagNameNS(sparkle, 'version')[0]?.textContent;
    if (!build) continue;
    const row = document.createElement('li');
    const name = document.createElement('strong');
    name.textContent = version ? `Version ${version} · Build ${build}` : `Build ${build}`;
    row.append(name);
    const date = new Date(item.querySelector('pubDate')?.textContent ?? '');
    if (Number.isFinite(date.getTime())) {
      const time = document.createElement('time');
      time.dateTime = date.toISOString();
      time.textContent = date.toLocaleDateString('en-GB', { dateStyle: 'long' });
      row.append(time);
    }
    const notes = item.querySelector('description')?.textContent?.trim();
    if (notes) {
      const description = document.createElement('p');
      description.textContent = notes;
      row.append(description);
    }
    list.append(row);
  }

  if (list.childElementCount) {
    target.replaceChildren(list);
  } else {
    target.textContent = 'No updates have been published yet.';
  }
}

const releases = document.getElementById('releases');
if (releases) {
  showReleases(releases).catch(() => {
    releases.textContent = 'Unable to check for updates. Check your connection and reload this page.';
  });
}
