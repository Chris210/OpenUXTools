# SPDX-License-Identifier: GPL-3.0-or-later
# Part of EverySlide (Open UX Tools). Copyright (C) 2026 Christopher J. Parker.
# Writes every PowerPoint file into the folder given: python3 build.py <folder>
import pathlib
import sys

from decks import ALL
from kit import Deck
from specialised import SPECIALISED

out = pathlib.Path(sys.argv[1])
for make in ALL + SPECIALISED:
    spec = make()
    for dark in (False, True):
        folder = out / spec['name']
        folder.mkdir(parents=True, exist_ok=True)
        path = folder / f'{spec["name"]}{" dark" if dark else ""}.pptx'
        Deck(spec, dark).prs.save(path)
        print(path)
