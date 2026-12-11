# SPDX-License-Identifier: GPL-3.0-or-later
import json,sys
P=json.load(open(sys.argv[1]))
def L(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    c=[x/12.92 if x<=0.04045 else ((x+0.055)/1.055)**2.4 for x in c]
    return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2]
def cr(a,b):
    a,b=L(a),L(b); return (max(a,b)+0.05)/(min(a,b)+0.05)
pairs={'A Remade':[('remade slide','paper','bg0'),('remade slide','paper','bg1'),('original slide','back','bg0'),('original slide','back','bg1'),('text bars','ink','paper'),],
 'B Focus':[('focus ring','ring','bg0'),('focus ring','ring','bg1'),('slide','paper','bg0'),('slide','paper','bg1'),('text bars','ink','paper')],
 'C Contrast':[('halves','light','dark'),('text on dark half','light','dark'),('text on light half','ink','light')]}
rows=[]
for d,ps in pairs.items():
  for mode,p in P.items():
    q=dict(p); q['bg0'],q['bg1']=p['bg']
    for name,a,b in ps:
      v=cr(q[a],q[b]); rows.append((d,mode,name,q[a],q[b],v))
print('| Direction | Mode | Pair | Colours | Ratio | 3:1 |'); print('|---|---|---|---|---|---|')
for d,m,n,a,b,v in rows: print(f'| {d} | {m} | {n} | {a} on {b} | {v:.2f}:1 | {"pass" if v>=3 else "FAIL"} |')
