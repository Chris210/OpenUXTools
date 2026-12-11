# SPDX-License-Identifier: GPL-3.0-or-later
"""C1 for macOS 27: layered diagonal-contrast icon.

Layer files are flat and opaque, as Apple asks; opacity, highlights and
shadows are set in Icon Composer. preview-glass-*.svg only *simulates* the
system's Liquid Glass so the idea can be judged before Icon Composer.
"""
import os, sys, json
OUT = sys.argv[1]; S = 1024
def svg(b): return f'<svg xmlns="http://www.w3.org/2000/svg" width="{S}" height="{S}" viewBox="0 0 {S} {S}">{b}</svg>\n'
def rr(x, y, w, h, r, fill, extra=''): return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}"{extra}/>'
def lg(i, a, b, x1=0, y1=0, x2=0, y2=1, o0=1, o1=1):
    return (f'<linearGradient id="{i}" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}">'
            f'<stop offset="0" stop-color="{a}" stop-opacity="{o0}"/><stop offset="1" stop-color="{b}" stop-opacity="{o1}"/></linearGradient>')

DARK = '0,0 628,0 396,1024 0,1024'
LIGHT = '628,0 1024,0 1024,1024 396,1024'
PLATE = (128, 224, 768, 576, 128)      # slide plate, corners concentric with the icon
BARS = [(208, 352, 608, 104, 52), (208, 512, 512, 72, 36), (208, 632, 384, 72, 36)]

PAL = {
 'light': dict(dark=('#1F2638', '#05070B'), light=('#FFFFFF', '#DCE2EB'), on_dark='#FFFFFF', on_light='#1D57C9',
               plate_dark=('#FFFFFF', 0.10), plate_light=('#0B2A66', 0.06)),
 'dark':  dict(dark=('#121722', '#030406'), light=('#D5DBE5', '#B9C2CF'), on_dark='#E6EAF0', on_light='#1A47A3',
               plate_dark=('#FFFFFF', 0.08), plate_light=('#0B1A3A', 0.08)),
}

def bars(fill, extra=''): return ''.join(rr(*b, fill, extra) for b in BARS)
def clip(i, pts): return f'<clipPath id="{i}"><polygon points="{pts}"/></clipPath>'

def layers(p):
    return [
      ('0-background-dark', f'<defs>{lg("d", *p["dark"])}</defs><polygon points="{DARK}" fill="url(#d)"/>'),
      ('0-background-light', f'<defs>{lg("l", *p["light"])}</defs><polygon points="{LIGHT}" fill="url(#l)"/>'),
      ('1-slide-plate', rr(*PLATE, '#FFFFFF')),   # set to about 15% opacity in Icon Composer
      ('2-text-on-dark', f'<defs>{clip("a", DARK)}</defs><g clip-path="url(#a)">{bars(p["on_dark"])}</g>'),
      ('3-text-on-light', f'<defs>{clip("b", LIGHT)}</defs><g clip-path="url(#b)">{bars(p["on_light"])}</g>'),
    ]

def flat(p):
    d = (f'<defs>{lg("d", *p["dark"])}{lg("l", *p["light"])}{clip("a", DARK)}{clip("b", LIGHT)}</defs>'
         f'<polygon points="{DARK}" fill="url(#d)"/><polygon points="{LIGHT}" fill="url(#l)"/>')
    pd, pl = p['plate_dark'], p['plate_light']
    d += f'<g clip-path="url(#a)">{rr(*PLATE, pd[0], f" fill-opacity=\"{pd[1]}\"")}{bars(p["on_dark"])}</g>'
    d += f'<g clip-path="url(#b)">{rr(*PLATE, pl[0], f" fill-opacity=\"{pl[1]}\"")}{bars(p["on_light"])}</g>'
    return d

def glass(p):
    """Flat design plus a rough stand-in for Liquid Glass: soft shadow,
    specular rim and a faint top sheen. Not part of any layer file."""
    pd, pl = p['plate_dark'], p['plate_light']
    x, y, w, h, r = PLATE
    d = (f'<defs>{lg("d", *p["dark"])}{lg("l", *p["light"])}{clip("a", DARK)}{clip("b", LIGHT)}'
         f'{lg("rim", "#FFFFFF", "#FFFFFF", 0, 0, 1, 1, 0.85, 0.05)}'
         f'{lg("sheen", "#FFFFFF", "#FFFFFF", 0, 0, 0, 1, 0.35, 0)}'
         '<filter id="sh" x="-20%" y="-20%" width="140%" height="160%">'
         '<feDropShadow dx="0" dy="14" stdDeviation="18" flood-color="#000" flood-opacity="0.28"/></filter>'
         '<filter id="shs" x="-20%" y="-40%" width="140%" height="200%">'
         '<feDropShadow dx="0" dy="6" stdDeviation="7" flood-color="#000" flood-opacity="0.22"/></filter>'
         '</defs>'
         f'<polygon points="{DARK}" fill="url(#d)"/><polygon points="{LIGHT}" fill="url(#l)"/>')
    # plate: shadow, tint each side, sheen, rim
    d += f'<g filter="url(#sh)"><g clip-path="url(#a)">{rr(*PLATE, pd[0], f" fill-opacity=\"{pd[1]+0.04}\"")}</g>'
    d += f'<g clip-path="url(#b)">{rr(*PLATE, pl[0], f" fill-opacity=\"{pl[1]+0.02}\"")}</g></g>'
    d += rr(x, y, w, h * 0.45, r, 'url(#sheen)')
    d += rr(x + 2, y + 2, w - 4, h - 4, r - 2, 'none', ' stroke="url(#rim)" stroke-width="4"')
    # bars: shadow + colour + rim
    d += f'<g filter="url(#shs)"><g clip-path="url(#a)">{bars(p["on_dark"])}</g><g clip-path="url(#b)">{bars(p["on_light"])}</g></g>'
    d += ''.join(rr(bx + 1.5, by + 1.5, bw - 3, bh - 3, br - 1.5, 'none', ' stroke="url(#rim)" stroke-width="3" stroke-opacity="0.8"') for bx, by, bw, bh, br in BARS)
    return d

for mode, p in PAL.items():
    d = os.path.join(OUT, mode); os.makedirs(d, exist_ok=True)
    for n, l in layers(p): open(os.path.join(d, n + '.svg'), 'w').write(svg(l))
    open(os.path.join(OUT, f'preview-flat-{mode}.svg'), 'w').write(svg(flat(p)))
    open(os.path.join(OUT, f'preview-glass-{mode}.svg'), 'w').write(svg(glass(p)))
json.dump(PAL, open(os.path.join(OUT, 'palette.json'), 'w'), indent=2)
