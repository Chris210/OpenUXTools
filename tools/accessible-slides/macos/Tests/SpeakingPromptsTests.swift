// SPDX-License-Identifier: GPL-3.0-or-later
// Checks what a reworded speaking prompt may change.
// Run with macos/Tests/run.sh.

import Foundation

var failures = 0
func check(_ passed: Bool, _ what: String) {
    print(passed ? "ok: \(what)" : "FAILED: \(what)")
    if !passed { failures += 1 }
}

let prompts = "Describe the chart: Sales: up 12% in 2024\nSay what the table compares and its main point."
var asked: [String] = []
let easier = await SpeakingPrompts.reworded(prompts) { asked.append($0); return " In 2024, sales\nrose by 12%. " }
check(asked == ["Sales: up 12% in 2024"], "only the description is reworded, not a plain reminder")
check(easier == "Describe the chart: In 2024, sales rose by 12%.\nSay what the table compares and its main point.", "it takes the place of the description")
let wrong = await SpeakingPrompts.reworded(prompts) { _ in "Sales rose by 21% in 2024" }
check(wrong == nil, "a wording with another number is not used")
let none = await SpeakingPrompts.reworded(prompts) { _ in nil }
check(none == nil, "with no answer, nothing changes")

if failures > 0 { print("\(failures) failed"); exit(1) }
