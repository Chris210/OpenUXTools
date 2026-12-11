// SPDX-License-Identifier: GPL-3.0-or-later
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const dir = process.argv[2], out = process.argv[3];
const names = Object.fromEntries(Object.entries(JSON.parse(fs.readFileSync(path.join(dir,'iterations.json')))).map(([k,v])=>[k,v.title]));
const uri = f => 'data:image/svg+xml;base64,' + fs.readFileSync(f).toString('base64');
// Neutral placeholder apps: abstract shapes, not copies of real app icons.
const ph = (bg1,bg2,shape,fg) => {
  const g = {circle:`<circle cx="512" cy="512" r="250" fill="${fg}"/>`,
    tri:`<path d="M512 250 L790 740 H234 Z" fill="${fg}"/>`,
    sq:`<rect x="292" y="292" width="440" height="440" rx="90" fill="${fg}"/>`,
    ring:`<circle cx="512" cy="512" r="230" fill="none" stroke="${fg}" stroke-width="110"/>`,
    bars:`<rect x="260" y="560" width="110" height="200" rx="40" fill="${fg}"/><rect x="457" y="420" width="110" height="340" rx="40" fill="${fg}"/><rect x="654" y="280" width="110" height="480" rx="40" fill="${fg}"/>`,
    dots:`<circle cx="380" cy="380" r="90" fill="${fg}"/><circle cx="644" cy="380" r="90" fill="${fg}"/><circle cx="380" cy="644" r="90" fill="${fg}"/><circle cx="644" cy="644" r="90" fill="${fg}"/>`,
    wave:`<path d="M220 560 Q366 380 512 560 T804 560" fill="none" stroke="${fg}" stroke-width="100" stroke-linecap="round"/>`,
    half:`<rect x="452" y="262" width="120" height="500" rx="60" fill="${fg}"/><rect x="262" y="452" width="500" height="120" rx="60" fill="${fg}"/>`}[shape];
  return 'data:image/svg+xml;base64,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${bg1}"/><stop offset="1" stop-color="${bg2}"/></linearGradient></defs><rect width="1024" height="1024" fill="url(#g)"/>${g}</svg>`).toString('base64');
};
const apps = {
 light: [ph('#F5F5F7','#DADADF','dots','#7A7F8A'), ph('#5AC8FA','#1E88E5','circle','#fff'), ph('#FFFFFF','#E9E9EE','tri','#FF5A4E'),
  ph('#34C759','#1E9E45','wave','#fff'), ph('#FFD60A','#F5A400','sq','#fff'), ph('#AF52DE','#7B2CB8','ring','#fff'),
  ph('#FF9F0A','#E0670B','bars','#fff'), ph('#FF6B8A','#E0315A','half','#fff')],
 dark: [ph('#3A3A3E','#1E1E21','dots','#A0A4AE'), ph('#1F4F78','#0E2A44','circle','#64C8FF'), ph('#2C2C30','#151518','tri','#FF6A5E'),
  ph('#1E4A2C','#0E2716','wave','#5EE07F'), ph('#4A3B0A','#2A2004','sq','#FFD60A'), ph('#3D1F52','#21102E','ring','#D08CFF'),
  ph('#4E2A08','#2B1604','bars','#FFAA3C'), ph('#4E1424','#2A0A14','half','#FF7A98')]};
const wall = {light:'radial-gradient(120% 90% at 20% 10%, #CFE3FF 0%, #9DB8E8 35%, #E6C9E8 70%, #F6E2CF 100%)',
              dark:'radial-gradient(120% 90% at 20% 10%, #2B3D66 0%, #1A2440 40%, #2E1B3B 75%, #120F1C 100%)'};
function scene(n, mode) {
  const ours = uri(path.join(dir, n, `preview-${mode}.svg`));
  const list = [...apps[mode].slice(0,5), 'OURS', ...apps[mode].slice(5)];
  const tile = (src, i) => `<div class="app">${src==='OURS'?`<div class="tip">Accessible Slides</div>`:''}<img src="${src==='OURS'?ours:src}"><i class="${src==='OURS'||i<2?'on':''}"></i></div>`;
  const fg = mode==='light' ? '#1d1d1f' : '#f2f2f4';
  return `<div class="screen ${mode}" style="background:${wall[mode]}">
   <div class="menubar" style="color:${fg}"><b>Accessible Slides</b><span>File</span><span>Edit</span><span>View</span><span>Window</span><span>Help</span><em>Thu 11 Dec 17:20</em></div>
   <div class="desk"><div class="dicon"><img src="${ours}"><span>Accessible Slides</span></div></div>
   <div class="dock">${list.map(tile).join('')}<div class="sep"></div>${tile(apps[mode][0],9)}</div>
   <div class="cap" style="color:${fg}">${names[n]} · ${mode}</div></div>`;
}
const css = `<style>body{margin:0;font:13px -apple-system,"Helvetica Neue",Helvetica,sans-serif;background:#000}
 .row{display:flex}.screen{position:relative;width:900px;height:560px;overflow:hidden}
 .menubar{height:30px;display:flex;align-items:center;gap:18px;padding:0 16px;font-size:13px}
 .menubar em{margin-left:auto;font-style:normal}
 .light .menubar{background:rgba(255,255,255,.18)}.dark .menubar{background:rgba(0,0,0,.18)}
 .desk{position:absolute;right:28px;top:58px}.dicon{display:flex;flex-direction:column;align-items:center;gap:6px;width:96px}
 .dicon img{width:64px;height:64px;border-radius:22.5%;box-shadow:0 3px 8px rgba(0,0,0,.25)}
 .dicon span{font-size:12px;text-align:center;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.6)}
 .dock{position:absolute;bottom:10px;left:50%;transform:translateX(-50%);display:flex;align-items:flex-end;gap:8px;padding:8px 10px 6px;border-radius:26px;
   border:1px solid rgba(255,255,255,.45);backdrop-filter:blur(30px) saturate(1.6)}
 .light .dock{background:rgba(255,255,255,.32);box-shadow:inset 0 1px 0 rgba(255,255,255,.7),0 8px 30px rgba(0,0,0,.15)}
 .dark .dock{background:rgba(40,40,46,.38);border-color:rgba(255,255,255,.18);box-shadow:inset 0 1px 0 rgba(255,255,255,.15),0 8px 30px rgba(0,0,0,.4)}
 .app{position:relative;display:flex;flex-direction:column;align-items:center}
 .app img{width:56px;height:56px;border-radius:22.5%;box-shadow:0 2px 5px rgba(0,0,0,.18)}
 .app i{width:4px;height:4px;border-radius:2px;margin-top:3px;background:transparent}
 .light .app i.on{background:#1d1d1f}.dark .app i.on{background:#f2f2f4}
 .sep{width:1px;height:50px;margin:0 4px 9px;background:rgba(128,128,128,.45)}
 .tip{position:absolute;bottom:72px;white-space:nowrap;padding:4px 10px;border-radius:8px;font-size:13px}
 .light .tip{background:rgba(255,255,255,.85);color:#1d1d1f}.dark .tip{background:rgba(50,50,56,.9);color:#f2f2f4}
 .cap{position:absolute;left:20px;bottom:96px;font-weight:600;font-size:15px;opacity:.85}</style>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({viewport:{width:1800,height:560}, deviceScaleFactor:2});
  for (const n of Object.keys(names)) {
    await p.setContent(css + `<div class="row">${scene(n,'light')}${scene(n,'dark')}</div>`);
    await p.waitForTimeout(300);
    await p.screenshot({path: path.join(out, `dock-${n}.png`), fullPage:true});
  }
  await p.setViewportSize({width:1800,height:950});
  await p.setContent(css + '<style>.screen{height:190px}.desk{display:none}.cap{bottom:auto;top:44px}</style>' + Object.keys(names).map(n=>`<div class="row">${scene(n,'light')}${scene(n,'dark')}</div>`).join(''));
  await p.waitForTimeout(300);
  await p.screenshot({path: path.join(out, 'dock-comparison.png'), fullPage:true});
  await b.close();
})();
