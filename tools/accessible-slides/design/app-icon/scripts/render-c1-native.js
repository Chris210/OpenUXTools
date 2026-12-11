// SPDX-License-Identifier: GPL-3.0-or-later
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const [dir, before, out] = process.argv.slice(2);
const uri = f => 'data:image/svg+xml;base64,' + fs.readFileSync(f).toString('base64');
const g = m => uri(path.join(dir, `preview-glass-${m}.svg`));
(async () => {
  const b = await chromium.launch();
  // Overview: before | flat | simulated glass | mono (rough), light and dark rows.
  const cell = (src, label, bg, filt='') => `<figure style="background:${bg}"><img src="${src}" style="${filt}"><figcaption>${label}</figcaption></figure>`;
  const rowHtml = m => {
    const bg = m === 'light' ? '#E6E7EB' : '#1E1F23';
    return `<div class="row ${m}">` +
      cell(uri(path.join(before, `preview-glass-${m}.svg`)), 'Before (last version)', bg) +
      cell(uri(path.join(dir, `preview-flat-${m}.svg`)), 'New: flat layers', bg) +
      cell(g(m), 'New: simulated macOS 27 rendering', bg) +
      cell(g(m), 'Mono, rough guide', bg, 'filter:grayscale(1) contrast(.9)') + '</div>';
  };
  let html = `<style>body{margin:0;font:15px -apple-system,Helvetica,sans-serif;background:#F4F4F6}
    .row{display:flex;gap:18px;padding:16px 24px}figure{margin:0;padding:18px;border-radius:16px;display:flex;flex-direction:column;align-items:center;gap:10px}
    img{width:200px;height:200px;border-radius:22.5%}figcaption{font-size:14px}.light figcaption{color:#1d1d1f}.dark figcaption{color:#eee}</style>
    ${rowHtml('light')}${rowHtml('dark')}`;
  let p = await b.newPage({viewport:{width:1040,height:600}, deviceScaleFactor:2});
  await p.setContent(html); await p.waitForTimeout(300);
  await p.screenshot({path: path.join(out,'overview.png'), fullPage:true});
  // True-pixel sizes.
  const sizes = [128,64,32,16];
  html = `<style>body{margin:0;font:600 14px -apple-system,Helvetica,sans-serif}.band{display:flex;gap:18px;align-items:flex-end;padding:24px 32px}
    .light{background:#ECECEF;color:#1d1d1f}.dark{background:#1E1F23;color:#eee}.c{display:flex;flex-direction:column;align-items:center;gap:6px;font:400 11px sans-serif}
    .t{width:190px}</style>` + ['light','dark'].map(m => `<div class="band ${m}"><div class="t">C1 native style · ${m}</div>` +
    sizes.map(s => `<div class="c"><img src="${g(m)}" style="width:${s}px;height:${s}px;border-radius:${s*.225}px">${s}</div>`).join('') + '</div>').join('');
  p = await b.newPage({viewport:{width:560,height:300}, deviceScaleFactor:1});
  await p.setContent(html); await p.waitForTimeout(200);
  await p.screenshot({path: path.join(out,'sizes-true-pixels.png'), fullPage:true});
  await b.close();
})();
