# SPDX-License-Identifier: GPL-3.0-or-later
# Part of EverySlide (Open UX Tools). Copyright (C) 2026 Christopher J. Parker.
# Turns the layouts and slides described in decks.py into a PowerPoint file.
# All positions are points on a 960 x 540 page: 12 columns of 50 with gaps of 24.
import copy
import datetime
import io
import re
from xml.sax.saxutils import escape

import segno
from lxml import etree
from PIL import Image, ImageDraw
from pptx import Presentation
from pptx.chart.data import CategoryChartData
from pptx.dml.color import RGBColor
from pptx.enum.chart import XL_CHART_TYPE, XL_LABEL_POSITION, XL_MARKER_STYLE
from pptx.enum.dml import MSO_LINE, MSO_THEME_COLOR
from pptx.enum.shapes import MSO_SHAPE
from pptx.opc.constants import RELATIONSHIP_TYPE as RT
from pptx.opc.package import Part
from pptx.opc.packuri import PackURI
from pptx.oxml import parse_xml
from pptx.util import Emu, Pt

PT = 12700
W, H = 960, 540
LANG = 'en-GB'
FONT = 'Arial'
SITE = 'https://everyslide.co.uk/'
LICENCE = 'https://creativecommons.org/licenses/by-nc/4.0/'
A = '{http://schemas.openxmlformats.org/drawingml/2006/main}'
P = '{http://schemas.openxmlformats.org/presentationml/2006/main}'
R = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'
NS = ' '.join(f'xmlns:{k}="{v[1:-1]}"' for k, v in (('a', A), ('p', P), ('r', R)))
DECORATIVE = ('<a:extLst><a:ext uri="{C183D7F6-B498-43B3-948B-1728B52AA6E4}"><adec:decorative '
              'xmlns:adec="http://schemas.microsoft.com/office/drawing/2017/decorative" val="1"/></a:ext></a:extLst>')
# Links keep the colour of the text around them, so there is only ever one text colour.
LINK_COLOUR = ('<a:extLst xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:ext uri="{A12FA001-AC4F-418D-AE19-62706E023703}">'
               '<ahyp:hlinkClr xmlns:ahyp="http://schemas.microsoft.com/office/drawing/2018/hyperlinkcolor" val="tx"/></a:ext></a:extLst>')

FIXED_COLOURS = (f'<p:clrMapOvr {NS}><a:overrideClrMapping bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" '
                 + ' '.join(f'accent{i}="accent{i}"' for i in range(1, 7)) + ' hlink="dk1" folHlink="dk1"/></p:clrMapOvr>')

# Colour names: ink is the text colour and paper the page colour. In a dark file
# they swap. dark and light never swap; the EverySlide slide uses them, because a
# QR code scans more reliably when it is dark on light.
SCHEME = {'ink': 'tx1', 'paper': 'bg1', 'accent': 'accent1', 'drab': 'accent2', 'dark': 'dk1', 'light': 'lt1'}
THEME = {'ink': MSO_THEME_COLOR.TEXT_1, 'paper': MSO_THEME_COLOR.BACKGROUND_1, 'accent': MSO_THEME_COLOR.ACCENT_1,
         'drab': MSO_THEME_COLOR.ACCENT_2, 'dark': MSO_THEME_COLOR.DARK_1, 'light': MSO_THEME_COLOR.LIGHT_1}


def col(n):
    """Left edge of column n (0 to 11)."""
    return 48 + 74 * n


def wide(k):
    """Width of k columns."""
    return 74 * k - 24


def emu(v):
    return round(v * PT)


def solid(c):
    return f'<a:solidFill><a:schemeClr val="{SCHEME[c]}"/></a:solidFill>'


def xfrm(x, y, w, h):
    return f'<a:xfrm><a:off x="{emu(x)}" y="{emu(y)}"/><a:ext cx="{emu(w)}" cy="{emu(h)}"/></a:xfrm>'


# --- Parts of a layout --------------------------------------------------------------

def block(x, y, w, h, c='ink', shape='rect', line=None):
    """A decorative shape. It sits in the layout, so screen readers never meet it."""
    ln = f'<a:ln w="{emu(line[1])}">{solid(line[0])}<a:miter lim="800000"/></a:ln>' if line else '<a:ln><a:noFill/></a:ln>'
    return ('deco', lambda i: (
        f'<p:sp><p:nvSpPr><p:cNvPr id="{i}" name="Decoration {i}">{DECORATIVE}</p:cNvPr><p:cNvSpPr/><p:nvPr userDrawn="1"/></p:nvSpPr>'
        f'<p:spPr>{xfrm(x, y, w, h)}<a:prstGeom prst="{shape}"><a:avLst/></a:prstGeom>{solid(c)}{ln}</p:spPr>'
        f'<p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="{LANG}"/></a:p></p:txBody></p:sp>'))


def rule(y, x=48, w=864, h=2, c='ink'):
    return block(x, y, w, h, c)


def spacing(size, title):
    """Reading text has 1.5 line spacing. Large titles are tighter; they are short."""
    return {36: 109, 54: 97, 81: 90}.get(size, 100) if title else 150


def ph(key, x, y, w, h, prompt, size=24, bold=None, c='ink', align='l', anchor='t', type='body', num=None, bullets=False,
       hang=0, gap=22, spc=None, dash=False):
    """A placeholder. `key` is how a slide names it; `prompt` is what people see before they type."""
    title = type in ('title', 'ctrTitle')
    if title and size == 24:
        size = 36
    bold = (size > 24) if bold is None else bold
    if spc is None:
        spc = {81: -100, 273: -900}.get(size, 0)
    return ('ph', dict(key=key, box=(x, y, w, h), prompt=prompt, size=size, bold=bold, c=c, align=align, anchor=anchor, type=type,
                       num=num, bullets=bullets, hang=hang, gap=gap, spc=spc, dash=dash, title=title))


def one(key, x, middle, w, prompt, size=24, **k):
    """One line of text centred on `middle`. The box is anchored at the bottom, because
    PowerPoint puts the extra line spacing above the first line and LibreOffice does not."""
    h = size * 1.149 * 1.5
    return ph(key, x, middle + size * 0.5745 - h, w, h, prompt, size, anchor='b', **k)


def level_style(d, lvl=1):
    size = d['size'] * 100
    mar, ind, bu = 0, 0, '<a:buNone/>'
    if d['num']:
        kind, start = d['num']
        mar = 74 if d['size'] == 54 else 60 if d['size'] == 36 else 44
        ind, bu = -mar, f'<a:buFont typeface="{FONT}"/><a:buAutoNum type="{kind}"' + (f' startAt="{start}"' if start > 1 else '') + '/>'
    elif d['bullets']:
        mar, ind = 28 * lvl, -28
        bu = f'<a:buFont typeface="{FONT}"/><a:buChar char="{"•" if lvl == 1 else "–"}"/>'
    elif d['hang']:
        mar, ind = d['hang'], -d['hang']
    return (f'<a:lvl{lvl}pPr marL="{emu(mar)}" indent="{emu(ind)}" algn="{d["align"]}">'
            f'<a:lnSpc><a:spcPct val="{spacing(d["size"], d["title"]) * 1000}"/></a:lnSpc>'
            f'<a:spcBef><a:spcPts val="{(0 if d["title"] or lvl > 1 else d["gap"]) * 100}"/></a:spcBef>{bu}'
            f'<a:defRPr sz="{size}" b="{int(d["bold"])}"' + (f' spc="{d["spc"]}"' if d['spc'] else '')
            + f'>{solid(d["c"])}</a:defRPr></a:lvl{lvl}pPr>')


def placeholder_xml(d, sid, idx):
    t = d['type']
    attrs = f'type="{t}"' if d['title'] else f'type="{t}" sz="quarter" idx="{idx}"' if t != 'obj' else f'sz="quarter" idx="{idx}"'
    styles = ''.join(level_style(d, n) for n in ((1, 2) if d['bullets'] else (1,)))
    line = f'<a:ln w="{emu(3)}">{solid("ink")}<a:prstDash val="dash"/></a:ln>' if d['dash'] else ''
    if t == 'sldNum':
        paras = f'<a:p><a:fld id="{{B6F15528-21DE-4FAA-801E-634DDDAF4B2B}}" type="slidenum"><a:rPr lang="{LANG}"/><a:t>‹#›</a:t></a:fld></a:p>'
        custom = ''
    else:
        paras = ''.join(f'<a:p><a:r><a:rPr lang="{LANG}"/><a:t>{escape(x)}</a:t></a:r></a:p>' for x in d['prompt'].split('\n'))
        custom = ' hasCustomPrompt="1"'
    return (f'<p:sp><p:nvSpPr><p:cNvPr id="{sid}" name="{escape(d["name"])}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr>'
            f'<p:nvPr><p:ph {attrs}{custom}/></p:nvPr></p:nvSpPr><p:spPr>{xfrm(*d["box"])}{line}</p:spPr>'
            f'<p:txBody><a:bodyPr vert="horz" wrap="square" lIns="0" tIns="0" rIns="0" bIns="0" anchor="{d["anchor"]}">'
            f'<a:noAutofit/></a:bodyPr><a:lstStyle>{styles}</a:lstStyle>{paras}</p:txBody></p:sp>')


GROUP = ('<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/>'
         '<a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>')


def background(c):
    return f'<p:bg><p:bgPr>{solid(c)}<a:effectLst/></p:bgPr></p:bg>'


def layout_xml(name, bg, parts, kind=None):
    colours = FIXED_COLOURS if name == 'EverySlide' else '<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>'
    shapes, idx, keys = '', 10, {}
    for sid, (what, d) in enumerate(parts, 2):
        if what == 'deco':
            shapes += d(sid)
            continue
        d['name'] = d['key'][0].upper() + d['key'][1:]
        shapes += placeholder_xml(d, sid, idx)
        keys[d['key']] = (sid, idx, d)
        idx += 1
    return (f'<p:sldLayout {NS} preserve="1" userDrawn="1"' + (f' type="{kind}"' if kind else '')
            + f'><p:cSld name="{name}">{background(bg) if bg != "paper" else ""}<p:spTree>{GROUP}{shapes}</p:spTree></p:cSld>{colours}</p:sldLayout>'), keys


def master_xml(rids, dark):
    base = dict(align='l', num=None, hang=0, spc=0, c='ink')
    title = level_style({**base, 'size': 36, 'bold': True, 'title': True, 'bullets': False, 'gap': 0})
    body = ''.join(level_style({**base, 'size': 24, 'bold': False, 'title': False, 'bullets': True, 'gap': 22}, n) for n in range(1, 10))
    other = ''.join(level_style({**base, 'size': 24, 'bold': False, 'title': False, 'bullets': False, 'gap': 0}, n) for n in range(1, 10))
    fonts = f'<a:latin typeface="+mn-lt"/><a:ea typeface="+mn-ea"/><a:cs typeface="+mn-cs"/></a:defRPr>'
    title = title.replace('</a:defRPr>', fonts.replace('mn-', 'mj-'))
    body, other = (x.replace('</a:defRPr>', fonts) for x in (body, other))
    head = ph('title', 48, 36, 864, 54, 'Title', type='title')[1] | {'name': 'Title'}
    text = ph('text', 48, 114, 864, 354, 'Text', bullets=True)[1] | {'name': 'Text'}
    num = one('number', 838, 498, 74, '', bold=True, align='r', type='sldNum')[1] | {'name': 'Slide number'}
    tree = (placeholder_xml(head, 2, 0).replace(' hasCustomPrompt="1"', '')
            + placeholder_xml(text, 3, 1).replace(' hasCustomPrompt="1"', '') + placeholder_xml(num, 4, 4))
    ids = ''.join(f'<p:sldLayoutId id="{2147483661 + i}" r:id="{r}"/>' for i, r in enumerate(rids))
    a, b = ('dk1', 'lt1') if dark else ('lt1', 'dk1')
    a2, b2 = ('dk2', 'lt2') if dark else ('lt2', 'dk2')
    return (f'<p:sldMaster {NS} preserve="1"><p:cSld>{background("paper")}<p:spTree>{GROUP}{tree}</p:spTree></p:cSld>'
            f'<p:clrMap bg1="{a}" tx1="{b}" bg2="{a2}" tx2="{b2}" ' + ' '.join(f'accent{i}="accent{i}"' for i in range(1, 7))
            + ' hlink="hlink" folHlink="folHlink"/>'
            f'<p:sldLayoutIdLst>{ids}</p:sldLayoutIdLst><p:hf hdr="0" ftr="0" dt="0"/>'
            f'<p:txStyles><p:titleStyle>{title}</p:titleStyle><p:bodyStyle>{body}</p:bodyStyle><p:otherStyle>{other}</p:otherStyle></p:txStyles>'
            '</p:sldMaster>')


def theme_xml(old, name, c, dark):
    """Only the colours of one Wada combination, repeated to fill PowerPoint's twelve places."""
    ink, paper = (c['light'], c['dark']) if dark else (c['dark'], c['light'])
    accent, drab = c.get('accent', ink), c.get('drab', ink)
    slots = dict(dk1=c['dark'], lt1=c['light'], dk2=c['dark'], lt2=c['light'], accent1=accent, accent2=drab, accent3=ink, accent4=accent,
                 accent5=drab, accent6=ink, hlink=ink, folHlink=ink)
    scheme = f'<a:clrScheme name="{name}">' + ''.join(f'<a:{k}><a:srgbClr val="{v}"/></a:{k}>' for k, v in slots.items()) + '</a:clrScheme>'
    font = f'<a:latin typeface="{FONT}"/><a:ea typeface=""/><a:cs typeface=""/>'
    xml = re.sub(r'<a:clrScheme .*?</a:clrScheme>', scheme, old.decode(), flags=re.S)
    xml = re.sub(r'<a:fontScheme .*?</a:fontScheme>', f'<a:fontScheme name="{FONT}"><a:majorFont>{font}</a:majorFont>'
                 f'<a:minorFont>{font}</a:minorFont></a:fontScheme>', xml, flags=re.S)
    return re.sub(r'(<a:theme [^>]*name=")[^"]*"', rf'\1{name}"', xml).encode()


# --- Pictures ------------------------------------------------------------------------

def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def picture(draw, w, h, ink, paper):
    """A flat drawing in two colours, w x h points."""
    s = 4
    im = Image.new('RGB', (round(w * s), round(h * s)), rgb(ink))
    draw(ImageDraw.Draw(im), lambda *v: [x * s for x in v], w, h, rgb(paper), rgb(ink))
    im = im.resize((round(w * 2), round(h * 2)), Image.LANCZOS)
    out = io.BytesIO()
    im.save(out, 'PNG')
    out.seek(0)
    return out


def qr_code(dark, light):
    out = io.BytesIO()
    segno.make(SITE, error='m').save(out, kind='png', scale=16, border=4, dark='#' + dark, light='#' + light)
    out.seek(0)
    return out


# --- Slides --------------------------------------------------------------------------

class Deck:
    def __init__(self, spec, dark):
        self.spec, self.dark, c = spec, dark, spec['colours']
        self.ink, self.paper = (c['light'], c['dark']) if dark else (c['dark'], c['light'])
        self.prs = prs = Presentation()
        prs.slide_width, prs.slide_height = emu(W), emu(H)
        master = prs.slide_masters[0].part
        rels = sorted((r for r in master.rels.values() if r.reltype == RT.SLIDE_LAYOUT),
                      key=lambda r: int(re.search(r'(\d+)\.xml$', str(r.target_part.partname))[1]))
        first, self.keys, rids = rels[0].target_part, {}, []
        for i, (name, kind, bg, parts) in enumerate(spec['layouts']):
            xml, keys = layout_xml(name, bg, parts, kind)
            if i < len(rels):
                part, rid = rels[i].target_part, rels[i].rId
                part._element = parse_xml(xml)
            else:
                part = type(first)(PackURI(f'/ppt/slideLayouts/slideLayout{i + 1}.xml'), first.content_type, first.package, parse_xml(xml))
                part.relate_to(master, RT.SLIDE_MASTER)
                rid = master.relate_to(part, RT.SLIDE_LAYOUT)
            self.keys[name] = keys
            rids.append(rid)
        for r in rels[len(spec['layouts']):]:
            master.drop_rel(r.rId)
        master._element = parse_xml(master_xml(rids, dark))
        for part in [master, *(master.related_part(r) for r in rids)]:   # forget python-pptx's copies of the old contents
            for name in ('slide_master', 'slide_layout'):
                part.__dict__.pop(name, None)
        theme = next(r.target_part for r in master.rels.values() if r.reltype == RT.THEME)
        theme._blob = theme_xml(theme.blob, spec['name'], c, dark)
        for d in prs.part._element.iter(A + 'defRPr'):
            d.set('sz', '2400')
            d.set('lang', LANG)
        self.slides, self.links = {}, []
        for s in spec['slides']:
            self.add(**s)
        for slide, el, target in self.links:
            self.link(slide, el, target)
        self.properties()

    def add(self, layout, key=None, notes='', hidden=False, title=None, marker=None, track=None, **content):
        lay = next(x for x in self.prs.slide_layouts if x.name == layout)
        slide = self.prs.slides.add_slide(lay)
        n = len(self.slides) + 1
        self.slides[key or n] = slide
        if title:
            content['title'] = title
        tree, keys = slide.shapes._spTree, self.keys[layout]
        have = {('title' if s.is_placeholder and s.placeholder_format.type in (1, 3) else s.placeholder_format.idx): s for s in slide.placeholders}
        unknown = set(content) - set(keys)
        assert not unknown, (layout, unknown)
        for k, (sid, idx, d) in keys.items():
            if d['type'] == 'sldNum':
                el = copy.deepcopy(next(s for s in lay.placeholders if s.placeholder_format.idx == idx)._element)
                el.find(P + 'spPr').clear()
                body = el.find(P + 'txBody')
                body.find(A + 'lstStyle').clear()
                body.replace(body.find(A + 'bodyPr'), etree.SubElement(body, A + 'bodyPr'))
                tree.append(el)
                continue
            shape = have['title' if d['title'] else idx]
            tree.remove(shape._element)
            if k not in content:
                assert d['dash'], (n, layout, 'missing', k)   # only the logo is left for people to fill
            tree.append(shape._element)
            shape.name = d['name']
            if k == 'place' and marker:
                draw_group(slide, *marker)
                tree.append(shape._element)
            if k in content:
                self.fill(slide, shape, d, content[k])
            if d['title'] and track:   # sits at the top of the page, so it comes next in the reading order
                draw_group(slide, *track)
        if layout == 'EverySlide':   # these colours never swap, so the link needs the dark colour too
            slide._element.find(P + 'clrMapOvr').getparent().replace(slide._element.find(P + 'clrMapOvr'), parse_xml(FIXED_COLOURS))
        for i, el in enumerate(slide._element.iter(P + 'cNvPr'), 1):
            el.set('id', str(i))
        self.notes(slide, notes)
        if hidden:
            slide._element.set('show', '0')

    def fill(self, slide, shape, d, value):
        if isinstance(value, str):
            value = [value]
        if isinstance(value, list):
            return self.text(slide, shape, value)
        kind, *args = value
        getattr(self, kind)(slide, shape, d, *args)

    def text(self, slide, shape, paras):
        """**bold**, [words](#slide or web address), and a new line inside a paragraph."""
        body = shape._element.find(P + 'txBody')
        for p in body.findall(A + 'p'):
            body.remove(p)
        for t in paras:
            p = etree.SubElement(body, A + 'p')
            self.runs(slide, p, t)

    def runs(self, slide, p, t, props=''):
        bold = False
        for bit in re.split(r'(\*\*|\n|\[[^\]]+\]\([^)]+\))', t):
            if bit == '**':
                bold = not bold
            elif bit == '\n':
                p.append(parse_xml(f'<a:br {NS}><a:rPr lang="{LANG}"/></a:br>'))
            elif bit:
                m = re.fullmatch(r'\[([^\]]+)\]\(([^)]+)\)', bit)
                r = parse_xml(f'<a:r {NS}><a:rPr lang="{LANG}"' + (' b="1"' if bold else '') + f'>{props}</a:rPr><a:t>{escape(m[1] if m else bit)}</a:t></a:r>')
                p.append(r)
                if m:
                    self.links.append((slide, r.find(A + 'rPr'), m[2]))

    def link(self, slide, el, target):
        h = etree.SubElement(el, A + 'hlinkClick')
        if target.startswith('#'):
            h.set(R + 'id', slide.part.relate_to(self.slides[target[1:]].part, RT.SLIDE))
            h.set('action', 'ppaction://hlinksldjump')
        else:
            h.set(R + 'id', slide.part.relate_to(target, RT.HYPERLINK, is_external=True))
        if el.tag == A + 'rPr':
            h.append(parse_xml(LINK_COLOUR))

    # Fillers for placeholders that hold something other than text
    def filled(self, slide, shape, d, words):
        """The right answer: a dark row with light text, and words that say so."""
        self.text(slide, shape, [words])
        sp = shape._element.find(P + 'spPr')
        x, y, w, h = d['box']
        middle = y + h - d['size'] * 0.5745
        body = shape._element.find('.//' + A + 'bodyPr')
        body.set('lIns', str(emu(12)))
        body.set('bIns', str(emu(36 - d['size'] * 0.5745)))
        sp.append(parse_xml(xfrm(x - 12, middle - 36, w + 12, 72).replace('<a:xfrm', f'<a:xfrm {NS}', 1)))
        sp.append(parse_xml(solid('ink').replace('<a:solidFill', f'<a:solidFill {NS}', 1)))
        for r in shape._element.iter(A + 'rPr'):
            r.append(parse_xml(solid('paper').replace('<a:solidFill', f'<a:solidFill {NS}', 1)))
        for p in shape._element.iter(A + 'p'):
            pPr = p.find(A + 'pPr')
            if pPr is None:
                pPr = etree.Element(A + 'pPr')
                p.insert(0, pPr)
            pPr.append(parse_xml(f'<a:buClr {NS}><a:schemeClr val="bg1"/></a:buClr>'))

    def pic(self, slide, shape, d, draw, alt):
        x, y, w, h = d['box']
        p = shape.insert_picture(picture(draw, w, h, self.ink, self.paper))
        c = p._element.find('.//' + P + 'cNvPr')
        c.set('descr', alt)
        c.set('name', d['name'])

    def qr(self, slide, shape, d, alt):
        c = self.spec['colours']
        p = shape.insert_picture(qr_code(c['dark'], c['light']))
        e = p._element.find('.//' + P + 'cNvPr')
        e.set('descr', alt)
        e.set('name', d['name'])

    def drawing(self, slide, shape, d, shapes, alt):
        """Shapes grouped into one drawing with one description."""
        shape._element.getparent().remove(shape._element)
        draw_group(slide, d['name'], shapes, alt)

    def table(self, slide, shape, d, widths, heights, rows, alt, right=(), reverse=None, strong=()):
        """`right`: columns of numbers. `reverse`: the suggested column. `strong`: rows in bold."""
        x, y, w, h = d['box']
        frame = shape.insert_table(len(rows), len(rows[0]))
        frame.left, frame.top, frame.width, frame.height = (Emu(emu(v)) for v in (x, y, sum(widths), heights * len(rows)))
        c = frame._element.find('.//' + P + 'cNvPr')
        c.set('name', d['name'])
        c.set('descr', alt)
        t = frame.table
        pr = t._tbl.tblPr
        pr.set('firstRow', '1')
        pr.set('bandRow', '0')
        for old in pr.findall(A + 'tableStyleId'):
            pr.remove(old)
        etree.SubElement(pr, A + 'tableStyleId').text = '{2D5ABB26-0587-4C30-8999-92F81FD0307C}'   # No Style, No Grid
        for i, v in enumerate(widths):
            t.columns[i].width = Emu(emu(v))
        for r, row in enumerate(rows):
            t.rows[r].height = Emu(emu(heights))
            for k, v in enumerate(row):
                cell, rev = t.cell(r, k), k == reverse
                ink = 'paper' if rev else 'ink'
                tc = cell._tc
                body = tc.find(A + 'txBody')
                p = body.find(A + 'p')
                p.append(parse_xml(f'<a:pPr {NS} algn="{"r" if k in right else "l"}"><a:lnSpc><a:spcPct val="100000"/></a:lnSpc></a:pPr>'))
                self.runs(slide, p, f'**{v}**' if (r == 0 or r in strong) else v, solid(ink))
                for q in p.iter(A + 'rPr'):
                    q.set('sz', '2400')
                last = k == len(row) - 1
                thick = 4 if r == 0 and not rev else 2
                line = lambda side, c, wd: f'<a:{side} w="{emu(wd)}">{solid(c)}</a:{side}>'
                none = lambda side: f'<a:{side} w="0"><a:noFill/></a:{side}>'
                top = line('lnT', 'accent', 10) if rev and r == 0 else none('lnT') if r == 0 else line('lnT', ink, 4 if r == 1 and not rev else 2)
                bottom = line('lnB', ink, thick) if not (rev and r == len(rows) - 1) else line('lnB', 'ink', 2)
                old = tc.find(A + 'tcPr')
                if old is not None:
                    tc.remove(old)
                left = 24 if rev else 0
                tc.append(parse_xml(f'<a:tcPr {NS} marL="{emu(left)}" marR="{emu(0 if last else 12)}" marT="{emu(4)}" marB="{emu(4)}" anchor="ctr">'
                                    f'{none("lnL")}{none("lnR")}{top}{bottom}{solid("ink") if rev else "<a:noFill/>"}</a:tcPr>'))

    def chart(self, slide, shape, d, how, names, series, alt, key=0, fmt='0', top=None, marks=()):
        """`marks`: a marker for each line, such as 'SQUARE'. It also shows the first value of each line."""
        data = CategoryChartData(number_format=fmt)
        data.categories = names
        for n, v in series:
            data.add_series(n, v)
        kind = {'bars': XL_CHART_TYPE.BAR_CLUSTERED, 'columns': XL_CHART_TYPE.COLUMN_CLUSTERED, 'lines': XL_CHART_TYPE.LINE}[how]
        frame = shape.insert_chart(kind, data)
        c = frame._element.find('.//' + P + 'cNvPr')
        c.set('name', d['name'])
        c.set('descr', alt)
        ch = frame.chart
        ch.has_legend = ch.has_title = False
        ch.font.size, ch.font.name = Pt(24), FONT
        ch.font.color.theme_color = THEME['ink']
        cat, val = ch.category_axis, ch.value_axis
        for el in ch._chartSpace.iter('{*}axId', '{*}crossAx'):   # python-pptx writes negative ids, which the file format does not allow
            el.set('val', el.get('val').lstrip('-'))
        cat.format.line.width = Pt(2)
        cat.format.line.color.theme_color = THEME['ink']
        cat.major_tick_mark = cat.minor_tick_mark = val.major_tick_mark = val.minor_tick_mark = -4142
        val.visible = val.has_major_gridlines = False
        val.minimum_scale = 0
        if top:
            val.maximum_scale = top
        plot = ch.plots[0]
        if how == 'lines':
            for i, s in enumerate(plot.series):
                s.smooth = False
                s.format.line.width = Pt(6 if i == key else 4)
                s.format.line.color.theme_color = THEME['accent' if i == key else 'ink']
                s.format.line.dash_style = (MSO_LINE.SOLID, MSO_LINE.DASH, MSO_LINE.ROUND_DOT)[i]
                s.marker.style = XL_MARKER_STYLE[marks[i]] if marks else -4142
                if marks:
                    s.marker.size = 20
                    s.marker.format.fill.solid()
                    s.marker.format.fill.fore_color.theme_color = THEME['accent' if i == key else 'ink']
                    s.marker.format.line.width = Pt(3)
                    s.marker.format.line.color.theme_color = THEME['ink']
                    first = s.points[0].data_label
                    first.position = XL_LABEL_POSITION.BELOW if list(s.values)[0] == min(v[0] for _, v in series) else XL_LABEL_POSITION.ABOVE
                    first.text_frame.text = f'{list(s.values)[0]:.0f}'
                    f = first.text_frame.paragraphs[0].runs[0].font
                    f.size, f.bold, f.name = Pt(24), i == key, FONT
                    f.color.theme_color = THEME['ink']
                label = s.points[len(names) - 1].data_label   # the name sits at the end of its line
                label.position = XL_LABEL_POSITION.RIGHT
                tf = label.text_frame
                tf.word_wrap = False
                tf.text = f'{s.name} {list(s.values)[-1]:.0f}'
                f = tf.paragraphs[0].runs[0].font
                f.size, f.bold, f.name = Pt(24), i == key, FONT
                f.color.theme_color = THEME['ink']
            # Room on the right for the names
            area = ch._chartSpace.chart.plotArea
            lay = area.find('{http://schemas.openxmlformats.org/drawingml/2006/chart}layout')
            new = parse_xml('<c:layout xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:manualLayout><c:layoutTarget val="inner"/>'
                            '<c:xMode val="edge"/><c:yMode val="edge"/><c:x val="0.01"/><c:y val="0.04"/>'
                            f'<c:w val="{.74 if marks else .76}"/><c:h val="0.8"/></c:manualLayout></c:layout>')
            area.replace(lay, new) if lay is not None else area.insert(0, new)
            return
        if how == 'bars':
            cat.reverse_order = True
        plot.gap_width = 33 if how == 'bars' else 10
        plot.has_data_labels = True
        lab = plot.data_labels
        lab.position, lab.number_format, lab.number_format_is_linked = XL_LABEL_POSITION.OUTSIDE_END, fmt, False
        lab.font.size, lab.font.bold, lab.font.name = Pt(24), True, FONT
        lab.font.color.theme_color = THEME['ink']
        s = plot.series[0]
        s.invert_if_negative = False
        for i in range(len(names)):
            f = s.points[i].format
            f.fill.solid()
            f.fill.fore_color.theme_color = THEME['accent' if i == key else 'drab' if how == 'columns' else 'ink']
            f.line.width = Pt(4)
            f.line.color.theme_color = THEME['ink']

    def notes(self, slide, text):
        assert text, 'every slide needs notes'
        frame = slide.notes_slide.notes_text_frame
        frame.text = text.strip().replace('\n\n', '\n')
        for el in slide.notes_slide._element.iter(A + 'r'):
            r = el.find(A + 'rPr')
            if r is None:
                r = etree.Element(A + 'rPr')
                el.insert(0, r)
            r.set('lang', LANG)

    def properties(self):
        s = self.spec
        for el in self.prs.notes_master.part._element.iter(A + 'defRPr'):
            el.set('sz', '1800')
        for r in self.prs.notes_master.part.rels.values():
            if r.reltype == RT.THEME:   # notes: Arial, black on white, for printing and reading on screen
                blob = getattr(r.target_part, '_blob', None) or etree.tostring(r.target_part._element)
                r.target_part._blob = re.sub(rb'(<a:(?:major|minor)Font>\s*<a:latin typeface=")[^"]*"', rb'\1Arial"', blob)
                if hasattr(r.target_part, '_element'):
                    for f in r.target_part._element.iter(A + 'latin'):
                        f.set('typeface', FONT)
        cp = self.prs.core_properties
        cp.title = f'{s["name"]}{" (dark)" if self.dark else ""}: slide template'
        cp.author = cp.last_modified_by = 'Christopher J. Parker'
        cp.subject = 'Accessible slide template'
        cp.keywords = 'slide template; accessible; neurodivergent friendly; EverySlide'
        cp.language, cp.version = LANG, '1.2'
        cp.created = cp.modified = datetime.datetime(2026, 12, 25, 12)
        cp.comments = (f'{s["name"]} is a slide template by Christopher J. Parker for EverySlide ({SITE}). © 2026 Christopher J. Parker. '
                       f'Licence: CC BY-NC 4.0, with extra permission; see README.')
        rows = {'Copyright': '© 2026 Christopher J. Parker', 'Licence': 'CC BY-NC 4.0, with extra permission for presenting at work, in paid teaching and at paid events',
                'Licence address': LICENCE, 'Source': SITE}
        xml = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/custom-properties" '
               'xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">'
               + ''.join(f'<property fmtid="{{D5CDD505-2E9C-101B-9397-08002B2CF9AE}}" pid="{i}" name="{k}"><vt:lpwstr>{escape(v)}</vt:lpwstr></property>'
                         for i, (k, v) in enumerate(rows.items(), 2)) + '</Properties>')
        pkg = self.prs.part.package
        pkg.relate_to(Part(PackURI('/docProps/custom.xml'), 'application/vnd.openxmlformats-officedocument.custom-properties+xml', pkg, xml.encode()),
                      'http://schemas.openxmlformats.org/officeDocument/2006/relationships/custom-properties')


def draw_group(slide, name, shapes, alt=None):
    """shapes: (x, y, w, h, colour, shape, outline). No alt text marks the group as decorative."""
    g = slide.shapes.add_group_shape()
    g.name = name
    c = g._element.find('.//' + P + 'cNvPr')
    if alt:
        c.set('descr', alt)
    else:
        c.append(parse_xml(DECORATIVE.replace('<a:extLst', f'<a:extLst {NS}', 1)))
    for x, y, w, h, colour, kind, line in shapes:
        if line:   # keep the outline inside the shape's own size
            x, y, w, h = x + line[1] / 2, y + line[1] / 2, w - line[1], h - line[1]
        s = g.shapes.add_shape({'oval': MSO_SHAPE.OVAL, 'diamond': MSO_SHAPE.DIAMOND}.get(kind, MSO_SHAPE.RECTANGLE), *(Emu(emu(v)) for v in (x, y, w, h)))
        s._element.remove(s._element.find(P + 'style'))   # no shadow and no colours from outside the set
        s.name = 'Part of ' + name.lower()
        if colour:
            s.fill.solid()
            s.fill.fore_color.theme_color = THEME[colour]
        else:
            s.fill.background()
        if line:
            s.line.color.theme_color, s.line.width = THEME[line[0]], Pt(line[1])
        else:
            s.line.fill.background()
        if not alt:
            s._element.find('.//' + P + 'cNvPr').append(parse_xml(DECORATIVE.replace('<a:extLst', f'<a:extLst {NS}', 1)))
