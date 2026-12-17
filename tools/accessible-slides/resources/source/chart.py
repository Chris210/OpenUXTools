# SPDX-License-Identifier: GPL-3.0-or-later
# Part of Accessible Slides (Open UX Tools). Copyright (C) 2026 Christopher J. Parker.
# Draws contrast-chart.png: WCAG 2.2 AA minimum contrast ratios, with direct
# labels and patterns so colour is never the only cue.
import os
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

HERE = os.path.dirname(os.path.abspath(__file__))
plt.rcParams['font.family'] = ['Arial', 'Liberation Sans', 'sans-serif']
plt.rcParams['hatch.linewidth'] = 2
fig, ax = plt.subplots(figsize=(7, 4.5), dpi=200)
fig.patch.set_facecolor('#FAF8F3'); ax.set_facecolor('#FAF8F3')
labels = ['Body text', 'Large text', 'Graphics and\ninterface parts']
vals = [4.5, 3, 3]; cols = ['#1F5F99', '#B35900', '#5B3F8C']; hat = ['', '//', '..']
bars = ax.bar(labels, vals, color=cols, hatch=hat, edgecolor='#FAF8F3', width=0.6)
for b, v in zip(bars, vals):
    ax.text(b.get_x() + b.get_width() / 2, v + 0.12, f'{v:g} : 1', ha='center', va='bottom', fontsize=20, fontweight='bold', color='#1D1F23')
ax.set_ylim(0, 5.4); ax.set_yticks([])
for s in ['top', 'right', 'left']:
    ax.spines[s].set_visible(False)
ax.spines['bottom'].set_color('#1D1F23'); ax.spines['bottom'].set_linewidth(2)
ax.tick_params(axis='x', labelsize=17, colors='#1D1F23', length=0)
ax.set_title('Minimum contrast ratios, WCAG 2.2 level AA', fontsize=18, color='#1D1F23', loc='left', pad=14)
fig.tight_layout(); fig.savefig(os.path.join(HERE, 'contrast-chart.png'), facecolor=fig.get_facecolor())
