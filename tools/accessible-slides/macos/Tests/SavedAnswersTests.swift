// SPDX-License-Identifier: GPL-3.0-or-later
// Checks that answers about a deck come back after the app quits.
// Run with macos/Tests/run.sh, which passes a folder to work in.

import Foundation

var failures = 0
func check(_ passed: Bool, _ what: String) {
    print(passed ? "ok: \(what)" : "FAILED: \(what)")
    if !passed { failures += 1 }
}

let store = SavedAnswers(folder: URL(fileURLWithPath: CommandLine.arguments[1]).appendingPathComponent("not/made/yet"))
var answers = DeckAnswers()
answers.undone = ["text-contrast:1"]
answers.kept = ["no-capitals:4", "busy-slides:2:flag"]
answers.altText["a"] = AltTextDecision(text: "A chart", decorative: false, reviewed: true)
answers.titles["2"] = TitleDecision(text: "Results", reviewed: true)
answers.captions["b"] = CaptionDecision(text: "00:01.000 --> 00:02.000\nHello", lang: "en-GB", reviewed: true)
answers.readingOrder["1"] = ["x", "y"]
answers.newWording["1"] = ["Long words": "Short words"]
answers.speakingPrompts["1"] = "Say what the chart shows and its main point."

check(store.load("deck") == nil, "a deck never opened before has no answers")
store.save(answers, for: "deck")
check(store.load("deck")?.isSame(as: answers) == true, "every answer comes back")
check(store.load("another") == nil, "another deck does not get them")

// As saved before captions could be added.
let old = Data(#"{"undone":[],"kept":["no-capitals:4"],"altText":{},"titles":{},"readingOrder":{},"newWording":{}}"#.utf8)
check((try? JSONDecoder().decode(DeckAnswers.self, from: old))?.kept == ["no-capitals:4"], "answers kept by an earlier version still come back")

// The switches and settings are remembered for every deck, not for this one.
answers.enabled = ["no-capitals": false]
answers.settings.minimumPointSize = 40
store.save(answers, for: "deck")
check(store.load("deck")?.enabled.isEmpty == true && store.load("deck")?.settings == .defaults, "switches and settings are not kept with a deck")

let day: TimeInterval = 24 * 60 * 60
store.removeOld(now: Date().addingTimeInterval(89 * day))
check(store.load("deck") != nil, "answers are kept for 90 days")
store.removeOld(now: Date().addingTimeInterval(91 * day))
check(store.load("deck") == nil, "and then deleted")

store.save(answers, for: "deck")
store.remove("deck")
check(store.load("deck") == nil, "starting again forgets them")

if failures > 0 { print("\(failures) failed"); exit(1) }
