#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-or-later
# Builds and runs the tests for the parts of the Mac app that use Foundation
# only. Needs a Swift compiler: Xcode's command line tools on a Mac, or the
# Swift toolchain on Linux. Run from tools/accessible-slides/macos.
set -e
here=$(cd "$(dirname "$0")" && pwd)
out=$(mktemp -d)
cp "$here/DocumentReadingTests.swift" "$out/main.swift"
swiftc -o "$out/tests" "$here/../AccessibleSlides/Model/DocumentReading.swift" "$out/main.swift"
"$out/tests"
