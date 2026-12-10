# SPDX-License-Identifier: GPL-3.0-or-later
# Part of Accessible Slides (Open UX Tools). Copyright (C) 2026 Christopher J. Parker.
# Helpers for adding slides to the shared base.
import copy
import re
from lxml import etree
from pptx.util import Emu, Pt
from base import LANG, W, H, LM, FOOT_Y, FOOT_H, IN, FONT, TEXT

A = '{http://schemas.openxmlformats.org/drawingml/2006/main}'
P = '{http://schemas.openxmlformats.org/presentationml/2006/main}'


def layout(prs, name):
    for l in prs.slide_layouts:
        if l.name == name:
            return l
    raise KeyError(name)


def fill(tf, items):
    """items: str, or list of str / (level, str). **text** is bold."""
    if isinstance(items, str):
        items = [items]
    tf.clear()
    first = True
    for item in items:
        lvl, text = (item if isinstance(item, tuple) else (0, item))
        p = tf.paragraphs[0] if first else tf.add_paragraph()
        first = False
        p.level = lvl
        if text.startswith('# '):
            # A heading line inside a column: bold, no bullet
            text = '**' + text[2:] + '**'
            pPr = p._p.get_or_add_pPr()
            pPr.set('marL', '0'); pPr.set('indent', '0')
            etree.SubElement(pPr, A + 'buNone')
        for i, part in enumerate(re.split(r'\*\*', text)):
            if not part:
                continue
            r = p.add_run()
            r.text = part
            if i % 2:
                r.font.bold = True


def by_idx(slide, idx):
    for s in slide.placeholders:
        if s.placeholder_format.idx == idx:
            return s
    raise KeyError(idx)


def set_lang(slide):
    for tag in ('rPr', 'endParaRPr', 'defRPr'):
        for el in slide._element.iter(A + tag):
            el.set('lang', LANG)
    # Runs python-pptx made without rPr
    for r in slide._element.iter(A + 'r'):
        if r.find(A + 'rPr') is None:
            rpr = etree.SubElement(r, A + 'rPr')
            r.remove(rpr)
            r.insert(0, rpr)
            rpr.set('lang', LANG)


def notes(slide, text):
    tf = slide.notes_slide.notes_text_frame
    paras = [t for t in text.strip().split('\n\n')]
    tf.text = paras[0]
    for t in paras[1:]:
        tf.add_paragraph().text = t
    for el in slide.notes_slide._element.iter(A + 'r'):
        rpr = el.find(A + 'rPr')
        if rpr is None:
            rpr = etree.Element(A + 'rPr')
            el.insert(0, rpr)
        rpr.set('lang', LANG)


def slide_number_text(slide, n, total):
    """“Slide n of total”, last in reading order. Named as Accessible Slides
    names the numbers it adds, so the app recognises it and does not add another."""
    tb = slide.shapes.add_textbox(Emu(W - LM - int(3.2 * IN)), Emu(FOOT_Y), Emu(int(3.2 * IN)), Emu(FOOT_H))
    tb.name = 'Slide number (Accessible Slides)'
    tf = tb.text_frame
    tf.word_wrap = False
    bp = tf._txBody.find(A + 'bodyPr')
    for k in ('lIns', 'rIns', 'tIns', 'bIns'):
        bp.set(k, '0')
    bp.set('anchor', 'b')
    p = tf.paragraphs[0]
    p.alignment = 3  # right
    r = p.add_run()
    r.text = f'Slide {n} of {total}'
    r.font.size = Pt(24)
    # font inherits the theme (Arial)


def slide_number_placeholder(slide, lay):
    """Copies the layout's slide-number placeholder onto the slide (PowerPoint only
    shows footers that exist on the slide)."""
    for sp in lay.placeholders:
        if sp.placeholder_format.type is not None and str(sp.placeholder_format.type).startswith('SLIDE_NUMBER'):
            el = copy.deepcopy(sp._element)
            # keep the inherited position; leave the field so it updates
            el.find(P + 'spPr').clear()
            slide.shapes._spTree.append(el)
            return


def mark_decorative(pic):
    cnv = pic._element.find('.//' + P + 'cNvPr')
    ext = etree.SubElement(etree.SubElement(cnv, A + 'extLst'), A + 'ext')
    ext.set('uri', '{C183D7F6-B498-43B3-948B-1728B52AA6E4}')
    d = etree.SubElement(ext, '{http://schemas.microsoft.com/office/drawing/2017/decorative}decorative')
    d.set('val', '1')


def alt(shape, text):
    shape._element.find('.//' + P + 'cNvPr').set('descr', text)


def renumber_ids(slide):
    """Unique shape ids within a slide (copied placeholders can clash)."""
    seen = set()
    nxt = 100
    for el in slide._element.iter(P + 'cNvPr'):
        i = el.get('id')
        if i in seen:
            el.set('id', str(nxt))
            nxt += 1
        seen.add(el.get('id'))
