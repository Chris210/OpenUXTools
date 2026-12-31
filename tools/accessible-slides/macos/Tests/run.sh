#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-or-later
# Builds and runs the tests for the parts of the Mac app that use Foundation
# only. Needs a Swift compiler: Xcode's command line tools on a Mac, or the
# Swift toolchain on Linux. Run from tools/accessible-slides/macos.
set -e
here=$(cd "$(dirname "$0")" && pwd)
model="$here/../AccessibleSlides/Model"
sample="$here/../../engine/test/fixtures/problem-deck.pptx"
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT

# Each test file is a script, so it is compiled as main.swift in its own
# folder. Name first the file being tested, then any others it needs.
build() {
  name=$1
  mkdir "$out/$name"
  cp "$here/${name}Tests.swift" "$out/$name/main.swift"
  for file; do set -- "$@" "$model/$file.swift"; shift; done
  swiftc -o "$out/$name/tests" "$@" "$here/LinuxShims.swift" "$out/$name/main.swift"
}

build DocumentReading
"$out/DocumentReading/tests"

build DeckPackage
"$out/DeckPackage/tests" "$sample" "$out"
# unzip checks every part's checksum.
for file in made light whole; do unzip -tqq "$out/$file.zip"; done

build DeckFile
mkdir "$out/decks"
"$out/DeckFile/tests" "$out/decks"

build FontInstaller
mkdir "$out/fonts"
"$out/FontInstaller/tests" "$here/../AccessibleSlides/Resources/Fonts" "$out/fonts" "$here/../../engine/src/catalogue.ts"

build FileSaving
mkdir "$out/saving"
"$out/FileSaving/tests" "$out/saving"

build CommandRun
mkdir "$out/command"
"$out/CommandRun/tests" "$out/command"

build Setup
"$out/Setup/tests"

build ProfileFile
"$out/ProfileFile/tests"

build DelayedWork
"$out/DelayedWork/tests"

build FewAtATime
"$out/FewAtATime/tests"

# DeckOpening reads files through DeckFile on a Mac.
build DeckOpening DeckFile
"$out/DeckOpening/tests" "$sample"

build CopyNames
mkdir "$out/names"
"$out/CopyNames/tests" "$out/names"

build FolderScan DeckOpening DeckFile CopyNames
mkdir "$out/scan"
"$out/FolderScan/tests" "$out/scan"

build SpeakingPrompts DocumentReading
"$out/SpeakingPrompts/tests"

build CaptionText
"$out/CaptionText/tests"

build SlideCopies
"$out/SlideCopies/tests" "$out"

# What the engine really sends, made by the engine.js inside the app. Without
# Node.js, ENGINE_SAMPLES can name a folder of samples made earlier.
samples=${ENGINE_SAMPLES:-$out/samples}
[ -n "$ENGINE_SAMPLES" ] || node "$here/engine-samples.mjs" "$samples"

build FixProfiles EngineTypes
"$out/FixProfiles/tests" "$samples"

build AutomaticProgress
"$out/AutomaticProgress/tests"

build Batch AutomaticProgress FolderScan DeckOpening DeckFile CopyNames DeckAnswers FixProfiles EngineTypes
mkdir "$out/batch-work"
"$out/Batch/tests" "$out/batch-work" "$samples"

build EngineTypes
"$out/EngineTypes/tests" "$samples"

build ReviewList EngineTypes
"$out/ReviewList/tests" "$samples"

build ReviewRow ReviewList EngineTypes
"$out/ReviewRow/tests" "$samples"

build MarkLayout EngineTypes
"$out/MarkLayout/tests"

build DeckAnswers FixProfiles EngineTypes
"$out/DeckAnswers/tests"

build SavedAnswers DeckAnswers FixProfiles EngineTypes
mkdir "$out/answers"
"$out/SavedAnswers/tests" "$out/answers"

build SlideGrowth EngineTypes
"$out/SlideGrowth/tests" "$samples"
