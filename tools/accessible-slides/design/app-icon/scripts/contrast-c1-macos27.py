# SPDX-License-Identifier: GPL-3.0-or-later
"""Contrast for C1 macOS 27, including the plate tint blended over each side."""
import json, sys
P = json.load(open(sys.argv[1]))
def rgb(h): h = h.lstrip('#'); return [int(h[i:i+2], 16) for i in (0, 2, 4)]
def hexs(c): return '#' + ''.join(f'{round(x):02X}' for x in c)
def mix(base, top, a): return hexs([b*(1-a)+t*a for b, t in zip(rgb(base), rgb(top))])
def L(h):
    c = [x/255 for x in rgb(h)]; c = [x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4 for x in c]
    return .2126*c[0]+.7152*c[1]+.0722*c[2]
def cr(a, b): a, b = L(a), L(b); return (max(a, b)+.05)/(min(a, b)+.05)
print('| Mode | Pair | Worst ratio | 3:1 |\n|---|---|---|---|')
for m, p in P.items():
    pd = [mix(c, p['plate_dark'][0], p['plate_dark'][1]) for c in p['dark']]
    pl = [mix(c, p['plate_light'][0], p['plate_light'][1]) for c in p['light']]
    rows = [('dark side vs light side', p['dark'], p['light']),
            ('text on dark side (on plate)', [p['on_dark']], pd),
            ('text on light side (on plate)', [p['on_light']], pl)]
    for n, A, B in rows:
        w = min(cr(a, b) for a in A for b in B)
        print(f'| {m} | {n} | {w:.2f}:1 | {"pass" if w >= 3 else "FAIL"} |')
