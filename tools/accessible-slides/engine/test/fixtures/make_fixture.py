# SPDX-License-Identifier: GPL-3.0-or-later
# Builds test/fixtures/problem-deck.pptx: a small deck with known
# accessibility problems. Needs python-pptx and Pillow:
#   pip install python-pptx pillow
#   python3 make_fixture.py
import copy
import io
from pathlib import Path

from lxml import etree
from PIL import Image, ImageDraw
from pptx import Presentation
from pptx.chart.data import CategoryChartData
from pptx.dml.color import RGBColor
from pptx.enum.chart import XL_CHART_TYPE
from pptx.enum.text import PP_ALIGN
from pptx.util import Inches, Pt

HERE = Path(__file__).parent
NS_P = "http://schemas.openxmlformats.org/presentationml/2006/main"

prs = Presentation()
prs.slide_width = Inches(13.333)
prs.slide_height = Inches(7.5)
title_and_content = prs.slide_layouts[1]
blank = prs.slide_layouts[6]
title_only = prs.slide_layouts[5]

# Slide 1: capitals, low contrast, small justified italic text, typed bullets,
# automatic advance, more than 40 words.
s1 = prs.slides.add_slide(title_and_content)
s1.shapes.title.text = "RESEARCH METHODS: INTERVIEWS"
body = s1.placeholders[1].text_frame
body.text = ""
lines = [
    "Semi-structured interviews allow researchers to explore participants' experiences in depth while keeping a consistent set of core questions.",
    "Interviews should be recorded with consent, transcribed, and analysed thematically.",
    "Consider power dynamics, location and the use of probes, and remember that leading questions can bias responses significantly.",
]
for i, line in enumerate(lines):
    p = body.paragraphs[0] if i == 0 else body.add_paragraph()
    run = p.add_run()
    run.text = line
    run.font.size = Pt(14)
    run.font.italic = True
    run.font.color.rgb = RGBColor(0xAA, 0xAA, 0xAA)
    p.alignment = PP_ALIGN.JUSTIFY
transition = etree.SubElement(s1._element, f"{{{NS_P}}}transition", advTm="5000")
etree.SubElement(transition, f"{{{NS_P}}}fade")
# p:transition must come after p:clrMapOvr
s1._element.remove(transition)
s1._element.insert(2, transition)

# Slide 2: no title, image without alt text, vague link, typed bullets in a text box.
s2 = prs.slides.add_slide(blank)
img = Image.new("RGB", (320, 200), (40, 90, 160))
ImageDraw.Draw(img).ellipse((100, 40, 220, 160), fill=(240, 200, 60))
buf = io.BytesIO()
img.save(buf, "PNG")
buf.seek(0)
pic = s2.shapes.add_picture(buf, Inches(1), Inches(1), Inches(4), Inches(2.5))
pic._element.nvPicPr.cNvPr.set("descr", "")
box = s2.shapes.add_textbox(Inches(6), Inches(1), Inches(6), Inches(3)).text_frame
box.text = "• First point typed with a bullet"
box.add_paragraph().text = "- Second point typed with a dash"
link_p = box.add_paragraph()
r = link_p.add_run()
r.text = "click here"
r.hyperlink.address = "https://example.org/reading-list"

# Slide 3: same title as slide 1 (after case is ignored) and an unlabelled chart.
s3 = prs.slides.add_slide(title_only)
s3.shapes.title.text = "Research methods: interviews"
data = CategoryChartData()
data.categories = ["Agree", "Neutral", "Disagree"]
data.add_series("Week 1", (12, 5, 3))
data.add_series("Week 2", (9, 7, 4))
s3.shapes.add_chart(XL_CHART_TYPE.COLUMN_CLUSTERED, Inches(1), Inches(1.6), Inches(8), Inches(5), data)

# Slide 4: title after the body in reading order, faint outline, animated GIF.
s4 = prs.slides.add_slide(title_and_content)
s4.shapes.title.text = "Analysis"
s4.placeholders[1].text = "Code the transcripts, then group codes into themes."
tree = s4.shapes._spTree
title_el = s4.shapes.title._element
tree.remove(title_el)
tree.append(title_el)
outline = s4.shapes.add_shape(1, Inches(9), Inches(2), Inches(3), Inches(2))
outline.fill.background()
outline.line.color.rgb = RGBColor(0xE0, 0xE0, 0xE0)
frames = [Image.new("RGB", (60, 60), c) for c in [(255, 0, 0), (0, 0, 255)]]
gif = io.BytesIO()
frames[0].save(gif, "GIF", save_all=True, append_images=frames[1:], duration=200, loop=0)
gif.seek(0)
s4.shapes.add_picture(gif, Inches(9), Inches(5), Inches(1), Inches(1))

# Slide 5: gradient background behind text.
s5 = prs.slides.add_slide(title_and_content)
s5.shapes.title.text = "Ethics"
s5.placeholders[1].text = "Store recordings securely and delete them when the project ends."
s5.background.fill.gradient()

prs.save(HERE / "problem-deck.pptx")

# Make the show loop (presProps.xml) by editing the saved package.
import zipfile
src = HERE / "problem-deck.pptx"
tmp = HERE / "problem-deck.tmp"
with zipfile.ZipFile(src) as zin, zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zout:
    for item in zin.infolist():
        data = zin.read(item.filename)
        if item.filename == "ppt/presProps.xml":
            text = data.decode("utf-8")
            if "<p:showPr" not in text:
                text = text.replace("<p:extLst>", '<p:showPr loop="1" showNarration="1"/><p:extLst>', 1)
                if "<p:showPr" not in text:
                    text = text.replace("</p:presentationPr>", '<p:showPr loop="1"/></p:presentationPr>')
            data = text.encode("utf-8")
        zout.writestr(item, data)
tmp.replace(src)
print("Wrote", src)
