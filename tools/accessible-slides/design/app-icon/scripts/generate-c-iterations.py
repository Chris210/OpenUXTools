# SPDX-License-Identifier: GPL-3.0-or-later
"""Five iterations of direction C (Contrast), as layered 1024 x 1024 SVGs."""
import os, sys, json
OUT = sys.argv[1]; S = 1024

def svg(body):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{S}" height="{S}" '
            f'viewBox="0 0 {S} {S}">{body}</svg>\n')
def rr(x, y, w, h, r, fill):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}"/>'
def lg(i, a, b, x2=0, y2=1):
    return (f'<linearGradient id="{i}" x1="0" y1="0" x2="{x2}" y2="{y2}">'
            f'<stop offset="0" stop-color="{a}"/><stop offset="1" stop-color="{b}"/></linearGradient>')
def clipped(i, shape, inner):
    return f'<defs><clipPath id="{i}">{shape}</clipPath></defs><g clip-path="url(#{i})">{inner}</g>'
LEFT = '<rect width="512" height="1024"/>'
RIGHT = '<rect x="512" width="512" height="1024"/>'

# Each iteration: palettes (light, dark) and a layer builder. Gradient pairs are
# (top, bottom). 'checks' lists colour pairs for the contrast table.
IT = {}

def it(name, title, note):
    def deco(fn):
        IT[name] = dict(fn=fn, title=title, note=note); return fn
    return deco

@it('c1-diagonal', 'C1 · Diagonal', 'The split leans, so the icon feels like it is moving.')
def c1(p, k):
    dark = '<polygon points="0,0 624,0 400,1024 0,1024"/>'
    light = '<polygon points="624,0 1024,0 1024,1024 400,1024"/>'
    bars = lambda f: rr(192, 336, 640, 112, 56, f) + rr(192, 512, 528, 80, 40, f) + rr(192, 656, 408, 80, 40, f)
    return [('0-background-dark', f'<defs>{lg(k+"d", *p["dark"])}</defs>' + dark.replace('/>', f' fill="url(#{k}d)"/>')),
            ('0-background-light', f'<defs>{lg(k+"l", *p["light"])}</defs>' + light.replace('/>', f' fill="url(#{k}l)"/>')),
            ('1-text-on-dark', clipped(k+'a', dark, bars(p['on_dark']))),
            ('2-text-on-light', clipped(k+'b', light, bars(p['on_light'])))]

@it('c2-paper-ink', 'C2 · Paper and ink', 'Warm paper and deep navy. Each side uses the other side\'s colour for its text.')
def c2(p, k):
    bars = lambda f: rr(192, 336, 640, 112, 56, f) + rr(192, 512, 528, 80, 40, f) + rr(192, 656, 408, 80, 40, f)
    return [('0-background-ink', f'<defs>{lg(k+"d", *p["dark"])}</defs><rect width="512" height="1024" fill="url(#{k}d)"/>'),
            ('0-background-paper', f'<defs>{lg(k+"l", *p["light"])}</defs><rect x="512" width="512" height="1024" fill="url(#{k}l)"/>'),
            ('1-text-on-ink', clipped(k+'a', LEFT, bars(p['on_dark']))),
            ('2-text-on-paper', clipped(k+'b', RIGHT, bars(p['on_light'])))]

@it('c3-disc', 'C3 · Disc', 'A split disc on a blue field, like Apple\'s own centred-symbol icons. The blue keeps the outline clear on any Dock.')
def c3(p, k):
    disc = lambda half: f'<circle cx="512" cy="512" r="336"/>'
    bars = lambda f: rr(288, 392, 448, 96, 48, f) + rr(288, 528, 368, 68, 34, f) + rr(288, 636, 264, 68, 34, f)
    dl = clipped(k+'x', LEFT, f'<circle cx="512" cy="512" r="336" fill="{p["dark"][0]}"/>')
    dr = clipped(k+'y', RIGHT, f'<circle cx="512" cy="512" r="336" fill="{p["light"][0]}"/>')
    return [('0-background', f'<defs>{lg(k+"g", *p["bg"])}</defs><rect width="1024" height="1024" fill="url(#{k}g)"/>'),
            ('1-disc-dark-half', dl), ('2-disc-light-half', dr),
            ('3-text-on-dark', clipped(k+'a', LEFT, bars(p['on_dark']))),
            ('4-text-on-light', clipped(k+'b', RIGHT, bars(p['on_light'])))]

@it('c4-slab', 'C4 · Slab', 'A light panel slides in over a dark field. Liquid Glass gives the panel real depth.')
def c4(p, k):
    panel = '<rect x="512" y="128" width="640" height="768" rx="104"/>'
    bars = lambda f: rr(176, 344, 664, 112, 56, f) + rr(176, 520, 552, 80, 40, f) + rr(176, 664, 432, 80, 40, f)
    return [('0-background-dark', f'<defs>{lg(k+"d", *p["dark"])}</defs><rect width="1024" height="1024" fill="url(#{k}d)"/>'),
            ('1-panel', f'<defs>{lg(k+"l", *p["light"])}</defs>' + panel.replace('/>', f' fill="url(#{k}l)"/>')),
            ('2-text-on-dark', clipped(k+'a', '<path fill-rule="evenodd" d="M0 0H1024V1024H0Z M616 128H1048A104 104 0 0 1 1152 232V792A104 104 0 0 1 1048 896H616A104 104 0 0 1 512 792V232A104 104 0 0 1 616 128Z"/>', bars(p['on_dark']))),
            ('3-text-on-panel', clipped(k+'b', panel, bars(p['on_light'])))]

@it('c5-two-lines', 'C5 · Two lines', 'Only two lines, larger, with a yellow heading. Fewest shapes; boldest at 16 px.')
def c5(p, k):
    head = lambda f: rr(184, 384, 656, 136, 68, f)
    body = lambda f: rr(184, 584, 480, 104, 52, f)
    return [('0-background-dark', f'<defs>{lg(k+"d", *p["dark"])}</defs><rect width="512" height="1024" fill="url(#{k}d)"/>'),
            ('0-background-light', f'<defs>{lg(k+"l", *p["light"])}</defs><rect x="512" width="512" height="1024" fill="url(#{k}l)"/>'),
            ('1-text-on-dark', clipped(k+'a', LEFT, head(p['accent']) + body(p['on_dark']))),
            ('2-text-on-light', clipped(k+'b', RIGHT, head(p['on_light']) + body(p['on_light'])))]

PAL = {
 'c1-diagonal': {'light': dict(dark=('#222A3A', '#0B0E15'), light=('#FFFFFF', '#E8ECF2'), on_dark='#FFFFFF', on_light='#1F56A8'),
                 'dark':  dict(dark=('#151A25', '#06080C'), light=('#E2E7EF', '#C9D0DB'), on_dark='#E2E7EF', on_light='#1A4A91')},
 'c2-paper-ink': {'light': dict(dark=('#1B2B4D', '#0B1426'), light=('#FDF9F1', '#EDE4D3'), on_dark='#FDF9F1', on_light='#14213D'),
                  'dark':  dict(dark=('#132038', '#070C17'), light=('#DCD4C4', '#C7BDA9'), on_dark='#DCD4C4', on_light='#101A30')},
 'c3-disc': {'light': dict(bg=('#3B7DE3', '#2A62C0'), dark=('#10141C', '#10141C'), light=('#FFFFFF', '#FFFFFF'), on_dark='#FFFFFF', on_light='#1F56A8'),
             'dark':  dict(bg=('#3466BE', '#2C5CB0'), dark=('#07090D', '#07090D'), light=('#DCE3EE', '#DCE3EE'), on_dark='#DCE3EE', on_light='#1F56A8')},
 'c4-slab': {'light': dict(dark=('#252D3E', '#0B0E15'), light=('#FFFFFF', '#E9EDF3'), on_dark='#FFFFFF', on_light='#1F56A8'),
             'dark':  dict(dark=('#181D28', '#06080C'), light=('#E2E7EF', '#CBD2DD'), on_dark='#E2E7EF', on_light='#1A4A91')},
 'c5-two-lines': {'light': dict(dark=('#1E2534', '#090C12'), light=('#FFFFFF', '#E9EDF3'), on_dark='#FFFFFF', on_light='#1F56A8', accent='#FFC940'),
                  'dark':  dict(dark=('#141923', '#05070A'), light=('#E2E7EF', '#CBD2DD'), on_dark='#E2E7EF', on_light='#1A4A91', accent='#F0B429')},
}

for name, spec in IT.items():
    for mode, p in PAL[name].items():
        d = os.path.join(OUT, name, mode); os.makedirs(d, exist_ok=True)
        layers = spec['fn'](p, f'{name[:2]}{mode[0]}')
        body = ''
        for i, (ln, l) in enumerate(layers):
            open(os.path.join(d, ln + '.svg'), 'w').write(svg(l))
            body += l.replace('id="', f'id="L{i}').replace('url(#', f'url(#L{i}')
        open(os.path.join(OUT, name, f'preview-{mode}.svg'), 'w').write(svg(body))
json.dump({n: dict(title=IT[n]['title'], note=IT[n]['note'], palette=PAL[n]) for n in IT},
          open(os.path.join(OUT, 'iterations.json'), 'w'), indent=2)
