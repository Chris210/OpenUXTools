// SPDX-License-Identifier: GPL-3.0-or-later
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const dir = process.argv[2], out = process.argv[3];
const names = {'a-remade':'A · Remade','b-focus':'B · Focus','c-contrast':'C · Contrast'};
const uri = f => 'data:image/svg+xml;base64,' + fs.readFileSync(f).toString('base64');
const sizes = [128, 64, 32, 16];
function row(n, mode) {
  const src = uri(path.join(dir, n, `preview-${mode}.svg`));
  return sizes.map(s => `<div class="cell"><img src="${src}" style="width:${s}px;height:${s}px;border-radius:${s*0.225}px"><span>${s}</span></div>`).join('');
}
(async () => {
  const b = await chromium.launch();
  // 1) True-pixel legibility sheet (1x), light and dark desktop.
  let html = `<style>body{margin:0;font:600 14px -apple-system,Helvetica,sans-serif}
   .band{display:flex;gap:40px;padding:24px 32px}.light{background:#ECECEF;color:#1d1f23}.dark{background:#1E1F23;color:#eee}
   .dir{display:flex;flex-direction:column;gap:10px}.icons{display:flex;align-items:flex-end;gap:18px}
   .cell{display:flex;flex-direction:column;align-items:center;gap:6px;font-weight:400;font-size:11px}</style>`;
  for (const mode of ['light','dark']) {
    html += `<div class="band ${mode}">` + Object.keys(names).map(n =>
      `<div class="dir"><div>${names[n]} · ${mode}</div><div class="icons">${row(n, mode)}</div></div>`).join('') + '</div>';
  }
  let p = await b.newPage({viewport:{width:1100,height:400}, deviceScaleFactor:1});
  await p.setContent(html); await p.waitForTimeout(200);
  await p.screenshot({path: path.join(out,'sizes-true-pixels.png'), fullPage:true});
  // 2) Overview for people (2x): big icon light + dark per direction.
  html = `<style>body{margin:0;font:15px -apple-system,Helvetica,sans-serif;background:#F4F4F6;color:#1d1f23}
   .wrap{display:grid;grid-template-columns:repeat(3,1fr);gap:28px;padding:32px}
   .card{background:#fff;border-radius:18px;padding:22px}.pair{display:flex;gap:16px;padding:12px;border-radius:12px}
   h2{margin:0 0 12px;font-size:19px}.pair.d{background:#1E1F23}.pair.l{background:#E6E7EB}
   img{border-radius:22.5%}</style><div class="wrap">` +
   Object.keys(names).map(n => `<div class="card"><h2>${names[n]}</h2>
     <div class="pair l"><img width="200" height="200" src="${uri(path.join(dir,n,'preview-light.svg'))}"></div>
     <div style="height:12px"></div>
     <div class="pair d"><img width="200" height="200" src="${uri(path.join(dir,n,'preview-dark.svg'))}"></div></div>`).join('') + '</div>';
  p = await b.newPage({viewport:{width:1000,height:600}, deviceScaleFactor:2});
  await p.setContent(html); await p.waitForTimeout(200);
  await p.screenshot({path: path.join(out,'overview.png'), fullPage:true});
  await b.close();
})();
