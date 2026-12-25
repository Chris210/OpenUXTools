# SPDX-License-Identifier: GPL-3.0-or-later
# Part of EverySlide (Open UX Tools). Copyright (C) 2026 Christopher J. Parker.
# Makes an .odp beside each .pptx with LibreOffice, then puts back two things
# LibreOffice 24.2 loses: descriptions of grouped shapes, and links to a slide
# whose title has a line break. Usage: python3 odp.py <file.pptx>...
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path
from xml.sax.saxutils import escape

from pptx import Presentation


def repair(xml, prs):
    head, *pages = re.split(r'(?=<draw:page )', xml)
    assert len(pages) == len(prs.slides)
    for n, slide in enumerate(prs.slides):
        alts = [s._element.xpath('./p:nvGrpSpPr/p:cNvPr')[0].get('descr') for s in slide.shapes if s.shape_type == 6]
        # Speaker notes hold no groups, and the templates have no groups inside groups.
        assert pages[n].count('<draw:g ') + pages[n].count('<draw:g>') == len(alts), (n + 1, alts)
        todo = iter(alts)

        def describe(m):
            alt = next(todo)
            return m[0] + (f'<svg:desc>{escape(alt)}</svg:desc>' if alt else '')
        pages[n] = re.sub(r'<draw:g(?: [^>]*)?>', describe, pages[n])
    xml = head + ''.join(pages)
    return re.sub(r'(?:draw:page draw:name|xlink:href)="[^"]*"', lambda m: m[0].replace('&#x0a;', ' '), xml)


for path in map(Path, sys.argv[1:]):
    with tempfile.TemporaryDirectory() as profile:
        subprocess.run(['soffice', f'-env:UserInstallation=file://{profile}', '--headless', '--convert-to', 'odp', '--outdir', path.parent, path],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    odp = path.with_suffix('.odp')
    new = odp.with_suffix('.new')
    with zipfile.ZipFile(odp) as old, zipfile.ZipFile(new, 'w', zipfile.ZIP_DEFLATED) as out:
        for item in old.infolist():
            data = old.read(item)
            if item.filename == 'content.xml':
                data = repair(data.decode(), Presentation(path)).encode()
            out.writestr(item, data, compress_type=item.compress_type)
    shutil.move(new, odp)
    print(odp)
