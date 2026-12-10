# SPDX-License-Identifier: GPL-3.0-or-later
# Part of Accessible Slides (Open UX Tools). Copyright (C) 2026 Christopher J. Parker.
# Builds the theme, slide master and layouts shared by the template and the
# teaching deck. Run with python3 -I; writes nothing itself (returns a Presentation).
import copy
import re
from pptx import Presentation
from pptx.oxml import parse_xml
from pptx.util import Emu

NS = ('xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" '
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" '
      'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"')

IN = 914400
W, H = 12192000, 6858000          # 16:9, 13.333 x 7.5 in
LM = int(0.75 * IN)               # left and right margin
CW = W - 2 * LM                   # content width
LANG = 'en-GB'

TEXT = '1D1F23'      # 15.5:1 on the background
BG = 'FAF8F3'        # BDA off-white, the same as the engine's soft background
ACCENTS = ['1F5F99', 'B35900', '5B3F8C', '2F6F6F', '6B4E16', '4D525A']  # all >= 4.5:1 on BG
FONT = 'Arial'

# Placeholder geometry (EMU)
TITLE = (LM, int(0.45 * IN), CW, int(1.3 * IN))
RULE_Y = int(1.85 * IN)
BODY_Y = int(2.1 * IN)
BODY_H = int(4.5 * IN)
FOOT_Y = int(6.8 * IN)
FOOT_H = int(0.5 * IN)
GAP = int(0.5 * IN)
HALF = (CW - GAP) // 2


def theme_xml(old: bytes) -> bytes:
    xml = old.decode('utf-8')
    scheme = (
        '<a:clrScheme name="Open UX Tools accessible">'
        f'<a:dk1><a:srgbClr val="{TEXT}"/></a:dk1><a:lt1><a:srgbClr val="{BG}"/></a:lt1>'
        '<a:dk2><a:srgbClr val="2A3B57"/></a:dk2><a:lt2><a:srgbClr val="EFECE4"/></a:lt2>'
        + ''.join(f'<a:accent{i + 1}><a:srgbClr val="{c}"/></a:accent{i + 1}>' for i, c in enumerate(ACCENTS))
        + f'<a:hlink><a:srgbClr val="{ACCENTS[0]}"/></a:hlink><a:folHlink><a:srgbClr val="{ACCENTS[2]}"/></a:folHlink>'
        '</a:clrScheme>'
    )
    xml = re.sub(r'<a:clrScheme .*?</a:clrScheme>', scheme, xml, flags=re.S)
    # Latin slot only; East Asian and complex-script slots are left to the system
    # (the project's policy for non-Latin scripts).
    fonts = (
        '<a:fontScheme name="Open UX Tools accessible">'
        f'<a:majorFont><a:latin typeface="{FONT}"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont>'
        f'<a:minorFont><a:latin typeface="{FONT}"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont>'
        '</a:fontScheme>'
    )
    xml = re.sub(r'<a:fontScheme .*?</a:fontScheme>', fonts, xml, flags=re.S)
    xml = re.sub(r'(<a:theme [^>]*name=")[^"]*"', r'\1Open UX Tools accessible"', xml)
    return xml.encode('utf-8')


def xfrm(x, y, cx, cy):
    return f'<a:xfrm><a:off x="{x}" y="{y}"/><a:ext cx="{cx}" cy="{cy}"/></a:xfrm>'


def run(text, extra=''):
    return f'<a:r><a:rPr lang="{LANG}" dirty="0"{extra}/><a:t>{text}</a:t></a:r>'


def ph(sid, name, ph_attrs, geom, prompt=None, body_pr='<a:bodyPr/>', lst='<a:lstStyle/>', paras=None):
    """A placeholder shape. `prompt` is the text people see before typing."""
    if paras is None:
        if prompt is None:
            paras = f'<a:p><a:endParaRPr lang="{LANG}"/></a:p>'
        elif isinstance(prompt, list):
            paras = ''.join(f'<a:p><a:pPr lvl="{lvl}"/>{run(t)}</a:p>' for lvl, t in prompt)
        else:
            paras = f'<a:p>{run(prompt)}</a:p>'
    custom = ' hasCustomPrompt="1"' if prompt is not None else ''
    return (
        f'<p:sp><p:nvSpPr><p:cNvPr id="{sid}" name="{name}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr>'
        f'<p:nvPr><p:ph {ph_attrs}{custom}/></p:nvPr></p:nvSpPr>'
        f'<p:spPr>{xfrm(*geom)}</p:spPr><p:txBody>{body_pr}{lst}{paras}</p:txBody></p:sp>'
    )


def rule(sid, y=RULE_Y):
    """Short accent rule under the title: decorative, 6.3:1 against the background."""
    return (
        f'<p:cxnSp><p:nvCxnSpPr><p:cNvPr id="{sid}" name="Accent rule (decorative)" descr="">'
        '<a:extLst><a:ext uri="{C183D7F6-B498-43B3-948B-1728B52AA6E4}">'
        '<adec:decorative xmlns:adec="http://schemas.microsoft.com/office/drawing/2017/decorative" val="1"/></a:ext></a:extLst>'
        '</p:cNvPr><p:cNvCxnSpPr/><p:nvPr userDrawn="1"/></p:nvCxnSpPr>'
        f'<p:spPr>{xfrm(LM, y, int(1.5 * IN), 0)}<a:prstGeom prst="line"><a:avLst/></a:prstGeom>'
        f'<a:ln w="57150" cap="rnd"><a:solidFill><a:srgbClr val="{ACCENTS[0]}"/></a:solidFill></a:ln></p:spPr></p:cxnSp>'
    )


def footers(start_id, slide_number_prompt=True):
    """Footer and slide number: 24 pt so nothing on the slide is below the minimum."""
    sld = (
        f'<a:p><a:pPr algn="r"/>{run("Slide ")}<a:fld id="{{B6F15528-21DE-4FAA-801E-634DDDAF4B2B}}" type="slidenum">'
        f'<a:rPr lang="{LANG}"/><a:t>‹#›</a:t></a:fld></a:p>'
    )
    return (
        ph(start_id, 'Footer Placeholder', 'type="ftr" sz="quarter" idx="11"', (LM, FOOT_Y, int(7.5 * IN), FOOT_H))
        + ph(start_id + 1, 'Slide Number Placeholder', 'type="sldNum" sz="quarter" idx="12"',
             (W - LM - int(3.2 * IN), FOOT_Y, int(3.2 * IN), FOOT_H), paras=sld)
    )


NO_SHRINK = '<a:bodyPr><a:noAutofit/></a:bodyPr>'   # never shrink text below the minimum: split the slide instead


def level(lvl, size, bullet=None, mar=0, indent=0, spc_before=1200, ln=150, bold=False, colour='tx1', font='+mn-lt'):
    bu = (f'<a:buClr><a:schemeClr val="accent1"/></a:buClr><a:buFont typeface="{FONT}"/><a:buChar char="{bullet}"/>'
          if bullet else '<a:buNone/>')
    b = ' b="1"' if bold else ''
    return (
        f'<a:lvl{lvl}pPr marL="{mar}" indent="{indent}" algn="l" rtl="0" eaLnBrk="1" latinLnBrk="0" hangingPunct="1">'
        f'<a:lnSpc><a:spcPct val="{ln * 1000}"/></a:lnSpc><a:spcBef><a:spcPts val="{spc_before}"/></a:spcBef>'
        f'<a:spcAft><a:spcPts val="0"/></a:spcAft>{bu}'
        f'<a:defRPr sz="{size}" kern="1200" cap="none" lang="{LANG}"{b}><a:solidFill><a:schemeClr val="{colour}"/></a:solidFill>'
        f'<a:latin typeface="{font}"/><a:ea typeface="+mn-ea"/><a:cs typeface="+mn-cs"/></a:defRPr></a:lvl{lvl}pPr>'
    )


def master_xml(layout_rids):
    title_style = level(1, 4000, ln=110, spc_before=0, bold=True, font='+mj-lt').replace('lvl1pPr', 'lvl1pPr')
    body = level(1, 2800, '•', 342900, -342900)
    body += level(2, 2400, '–', 742950, -342900, spc_before=600)
    for i in range(3, 10):
        body += level(i, 2400, '•', 742950 + (i - 2) * 342900, -342900, spc_before=600)
    other = ''.join(level(i, 2400, spc_before=0) for i in range(1, 10))
    ids = ''.join(f'<p:sldLayoutId id="{2147483649 + i}" r:id="{rid}"/>' for i, rid in enumerate(layout_rids))
    tree = (
        ph(2, 'Title Placeholder', 'type="title"', TITLE, 'Short, unique slide title',
           body_pr='<a:bodyPr vert="horz" lIns="0" rIns="0" anchor="b" anchorCtr="0"><a:noAutofit/></a:bodyPr>')
        + ph(3, 'Text Placeholder', 'type="body" idx="1"', (LM, BODY_Y, CW, BODY_H),
             [(0, 'One idea per slide, about 40 words at most'), (1, 'Second-level points are 24 pt')],
             body_pr='<a:bodyPr vert="horz" lIns="0" rIns="0" anchor="t"><a:noAutofit/></a:bodyPr>')
        + footers(4)
    )
    return (
        f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<p:sldMaster {NS}>'
        f'<p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="{BG}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>'
        '<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>'
        '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>'
        f'{tree}</p:spTree></p:cSld>'
        '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" '
        'accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>'
        f'<p:sldLayoutIdLst>{ids}</p:sldLayoutIdLst>'
        '<p:transition spd="fast"/>'   # no motion: an instant cut
        '<p:hf hdr="0" dt="0"/>'
        f'<p:txStyles><p:titleStyle>{title_style}</p:titleStyle><p:bodyStyle>{body}</p:bodyStyle>'
        f'<p:otherStyle>{other}</p:otherStyle></p:txStyles></p:sldMaster>'
    )


def layout_xml(name, typ, shapes, show_master=True):
    return (
        f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<p:sldLayout {NS} type="{typ}" preserve="1"'
        + ('' if show_master else ' showMasterSp="0"')
        + f'><p:cSld name="{name}"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>'
        '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>'
        f'{shapes}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>'
    )


T = lambda prompt='Short, unique slide title': ph(2, 'Title 1', 'type="title"', TITLE, prompt)


def layouts():
    """(name, type, shapes). Order sets the order in the New Slide menu. No Blank
    layout: every slide should have a real title."""
    big_title = (LM, int(1.9 * IN), CW, int(2.2 * IN))
    title_lst = '<a:lstStyle><a:lvl1pPr><a:defRPr sz="5400"/></a:lvl1pPr></a:lstStyle>'
    plain = lambda sz: f'<a:lstStyle><a:lvl1pPr marL="0" indent="0"><a:buNone/><a:defRPr sz="{sz}"/></a:lvl1pPr></a:lstStyle>'
    head = lambda sid, x, prompt: ph(sid, f'Heading {sid}', f'type="body" sz="quarter" idx="{sid + 10}"',
                                     (x, BODY_Y, HALF, int(0.7 * IN)), prompt,
                                     body_pr='<a:bodyPr anchor="b"><a:noAutofit/></a:bodyPr>',
                                     lst='<a:lstStyle><a:lvl1pPr marL="0" indent="0"><a:buNone/><a:defRPr sz="2800" b="1"/></a:lvl1pPr></a:lstStyle>')
    return [
        ('Title slide', 'title',
         ph(2, 'Title 1', 'type="ctrTitle"', big_title, 'Presentation title: short and specific',
            body_pr='<a:bodyPr anchor="b"><a:noAutofit/></a:bodyPr>', lst=title_lst)
         + rule(4, int(4.3 * IN))
         + ph(3, 'Subtitle 2', 'type="subTitle" idx="1"', (LM, int(4.55 * IN), CW, int(1.6 * IN)),
              'Your name, role and date', body_pr=NO_SHRINK, lst=plain(2800))
         + footers(10)),
        ('Title and content', 'obj',
         T() + rule(5) + ph(3, 'Content Placeholder 2', 'idx="1"', (LM, BODY_Y, CW, BODY_H),
                            [(0, 'One idea per slide, about 40 words at most'), (1, 'Second-level points are 24 pt')],
                            body_pr=NO_SHRINK)
         + footers(10)),
        ('Section header', 'secHead',
         ph(2, 'Title 1', 'type="title"', big_title, 'Section name', body_pr='<a:bodyPr anchor="b"><a:noAutofit/></a:bodyPr>',
            lst=title_lst)
         + rule(4, int(4.3 * IN))
         + ph(3, 'Text Placeholder 2', 'type="body" idx="1"', (LM, int(4.55 * IN), CW, int(1.6 * IN)),
              'One line on what this section covers', body_pr=NO_SHRINK, lst=plain(2800))
         + footers(10)),
        ('Two content', 'twoObj',
         T() + rule(6)
         + ph(3, 'Content Placeholder 2', 'sz="half" idx="1"', (LM, BODY_Y, HALF, BODY_H), [(0, 'Left column: read first')], body_pr=NO_SHRINK)
         + ph(4, 'Content Placeholder 3', 'sz="half" idx="2"', (LM + HALF + GAP, BODY_Y, HALF, BODY_H), [(0, 'Right column: read second')], body_pr=NO_SHRINK)
         + footers(10)),
        ('Picture with caption', 'picTx',
         T() + rule(6)
         + ph(3, 'Picture Placeholder 2', 'type="pic" idx="1"', (LM, BODY_Y, int(7.0 * IN), BODY_H),
              'Add a picture, then add alt text: what should people learn from it?', body_pr=NO_SHRINK,
              lst='<a:lstStyle><a:lvl1pPr marL="0" indent="0"><a:buNone/><a:defRPr sz="2400"/></a:lvl1pPr></a:lstStyle>')
         + ph(4, 'Caption Placeholder 3', 'type="body" sz="half" idx="2"', (LM + int(7.4 * IN), BODY_Y, CW - int(7.4 * IN), BODY_H),
              'Caption: the point of the picture in one or two sentences', body_pr=NO_SHRINK, lst=plain(2400))
         + footers(10)),
        ('Title and table', 'tbl',
         T() + rule(5)
         + ph(3, 'Table Placeholder 2', 'type="tbl" idx="1"', (LM, BODY_Y, CW, BODY_H),
              'Insert a table with a header row; no merged or empty cells', body_pr=NO_SHRINK,
              lst='<a:lstStyle><a:lvl1pPr marL="0" indent="0"><a:buNone/><a:defRPr sz="2400"/></a:lvl1pPr></a:lstStyle>')
         + footers(10)),
        ('Title only', 'titleOnly', T() + rule(4) + footers(10)),
        ('References', 'obj',
         T('References') + rule(5)
         + ph(3, 'Content Placeholder 2', 'idx="1"', (LM, BODY_Y, CW, BODY_H),
              'Harvard references, in alphabetical order, without italics', body_pr=NO_SHRINK,
              lst='<a:lstStyle><a:lvl1pPr marL="457200" indent="-457200"><a:buNone/><a:defRPr sz="2400"/></a:lvl1pPr></a:lstStyle>')
         + footers(10)),
    ]


def build_base() -> Presentation:
    prs = Presentation()
    prs.slide_width, prs.slide_height = Emu(W), Emu(H)
    master = prs.slide_masters[0]
    mpart = master.part
    layout_rels = sorted(
        [r for r in mpart.rels.values() if r.reltype.endswith('/slideLayout')],
        key=lambda r: int(re.search(r'(\d+)\.xml$', str(r.target_part.partname)).group(1)))
    specs = layouts()
    keep, drop = layout_rels[:len(specs)], layout_rels[len(specs):]
    for rel, (name, typ, shapes) in zip(keep, specs):
        rel.target_part._element = parse_xml(layout_xml(name, typ, shapes).encode('utf-8'))
    for rel in drop:
        mpart.drop_rel(rel.rId)
    mpart._element = parse_xml(master_xml([r.rId for r in keep]).encode('utf-8'))
    theme = [r.target_part for r in mpart.rels.values() if r.reltype.endswith('/theme')][0]
    theme._blob = theme_xml(theme.blob)

    # Default text style for anything with no placeholder (24 pt, UK English).
    pres = prs.part._element
    dts = pres.find('{http://schemas.openxmlformats.org/presentationml/2006/main}defaultTextStyle')
    if dts is not None:
        for d in dts.iter('{http://schemas.openxmlformats.org/drawingml/2006/main}defRPr'):
            d.set('sz', '2400')
            d.set('lang', LANG)
    return prs


def notes_master_fonts(prs):
    """Speaker notes: Arial 18 pt, 1.5 spacing (notes are read on screen, often aloud)."""
    nm = prs.notes_master  # creates it if missing
    a = '{http://schemas.openxmlformats.org/drawingml/2006/main}'
    for el in nm.part._element.iter(a + 'defRPr'):
        el.set('sz', '1800')
    th = [r.target_part for r in nm.part.rels.values() if r.reltype.endswith('/theme')]
    for t in th:
        for which in ('majorFont', 'minorFont'):
            for el in t._element.iter(a + which):
                latin = el.find(a + 'latin')
                if latin is not None:
                    latin.set('typeface', FONT)
                    latin.attrib.pop('panose', None)
