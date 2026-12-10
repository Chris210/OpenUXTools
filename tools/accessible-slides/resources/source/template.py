# SPDX-License-Identifier: GPL-3.0-or-later
# Part of Accessible Slides (Open UX Tools). Copyright (C) 2026 Christopher J. Parker.
# Builds the accessible and inclusive slide template (.pptx master).
import sys
from pptx.util import Emu, Pt
from pptx.dml.color import RGBColor
from base import build_base, notes_master_fonts, IN, ACCENTS, TEXT, BG
from lib import layout, fill, by_idx, set_lang, notes, slide_number_placeholder, alt, renumber_ids
import refs
import os
CHART = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'contrast-chart.png')

out = sys.argv[1]
prs = build_base()
notes_master_fonts(prs)
cp = prs.core_properties
cp.title = 'Accessible and inclusive slide template'
cp.author = 'Christopher J. Parker'
cp.subject = 'A slide template that makes the accessible choice the easy one'
cp.keywords = 'accessibility; WCAG 2.2; dyslexia; inclusive design; template; Open UX Tools'
cp.comments = 'Creator: Dr Christopher J. Parker. Licence: CC BY 4.0. Cite as shown on the last slide.'
cp.language = 'en-GB'
cp.last_modified_by = 'Christopher J. Parker'
cp.revision = 1


def add(name, title=None, body=None, note='', extra=None):
    lay = layout(prs, name)
    s = prs.slides.add_slide(lay)
    if title is not None:
        s.shapes.title.text = title
    if body is not None:
        for idx, items in (body.items() if isinstance(body, dict) else [(1, body)]):
            fill(by_idx(s, idx).text_frame, items)
    if extra:
        extra(s)
    slide_number_placeholder(s, lay)
    renumber_ids(s)
    set_lang(s)
    if note:
        notes(s, note)
    return s


add('Title slide', 'Presentation title: short and specific', 'Your name, role and date',
    note='Replace the title and subtitle. Keep the title short; put detail in the first content slide.\n\n'
         'This template sets Arial, 24 pt minimum, 1.5 line spacing, left alignment, an off-white background, '
         'high-contrast colours and no motion, so you can concentrate on the content.')

add('Title and content', 'How to use this template', [
    'Add slides with New Slide; avoid drawing text boxes',
    'Give every slide a short, unique title',
    'Keep to one idea and about 40 words per slide',
    'Add alt text to every picture',
    'Run an accessibility check before you share',
], note='Delete these guidance slides when you no longer need them, but keep the citation slide at the end if you share the template itself.\n\n'
        'Layouts in this template: Title slide, Title and content, Section header, Two content, Comparison, Picture with caption, '
        'Title and table, Title only, and References. There is deliberately no Blank layout, because every slide needs a real title for screen reader users.\n\n'
        'Text does not shrink to fit. If text overflows, split the slide instead of making the text smaller.')

add('Section header', 'Section name', 'One line on what this section covers',
    note='Use section headers to show the structure of a longer talk. They help people who need to know what is coming next.')

add('Title and content', 'Already set for you', [
    'Arial, at 24 pt or larger, everywhere',
    'Line spacing of 1.5 and left-aligned text',
    'Dark text on an off-white background, about 15:1 contrast',
    'Real titles, lists and reading order in every layout',
    'Instant slide changes, with no animation or timing',
], note='Arial is installed on almost every computer, so the deck looks the same when someone else opens it. '
        'Text colour #1D1F23 on background #FAF8F3 has a contrast ratio of about 15.5:1. WCAG 2.2 level AA needs 4.5:1 for body text.\n\n'
        'Accent colours (blue, orange, purple, teal, brown, grey) all reach at least 4.5:1 against the background, so they are safe for text, lines and chart parts.')

add('Two content', 'Two columns: do and avoid', {
    1: ['# Do', 'Use bold for emphasis', 'Write in sentence case', 'Label charts directly'],
    2: ['# Avoid', 'Italics and underlining', 'Words in capitals', 'Colour as the only cue'],
}, note='Screen readers read the whole left column, then the right column. Put a heading as the first line of each column: '
        'type it, then press Decrease List Level or switch off the bullet, and make it bold.\n\n'
        'Underlining is reserved for links.')


def picture(s):
    ph = by_idx(s, 1)
    pic = ph.insert_picture(CHART)
    alt(pic, 'Bar chart of minimum contrast ratios in WCAG 2.2 level AA: body text 4.5 to 1; '
             'large text 3 to 1; graphics and interface parts 3 to 1.')
    pic.name = 'Chart: minimum contrast ratios'


add('Picture with caption', 'Picture with caption and alt text',
    {2: 'Every bar has its value and name, so nobody needs colour to read the chart.'},
    extra=picture,
    note='Replace the picture: select it, delete it, then use the icon in the placeholder. Then add alt text: '
         'in PowerPoint, right-click the picture and choose View Alt Text; in Keynote, use Format › Image › Description.\n\n'
         'Alt text says what the audience should learn from the picture, not what every pixel looks like. '
         'Mark purely decorative pictures as decorative.')


def table(s):
    ph = by_idx(s, 1)
    rows = [('Text', 'Minimum contrast', 'WCAG 2.2'),
            ('Body text', '4.5 : 1', '1.4.3'),
            ('Large text (18 pt, or 14 pt bold)', '3 : 1', '1.4.3'),
            ('Lines, icons and chart parts', '3 : 1', '1.4.11')]
    gf = ph.insert_table(len(rows), len(rows[0]))
    gf.name = 'Table: contrast requirements'
    tbl = gf.table
    tbl.first_row = True
    tbl.horz_banding = False
    # Plain table style; colours set explicitly so they can be checked.
    tblPr = tbl._tbl.tblPr
    sid = tblPr.find('{http://schemas.openxmlformats.org/drawingml/2006/main}tableStyleId')
    if sid is not None:
        sid.text = '{5940675A-B579-460E-94D1-54222C63F5DA}'
    widths = [int(5.8 * IN), int(3.2 * IN), int(2.833 * IN)]
    for i, w in enumerate(widths):
        tbl.columns[i].width = Emu(w)
    for r, row in enumerate(rows):
        for c, val in enumerate(row):
            cell = tbl.cell(r, c)
            cell.text = val
            cell.fill.solid()
            cell.fill.fore_color.rgb = RGBColor.from_string('E3E9F1' if r == 0 else ('EFECE4' if r % 2 == 0 else BG))
            for p in cell.text_frame.paragraphs:
                for run in p.runs:
                    run.font.size = Pt(24)
                    run.font.bold = r == 0
                    run.font.color.rgb = RGBColor.from_string(TEXT)
            cell.margin_left = cell.margin_right = Emu(int(0.12 * IN))


add('Title and table', 'Table with a header row', extra=table,
    note='Use tables for data, never to position text. Keep the header row switched on (Table Design › Header Row in PowerPoint), '
         'and avoid merged, split or empty cells: screen readers announce each cell with its column heading.\n\n'
         'Table text is 24 pt. If a table does not fit, split it across two slides and repeat the header row.')

add('Title and content', 'Questions and contact', ['Your name', 'Email or website'],
    note='End with a way to reach you, so people can ask questions privately or in writing, at their own pace.')

add('References', 'Cite this template', [refs.TEMPLATE, refs.LICENCE],
    note='Keep the two citation slides when you share the template. Creator: Dr Christopher J. Parker (ORCID 0000-0002-3435-1883). '
         'References follow Harvard (Cite Them Right) style, without italics, because the British Dyslexia Association advises against italics.')

add('References', 'Cite Accessible Slides', [refs.SOFTWARE, 'Accessible Slides checks and fixes slide decks against WCAG 2.2 AA and neurodivergent-friendly guidance. Free and open source.'],
    note='Accessible Slides is the free, open-source app this template was made with and checked by. Source code: github.com/Chris210/OpenUXTools.')

prs.save(out)
print('saved', out, len(prs.slides), 'slides')
