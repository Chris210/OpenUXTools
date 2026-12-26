// SPDX-License-Identifier: GPL-3.0-or-later
// Tests for DeckOpening.swift. Run with macos/Tests/run.sh.

import Foundation

func check(_ passed: Bool, _ what: String) {
    print(passed ? "ok: \(what)" : "FAILED: \(what)")
    if !passed { exit(1) }
}

let expected: [(DeckOpening.Route, [String])] = [
    (.read, ["pptx", "PPTX", "ppsx", "potx"]),
    (.convertWithKeynote, ["key"]),
    (.convertWithLibreOffice, ["ppt", "odp", "dps", "dpt"]),
    (.pdf, ["pdf", "PDF"]),
    (.macros, ["pptm", "ppsm", "potm"]),
    (.notAPresentation, ["docx", "txt", ""]),
]
for (route, endings) in expected {
    for ending in endings {
        check(DeckOpening.route(for: URL(fileURLWithPath: "/tmp/Talk.\(ending)")) == route, "a .\(ending) file takes the \(route) route")
    }
}

let deck = try Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1]))
check(DeckOpening.problem(with: deck) == nil, "a real deck can be opened")
check(DeckOpening.problem(with: nil) == .unreadable, "a file that cannot be read is unreadable")
check(DeckOpening.problem(with: Data([0xD0, 0xCF, 0x11, 0xE0, 0xA1])) == .protectedOrOld, "a password-protected or old file is recognised")
check(DeckOpening.problem(with: Data("Hello".utf8)) == .damaged, "other contents are not a deck")
check(DeckOpening.problem(with: Data()) == .damaged, "an empty file is not a deck")

for problem in [DeckOpening.Problem.pdf, .macros, .notAPresentation, .unreadable, .protectedOrOld, .damaged] {
    check(problem.message(for: "Talk.pptx").contains("Talk.pptx"), "the \(problem) message names the file")
}
