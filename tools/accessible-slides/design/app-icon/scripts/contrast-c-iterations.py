# SPDX-License-Identifier: GPL-3.0-or-later
import json,sys
I=json.load(open(sys.argv[1]))
def L(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    c=[x/12.92 if x<=0.04045 else ((x+0.055)/1.055)**2.4 for x in c]
    return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2]
def cr(a,b):
    a,b=L(a),L(b); return (max(a,b)+0.05)/(min(a,b)+0.05)
print('| Version | Mode | Pair | Worst ratio | 3:1 |'); print('|---|---|---|---|---|')
for n,v in I.items():
  for mode,p in v['palette'].items():
    pairs=[('dark side vs light side',p['dark'],p['light']),('text on dark side',[p['on_dark']],p['dark']),('text on light side',[p['on_light']],p['light'])]
    if 'accent' in p: pairs.append(('yellow heading on dark side',[p['accent']],p['dark']))
    if 'bg' in p: pairs+= [('blue field vs dark half',p['bg'],p['dark']),('blue field vs light half',p['bg'],p['light'])]
    for name,A,B in pairs:
      w=min(cr(a,b) for a in A for b in B)
      print(f"| {v['title']} | {mode} | {name} | {w:.2f}:1 | {'pass' if w>=3 else 'FAIL'} |")
