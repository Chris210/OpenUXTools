#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-or-later
# Rebuilds the template and teaching deck (.pptx), converts them to .odp with
# LibreOffice, and runs the Accessible Slides engine over the results.
# Needs: python3 with python-pptx and matplotlib, LibreOffice (soffice), Node.js 22.
# .key files are made on a Mac by Keynote; .ppt files by PowerPoint (see ../README.md).
set -e
cd "$(dirname "$0")"
python3 chart.py
python3 template.py ../template/accessible-slides-template.pptx
python3 deck.py ../teaching-deck/making-accessible-slide-decks.pptx
for f in ../template/accessible-slides-template.pptx ../teaching-deck/making-accessible-slide-decks.pptx; do
  soffice --headless --convert-to odp --outdir "$(dirname "$f")" "$f" >/dev/null
done
(cd ../../ && npm run build:engine >/dev/null)
node check.mjs ../template/accessible-slides-template.pptx
node check.mjs ../teaching-deck/making-accessible-slide-decks.pptx
