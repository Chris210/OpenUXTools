// SPDX-License-Identifier: GPL-3.0-or-later
// Checks that undoing one decision puts back that decision and nothing else.
// Run with macos/Tests/run.sh.

import Foundation

var failures = 0
func check(_ passed: Bool, _ what: String) {
    print(passed ? "ok: \(what)" : "FAILED: \(what)")
    if !passed { failures += 1 }
}

/// Makes a change, lets something else happen, undoes the change, and then
/// redoes it.
func steps(_ start: DeckAnswers, change: (inout DeckAnswers) -> Void, meanwhile: (inout DeckAnswers) -> Void = { _ in }) -> (undone: DeckAnswers, redone: DeckAnswers) {
    var after = start
    change(&after)
    var now = after
    meanwhile(&now)
    now.putBack(start, from: after)
    let undone = now
    now.putBack(after, from: start)
    return (undone, now)
}

var start = DeckAnswers()
start.undone = ["text-contrast:1"]
start.altText["a"] = AltTextDecision(text: "A chart", decorative: false, reviewed: false)
start.titles["2"] = TitleDecision(text: "Results", reviewed: false)
start.enabled = ["larger-text": true, "no-capitals": true]

var result = steps(start, change: { $0.undone.insert("line-spacing:3") })
check(result.undone.undone == ["text-contrast:1"], "undoing one change leaves the others undone")
check(result.redone.undone == ["text-contrast:1", "line-spacing:3"], "redo brings it back")
result = steps(start, change: { $0.undone.remove("text-contrast:1") })
check(result.undone.undone == ["text-contrast:1"], "a change put back can be undone again")

result = steps(start, change: { $0.kept.insert("no-capitals:4") })
check(result.undone.kept.isEmpty && result.redone.kept == ["no-capitals:4"], "Keep can be undone and redone")

result = steps(start, change: { $0.altText["a"]?.reviewed = true }, meanwhile: {
    $0.altText["b"] = AltTextDecision(text: "Written later", decorative: false, reviewed: false)
    $0.titles["5"] = TitleDecision(text: "Written later", reviewed: false)
})
check(result.undone.altText["a"]?.reviewed == false, "a tick can be undone")
check(result.undone.altText["b"]?.text == "Written later" && result.undone.titles["5"] != nil, "suggestions that arrived since are kept")
check(result.redone.altText["a"]?.reviewed == true, "and the tick redone")

result = steps(start, change: { $0.altText["a"] = nil })
check(result.undone.altText["a"]?.text == "A chart" && result.redone.altText["a"] == nil, "alt text taken away comes back")

result = steps(start, change: { $0.readingOrder["1"] = ["x", "y"] })
check(result.undone.readingOrder.isEmpty && result.redone.readingOrder["1"] == ["x", "y"], "a first reading order goes back to the automatic one")

result = steps(start, change: { $0.newWording["1", default: [:]]["Long words"] = "Short words" })
check(result.undone.newWording.isEmpty && result.redone.newWording["1"] == ["Long words": "Short words"], "Replace Text can be undone and redone")

result = steps(start, change: { $0.profiles = [.builtIn(.both), .preset("autism")] })
check(result.undone.profiles.isEmpty && result.redone.profiles.count == 2, "the profiles chosen can be undone and redone")

result = steps(start, change: { $0.speakingPrompts["1"] = "Describe the chart: Sales rose" })
check(result.undone.speakingPrompts.isEmpty && result.redone.speakingPrompts["1"] != nil, "speaking prompts can be undone and redone")

result = steps(start, change: { $0.enabled["no-capitals"] = false; $0.settings.minimumPointSize = 30 }, meanwhile: {
    $0.settings.font = "Verdana"
    $0.settings.wcagLevel = .aaa
})
check(result.undone.enabled == start.enabled && result.undone.settings.minimumPointSize == start.settings.minimumPointSize, "switches and numbers go back together")
check(result.undone.settings.font == "Verdana" && result.undone.settings.wcagLevel == .aaa, "settings changed elsewhere are left alone")

result = steps(start, change: { $0.offers.insert("text-contrast:2"); $0.headings["s4:0:0"] = "Skill" })
check(result.undone.offers.isEmpty && result.undone.headings.isEmpty && result.redone.offers == ["text-contrast:2"] && result.redone.headings == ["s4:0:0": "Skill"], "a panel and a heading can be undone and redone")

check(start.isSame(as: start) && !result.redone.isSame(as: start), "a step that changed nothing is not one to undo")

if failures > 0 { print("\(failures) failed"); exit(1) }
