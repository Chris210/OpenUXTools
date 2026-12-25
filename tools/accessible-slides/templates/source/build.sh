#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-or-later
# Builds every template, checks it, and writes one zip: build.sh <zip file>
set -e
zip=$(realpath "$1")
cd "$(dirname "$0")"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
set_name="EverySlide templates"
python3 build.py "$work/$set_name"
find "$work" -name '*.pptx' -exec python3 odp.py {} +
cp ../README.txt ../LICENSE.txt "$work/$set_name/"
(cd ../.. && npm run build:engine >/dev/null)
find "$work" -name '*.pptx' -exec node check.mjs {} +
rm -f "$zip"
(cd "$work" && zip -qrX "$zip" "$set_name")
echo "Wrote $zip"
