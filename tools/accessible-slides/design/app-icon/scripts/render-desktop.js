// SPDX-License-Identifier: GPL-3.0-or-later
// Higher-fidelity macOS 27-style desktop mock-up. Placeholder apps and
// wallpaper are drawn here; no Apple artwork is used.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const [iconDir, appwin, out, label] = process.argv.slice(2);
const b64 = (f, t) => `data:${t};base64,` + fs.readFileSync(f).toString('base64');
const icon = m => b64(path.join(iconDir, `preview-glass-${m}.svg`), 'image/svg+xml');
const win = b64(appwin, 'image/png');

// Polished placeholder icons: gradient tile, glyph with soft depth.
const ph = (a, b, glyph, fg, dark) => 'data:image/svg+xml;base64,' + Buffer.from(
 `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><defs>
  <linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>
  <filter id="s"><feDropShadow dx="0" dy="14" stdDeviation="16" flood-opacity="${dark ? .5 : .25}"/></filter></defs>
  <rect width="1024" height="1024" fill="url(#g)"/><g filter="url(#s)" fill="${fg}" stroke="${fg}">${glyph}</g></svg>`).toString('base64');
const G = {
 grid: '<g stroke="none"><circle cx="372" cy="372" r="96"/><circle cx="652" cy="372" r="96"/><circle cx="372" cy="652" r="96"/><circle cx="652" cy="652" r="96"/></g>',
 compass: '<circle cx="512" cy="512" r="300" fill="none" stroke-width="56"/><path stroke="none" d="M512 300 L580 512 L512 724 L444 512Z"/>',
 envelope: '<rect x="232" y="322" width="560" height="380" rx="56" stroke="none"/><path d="M262 360 L512 540 L762 360" fill="none" stroke-width="40" stroke="#00000033"/>',
 note: '<rect x="272" y="232" width="480" height="560" rx="60" stroke="none"/><g stroke="#00000030" stroke-width="28" stroke-linecap="round"><path d="M352 400H672M352 500H672M352 600H560"/></g>',
 cal: '<rect x="252" y="262" width="520" height="500" rx="72" stroke="none"/><rect x="252" y="262" width="520" height="130" rx="72" stroke="none" fill="#FF3B30"/><text x="512" y="660" font-family="Helvetica" font-weight="700" font-size="260" text-anchor="middle" fill="#1d1d1f" stroke="none">11</text>',
 music: '<path stroke="none" d="M640 230 V620 A110 90 0 1 1 580 540 V360 L420 400 V700 A110 90 0 1 1 360 620 V330 Z"/>',
 chart: '<g stroke="none"><rect x="262" y="560" width="120" height="200" rx="36"/><rect x="452" y="420" width="120" height="340" rx="36"/><rect x="642" y="270" width="120" height="490" rx="36"/></g>',
 photo: '<g stroke="none" opacity=".9"><circle cx="512" cy="370" r="130" fill="#FFCC00"/><circle cx="370" cy="560" r="130" fill="#FF6B6B"/><circle cx="654" cy="560" r="130" fill="#5AC8FA"/></g>',
 gear: '<circle cx="512" cy="512" r="150" fill="none" stroke-width="80"/><g stroke-width="70" stroke-linecap="round"><path d="M512 230V300M512 724V794M230 512H300M724 512H794M313 313L362 362M662 662L711 711M313 711L362 662M662 362L711 313"/></g>',
 trash: '<path stroke="none" d="M330 330 H694 L660 790 H364 Z" opacity=".85"/><rect x="290" y="270" width="444" height="50" rx="25" stroke="none"/>',
};
const apps = {
 light: [ph('#F2F2F5','#D9DADF',G.grid,'#8A8F99'), ph('#5AC8FA','#0A84FF',G.compass,'#fff'), ph('#6FD3FF','#1E8BFF',G.envelope,'#fff'),
   ph('#FFFFFF','#ECECEF',G.photo,'#fff'), ph('#FFFFFF','#EDEDF0',G.cal,'#fff'), ph('#FFE27A','#F7C600',G.note,'#fff'),
   'OURS', ph('#3AE374','#16A34A',G.chart,'#fff'), ph('#FF6E8A','#F2264E',G.music,'#fff'), ph('#A1A1A8','#6C6C73',G.gear,'#F5F5F7')],
 dark: [ph('#3A3A3F','#1F1F23',G.grid,'#9EA3AD',1), ph('#173B66','#0B2340',G.compass,'#64C8FF',1), ph('#193E68','#0C2340',G.envelope,'#6FC6FF',1),
   ph('#2C2C30','#151518',G.photo,'#fff',1), ph('#2C2C30','#151518',G.cal,'#E5E5EA',1), ph('#3F360D','#231E06',G.note,'#FFD54A',1),
   'OURS', ph('#123D22','#08210F',G.chart,'#4BE07F',1), ph('#4A1222','#2A0812',G.music,'#FF6E8A',1), ph('#3A3A3F','#1F1F23',G.gear,'#C7C7CC',1)],
};
const trash = { light: ph('#F2F2F5','#D9DADF',G.trash,'#9AA0AA'), dark: ph('#3A3A3F','#1F1F23',G.trash,'#A5AAB3',1) };

// Wallpaper: soft colour fields + film grain, original artwork.
const wall = m => m === 'light'
 ? `radial-gradient(60% 70% at 15% 20%, #9CC4FF 0%, transparent 60%), radial-gradient(55% 60% at 85% 25%, #F7B7D2 0%, transparent 60%),
    radial-gradient(70% 70% at 60% 95%, #FFD7A8 0%, transparent 65%), radial-gradient(50% 50% at 40% 60%, #B9A8FF 0%, transparent 70%), #E9E4F5`
 : `radial-gradient(60% 70% at 15% 20%, #1F3E7A 0%, transparent 60%), radial-gradient(55% 60% at 85% 25%, #5A1F4A 0%, transparent 60%),
    radial-gradient(70% 70% at 60% 95%, #6B3A1C 0%, transparent 65%), radial-gradient(50% 50% at 40% 60%, #33236E 0%, transparent 70%), #0E0D18`;
const grain = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 .07 0"/></filter><rect width="300" height="300" filter="url(#n)"/></svg>').toString('base64');

const sb = (fg) => `<svg width="16" height="12" viewBox="0 0 16 12"><path d="M8 11.5 L1 4.2 A10 10 0 0 1 15 4.2 Z" fill="${fg}"/></svg>`;
const batt = (fg) => `<svg width="26" height="12" viewBox="0 0 26 12"><rect x=".5" y=".5" width="22" height="11" rx="3.5" fill="none" stroke="${fg}" opacity=".5"/><rect x="2" y="2" width="16" height="8" rx="2" fill="${fg}"/><rect x="23.5" y="4" width="1.8" height="4" rx=".9" fill="${fg}" opacity=".5"/></svg>`;
const cc = (fg) => `<svg width="15" height="13" viewBox="0 0 15 13"><rect x=".5" y=".5" width="14" height="5" rx="2.5" fill="none" stroke="${fg}" stroke-width="1.2"/><circle cx="11.5" cy="3" r="1.6" fill="${fg}"/><rect x=".5" y="7.5" width="14" height="5" rx="2.5" fill="none" stroke="${fg}" stroke-width="1.2"/><circle cx="3.5" cy="10" r="1.6" fill="${fg}"/></svg>`;

function scene(m, withWindow) {
  const fg = m === 'light' ? '#1d1d1f' : '#f5f5f7';
  const list = apps[m];
  const tile = (src, i) => {
    const ours = src === 'OURS';
    const size = ours ? 82 : [60, 66, 72, 66, 60][Math.abs(i - 6)] || 58;  // gentle magnification around our icon
    return `<div class="app" style="--s:${size}px">${ours ? `<div class="tip">Accessible Slides</div>` : ''}
      <img src="${ours ? icon(m) : src}"><i class="${ours || i === 1 || i === 2 ? 'on' : ''}"></i></div>`;
  };
  const files = [['lecture-week-2.pptx', '#D35230'], ['open-day-talk.odp', '#2B7DE9'], ['Accessible Slides', 'APP']];
  return `<div class="screen ${m}" style="background:${wall(m)}">
   <div class="grain"></div>
   <div class="menubar" style="color:${fg}">
     <svg width="14" height="16" viewBox="0 0 14 16"><circle cx="7" cy="9" r="6" fill="${fg}"/></svg>
     <b>Accessible Slides</b><span>File</span><span>Edit</span><span>View</span><span>Window</span><span>Help</span>
     <div class="right">${batt(fg)}${sb(fg)}${cc(fg)}<span>Fri 11 Dec&nbsp;&nbsp;18:40</span></div></div>
   <div class="files">${files.map(([n, c]) => `<div class="file">${c === 'APP' ? `<img class="ficon" src="${icon(m)}">`
      : `<div class="doc"><div class="fold"></div><div class="badge" style="background:${c}">${n.split('.').pop().toUpperCase()}</div></div>`}<span>${n}</span></div>`).join('')}</div>
   ${withWindow ? `<div class="window"><img src="${win}"></div>` : ''}
   <div class="dock">${list.map(tile).join('')}<div class="sep"></div>${tile(trash[m], 20)}</div></div>`;
}
const css = `<style>
 *{box-sizing:border-box} body{margin:0;font-family:-apple-system,"SF Pro Text","Helvetica Neue",Helvetica,Arial,sans-serif}
 .screen{position:relative;width:1440px;height:900px;overflow:hidden}
 .grain{position:absolute;inset:0;background:url('${grain}');mix-blend-mode:overlay;opacity:.9}
 .menubar{position:absolute;top:0;left:0;right:0;height:28px;display:flex;align-items:center;gap:20px;padding:0 18px;font-size:13.5px;
   backdrop-filter:blur(20px)}
 .light .menubar{background:rgba(255,255,255,.22)} .dark .menubar{background:rgba(10,10,20,.25)}
 .menubar b{font-weight:700} .right{margin-left:auto;display:flex;align-items:center;gap:18px}
 .files{position:absolute;right:26px;top:52px;display:flex;flex-direction:column;gap:18px;align-items:center}
 .file{width:104px;display:flex;flex-direction:column;align-items:center;gap:6px}
 .file span{font-size:12px;font-weight:500;color:#fff;text-align:center;text-shadow:0 1px 3px rgba(0,0,0,.55);line-height:1.25}
 .light .file span{color:#1d1d1f;text-shadow:0 0 6px rgba(255,255,255,.8)}
 .doc{position:relative;width:52px;height:66px;background:linear-gradient(#fff,#f1f1f3);border-radius:4px 14px 4px 4px;box-shadow:0 2px 6px rgba(0,0,0,.25)}
 .fold{position:absolute;right:0;top:0;width:14px;height:14px;background:linear-gradient(225deg,transparent 50%,#d9d9de 50%);border-top-right-radius:4px}
 .badge{position:absolute;left:6px;bottom:8px;font-size:9px;font-weight:700;color:#fff;padding:2px 4px;border-radius:3px}
 .ficon{width:64px;height:64px;border-radius:22.5%;box-shadow:0 3px 8px rgba(0,0,0,.3)}
 .window{position:absolute;left:150px;top:70px;width:900px;border-radius:14px;overflow:hidden;
   box-shadow:0 0 0 .5px rgba(0,0,0,.25),0 22px 70px rgba(0,0,0,.35),0 4px 14px rgba(0,0,0,.18)}
 .window img{display:block;width:100%}
 .dock{position:absolute;bottom:8px;left:50%;transform:translateX(-50%);display:flex;align-items:flex-end;gap:7px;padding:9px 12px 5px;
   border-radius:30px;backdrop-filter:blur(34px) saturate(1.8)}
 .light .dock{background:linear-gradient(rgba(255,255,255,.42),rgba(255,255,255,.26));
   box-shadow:inset 0 1px 0 rgba(255,255,255,.9),inset 0 -1px 0 rgba(0,0,0,.06),0 0 0 .5px rgba(0,0,0,.12),0 12px 40px rgba(0,0,0,.18)}
 .dark .dock{background:linear-gradient(rgba(60,60,70,.45),rgba(30,30,36,.40));
   box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 0 0 .5px rgba(255,255,255,.12),0 12px 40px rgba(0,0,0,.5)}
 .app{position:relative;display:flex;flex-direction:column;align-items:center}
 .app img{width:var(--s);height:var(--s);border-radius:22.5%;box-shadow:0 3px 8px rgba(0,0,0,.22),0 0 0 .5px rgba(0,0,0,.08)}
 .app i{width:4px;height:4px;border-radius:2px;margin-top:4px;background:transparent}
 .light .app i.on{background:rgba(0,0,0,.75)} .dark .app i.on{background:rgba(255,255,255,.85)}
 .sep{width:1px;height:54px;margin:0 5px 12px;background:rgba(127,127,127,.4)}
 .tip{position:absolute;bottom:100px;white-space:nowrap;padding:5px 12px;border-radius:10px;font-size:13px;backdrop-filter:blur(20px)}
 .light .tip{background:rgba(250,250,252,.85);color:#1d1d1f;box-shadow:0 0 0 .5px rgba(0,0,0,.12),0 4px 14px rgba(0,0,0,.15)}
 .dark .tip{background:rgba(44,44,50,.88);color:#f5f5f7;box-shadow:0 0 0 .5px rgba(255,255,255,.14),0 4px 14px rgba(0,0,0,.4)}
</style>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  for (const [m, w] of [['light', true], ['dark', false]]) {
    await p.setContent(css + scene(m, w)); await p.waitForTimeout(400);
    await p.screenshot({ path: path.join(out, `desktop-${label}-${m}.png`) });
  }
  await b.close();
})();
