# SPDX-License-Identifier: GPL-3.0-or-later
import json, sys
P = json.load(open(sys.argv[1]))
def L(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    c = [x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4 for x in c]; return .2126*c[0]+.7152*c[1]+.0722*c[2]
def cr(a, b): a, b = L(a), L(b); return (max(a, b)+.05)/(min(a, b)+.05)
print('| Mode | Pair | Worst ratio | 3:1 |\n|---|---|---|---|')
for m, p in P.items():
    for n, A, B in [('card dark part vs background', [p['card_dark']], p['bg']),
                    ('card light part vs background', [p['card_light']], p['bg']),
                    ('card dark part vs light part', [p['card_dark']], [p['card_light']]),
                    ('text on dark part', [p['on_dark']], [p['card_dark']]),
                    ('text on light part', [p['on_light']], [p['card_light']])]:
        w = min(cr(a, b) for a in A for b in B)
        print(f'| {m} | {n} | {w:.2f}:1 | {"pass" if w >= 3 else "FAIL"} |')
