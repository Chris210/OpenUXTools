# SPDX-License-Identifier: GPL-3.0-or-later
"""Generate the three app icon directions as layered SVGs (1024 x 1024)."""
import os, sys, json
OUT = sys.argv[1]
S = 1024

def svg(body, bg=None):
    b = f'<rect width="{S}" height="{S}" fill="{bg}"/>' if bg else ''
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{S}" height="{S}" viewBox="0 0 {S} {S}">'
            f'{b}{body}</svg>\n')

def rr(x, y, w, h, r, fill, extra=''):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}"{extra}/>'

# Palettes: light (default) and dark. Background is a two-stop gradient that
# Icon Composer recreates natively; it is listed here for the previews only.
PAL = {
  'light': dict(bg=('#2C6BD0', '#1A4A99'), paper='#FFFFFF', ink='#1F56A8', back='#FFC940',
                dark='#14181F', light='#FFFFFF', ring='#FFC940'),
  'dark':  dict(bg=('#1D3A6B', '#0E1D38'), paper='#DCE3EE', ink='#1F56A8', back='#E0952B',
                dark='#0B0D11', light='#DCE3EE', ring='#F0B429'),
}

def remade(p):
    """A: the original slide behind, the remade slide in front."""
    # A gap cut from the original slide keeps the two edges apart, so neither
    # depends on the other for contrast.
    knock = ('<defs><mask id="K" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024">'
             '<rect width="1024" height="1024" fill="#fff"/>'
             '<rect x="260" y="340" width="664" height="484" rx="96" fill="#000"/></mask></defs>')
    back = knock + ('<g mask="url(#K)">' +
                    rr(132, 236, 560, 392, 64, p['back'], ' transform="rotate(-9 412 432)"') + '</g>')
    front = rr(292, 372, 600, 420, 64, p['paper'])
    bars = (rr(364, 452, 300, 80, 40, p['ink']) + rr(364, 580, 440, 52, 26, p['ink']) +
            rr(364, 668, 330, 52, 26, p['ink']))
    return [('1-original-slide', back), ('2-remade-slide', front), ('3-text', bars)]

def focus(p):
    """B: a slide wearing a keyboard focus ring."""
    # The ring is a filled shape (outer minus inner), not a stroke.
    ring = ('<path fill-rule="evenodd" d="M240 228 H784 A112 112 0 0 1 896 340 V684 A112 112 0 0 1 784 796 '
            'H240 A112 112 0 0 1 128 684 V340 A112 112 0 0 1 240 228 Z '
            'M252 276 H772 A76 76 0 0 0 772 276 Z" fill="none"/>')
    outer = (128, 228, 768, 568, 112)
    inner = (176, 276, 672, 472, 76)
    def rrpath(x, y, w, h, r):
        return (f'M{x+r} {y} H{x+w-r} A{r} {r} 0 0 1 {x+w} {y+r} V{y+h-r} A{r} {r} 0 0 1 {x+w-r} {y+h} '
                f'H{x+r} A{r} {r} 0 0 1 {x} {y+h-r} V{y+r} A{r} {r} 0 0 1 {x+r} {y} Z')
    ring = f'<path fill-rule="evenodd" fill="{p["ring"]}" d="{rrpath(*outer)} {rrpath(*inner)}"/>'
    slide = rr(212, 312, 600, 400, 48, p['paper'])
    bars = (rr(276, 384, 300, 80, 40, p['ink']) + rr(276, 508, 440, 52, 26, p['ink']) +
            rr(276, 596, 330, 52, 26, p['ink']))
    return [('1-focus-ring', ring), ('2-slide', slide), ('3-text', bars)]

def contrast(p):
    """C: one set of text lines that stays readable on dark and on light."""
    clipL = '<clipPath id="L"><rect x="0" y="0" width="512" height="1024"/></clipPath>'
    clipR = '<clipPath id="R"><rect x="512" y="0" width="512" height="1024"/></clipPath>'
    bars = lambda f: (rr(200, 336, 624, 112, 56, f) + rr(200, 512, 520, 80, 40, f) +
                      rr(200, 656, 400, 80, 40, f))
    return [('0-background-dark-half', f'<rect width="512" height="1024" fill="{p["dark"]}"/>'),
            ('0-background-light-half', f'<rect x="512" width="512" height="1024" fill="{p["light"]}"/>'),
            ('1-text-on-dark', f'<defs>{clipL}</defs><g clip-path="url(#L)">{bars(p["light"])}</g>'),
            ('2-text-on-light', f'<defs>{clipR}</defs><g clip-path="url(#R)">{bars(p["ink"])}</g>')]

DIRS = {'a-remade': remade, 'b-focus': focus, 'c-contrast': contrast}

def composite(layers, p):
    g = (f'<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">'
         f'<stop offset="0" stop-color="{p["bg"][0]}"/><stop offset="1" stop-color="{p["bg"][1]}"/>'
         f'</linearGradient></defs><rect width="{S}" height="{S}" fill="url(#bg)"/>')
    # Clip-path ids repeat across layers; give each layer its own namespace.
    body = ''
    for i, (_, l) in enumerate(layers):
        body += l.replace('id="L"', f'id="L{i}"').replace('id="R"', f'id="R{i}"') \
                 .replace('url(#L)', f'url(#L{i})').replace('url(#R)', f'url(#R{i})').replace('id="K"', f'id="K{i}"').replace('url(#K)', f'url(#K{i})')
    return svg(g + body)

meta = {}
for name, fn in DIRS.items():
    for mode, p in PAL.items():
        layers = fn(p)
        d = os.path.join(OUT, name, mode)
        os.makedirs(d, exist_ok=True)
        for lname, l in layers:
            open(os.path.join(d, lname + '.svg'), 'w').write(svg(l))
        open(os.path.join(OUT, name, f'preview-{mode}.svg'), 'w').write(composite(layers, p))
    meta[name] = PAL
json.dump(PAL, open(os.path.join(OUT, 'palette.json'), 'w'), indent=2)
