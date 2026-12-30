// SPDX-License-Identifier: GPL-3.0-or-later
// Checks that spoken words become captions people can read.
// Run with macos/Tests/run.sh.

import Foundation

var failures = 0
func check(_ passed: Bool, _ what: String) {
    print(passed ? "ok: \(what)" : "FAILED: \(what)")
    if !passed { failures += 1 }
}

func words(_ text: String, every seconds: Double = 0.3, from start: Double = 0) -> [SpokenWord] {
    text.split(separator: " ").enumerated().map { SpokenWord(text: ($0 == 0 ? "" : " ") + $1, start: start + Double($0) * seconds, end: start + Double($0 + 1) * seconds) }
}
func captions(_ words: [SpokenWord]) -> [[String]] {
    CaptionText.webVTT(words).components(separatedBy: "\n\n").dropFirst().map { $0.split(separator: "\n").map(String.init) }
}

check(CaptionText.webVTT(words("Hello there.")) == "WEBVTT\n\n00:00:00.000 --> 00:00:00.600\nHello there.\n", "words become one caption with its times")
check(captions(words("One. Two.")).map(\.last) == ["One.", "Two."], "each sentence is a caption")
let after = "Hello. Today we look.".split(separator: " ").enumerated().map { SpokenWord(text: $1 + " ", start: Double($0), end: Double($0) + 0.9) }
check(captions(after).map(\.last) == ["Hello.", "Today we look."], "a space after each word keeps words apart and sentences separate")
check(captions(words("Before") + words(" after", from: 3)).count == 2, "a pause starts a new caption")
let long = captions(words(String(repeating: "syllable ", count: 40)))
check(long.count > 1 && long.allSatisfy { $0.count <= 3 && $0.dropFirst().allSatisfy { $0.count <= CaptionText.longestLine } }, "a long sentence is split into two short lines at a time")
check(long.flatMap { $0.dropFirst() }.joined(separator: " ").split(separator: " ").count == 40, "and no word is lost")
check(CaptionText.time(3_661.0405) == "01:01:01.041" || CaptionText.time(3_661.0405) == "01:01:01.040", "times have hours, minutes and seconds")

if failures > 0 { exit(1) }
