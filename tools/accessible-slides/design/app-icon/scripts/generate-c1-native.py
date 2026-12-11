# SPDX-License-Identifier: GPL-3.0-or-later
"""C1 in the style of Apple's own macOS 27 icons.

Bold brand-colour gradient background, one solid foreground object (a slide
card) sliced into layers, simple geometry. The diagonal contrast split now
lives on the card. Layer files are flat and opaque; preview-native-*.svg
roughly simulates the 2026 crisp specular rim and defined shadow.
"""
import os, sys, json
OUT = sys.argv[1]; S = 1024
def svg(b): return f'<svg xmlns="http://www.w3.org/2000/svg" width="{S}" height="{S}" viewBox="0 0 {S} {S}">{b}</svg>\n'
def rr(x, y, w, h, r, fill, extra=''): return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}"{extra}/>'
def lg(i, a, b, x2=0, y2=1, o0=1, o1=1):
    return (f'<linearGradient id="{i}" x1="0" y1="0" x2="{x2}" y2="{y2}"><stop offset="0" stop-color="{a}" stop-opacity="{o0}"/>'
            f'<stop offset="1" stop-color="{b}" stop-opacity="{o1}"/></linearGradient>')

CARD = (128, 244, 768, 536, 104)
DARKCUT = '60,160 631,160 393,864 60,864'   # left of the diagonal (618,200)-(406,824)
LIGHTCUT = '631,160 980,160 980,864 393,864'
BARS = [(216, 358, 488, 76, 38), (216, 474, 424, 76, 38), (216, 590, 336, 76, 38)]   # equal heights

PAL = {
 'light': dict(bg=('#4D8FF5', '#2B68E0'), card_dark='#10141D', card_light='#FFFFFF',
               on_dark='#FFFFFF', on_light='#1D57C9'),
 'dark':  dict(bg=('#1F2228', '#0E1013'), card_dark='#2A6BF0', card_light='#E3E8F0',
               on_dark='#FFFFFF', on_light='#12306E'),
}
def clip(i, pts): return f'<clipPath id="{i}"><polygon points="{pts}"/></clipPath>'
def card(fill): return rr(*CARD, fill)
def bars(fill, extra=''): return ''.join(rr(*b, fill, extra) for b in BARS)

def layers(p):
    return [
      ('1-card-dark-part', f'<defs>{clip("a", DARKCUT)}</defs><g clip-path="url(#a)">{card(p["card_dark"])}</g>'),
      ('2-card-light-part', f'<defs>{clip("b", LIGHTCUT)}</defs><g clip-path="url(#b)">{card(p["card_light"])}</g>'),
      ('3-text-on-dark', f'<defs>{clip("c", DARKCUT)}</defs><g clip-path="url(#c)">{bars(p["on_dark"])}</g>'),
      ('4-text-on-light', f'<defs>{clip("d", LIGHTCUT)}</defs><g clip-path="url(#d)">{bars(p["on_light"])}</g>'),
    ]

def preview(p, native):
    d = f'<defs>{lg("bg", *p["bg"])}{clip("a", DARKCUT)}{clip("b", LIGHTCUT)}'
    if native:
        d += (lg('rimT', '#FFFFFF', '#FFFFFF', 0, 1, 0.9, 0) + lg('rimB', '#000000', '#000000', 0, 1, 0, 0.35) +
              '<filter id="sh" x="-20%" y="-20%" width="140%" height="160%">'
              '<feDropShadow dx="0" dy="22" stdDeviation="26" flood-color="#000" flood-opacity="0.40"/>'
              '<feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#000" flood-opacity="0.28"/></filter>'
              '<filter id="shs" x="-10%" y="-40%" width="120%" height="200%">'
              '<feDropShadow dx="0" dy="7" stdDeviation="7" flood-color="#000" flood-opacity="0.32"/></filter>')
    d += f'</defs><rect width="1024" height="1024" fill="url(#bg)"/>'
    f = ' filter="url(#sh)"' if native else ''
    d += f'<g{f}><g clip-path="url(#a)">{card(p["card_dark"])}</g><g clip-path="url(#b)">{card(p["card_light"])}</g></g>'
    fs = ' filter="url(#shs)"' if native else ''
    d += f'<g{fs}><g clip-path="url(#a)">{bars(p["on_dark"])}</g><g clip-path="url(#b)">{bars(p["on_light"])}</g></g>'
    if native:
        x, y, w, h, r = CARD
        d += rr(x + 2, y + 2, w - 4, h - 4, r - 2, 'none', ' stroke="url(#rimT)" stroke-width="4"')
        d += rr(x + 2, y + 2, w - 4, h - 4, r - 2, 'none', ' stroke="url(#rimB)" stroke-width="4"')
        d += ''.join(rr(bx + 1.5, by + 1.5, bw - 3, bh - 3, br - 1.5, 'none', ' stroke="url(#rimT)" stroke-width="3" stroke-opacity="0.7"') for bx, by, bw, bh, br in BARS)
    return d

for mode, p in PAL.items():
    d = os.path.join(OUT, mode); os.makedirs(d, exist_ok=True)
    for n, l in layers(p): open(os.path.join(d, n + '.svg'), 'w').write(svg(l))
    open(os.path.join(OUT, f'preview-flat-{mode}.svg'), 'w').write(svg(preview(p, False)))
    open(os.path.join(OUT, f'preview-glass-{mode}.svg'), 'w').write(svg(preview(p, True)))
json.dump(PAL, open(os.path.join(OUT, 'palette.json'), 'w'), indent=2)
