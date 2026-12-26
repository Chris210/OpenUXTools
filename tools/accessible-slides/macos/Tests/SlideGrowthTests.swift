// SPDX-License-Identifier: GPL-3.0-or-later
// Checks how many slides the app says were added, against the engine.
// Run with macos/Tests/run.sh.

import Foundation

var failures = 0
func check(_ passed: Bool, _ what: String) {
    print(passed ? "ok: \(what)" : "FAILED: \(what)")
    if !passed { failures += 1 }
}
func result(parts: [Int], atStart: Int) throws -> ApplyResult {
    try JSONDecoder().decode(ApplyResult.self, from: Data("""
    {"fileBase64":"","items":[],"reportHtml":"","reportCsv":"","slidesAddedAtStart":\(atStart),"slideParts":\(parts),
     "counts":{"changesApplied":0,"altTextConfirmed":0,"titlesConfirmed":0,"needsReview":0,"turnedOff":0,"slidesChanged":0}}
    """.utf8))
}

check(SlideGrowth(try result(parts: [1, 1, 1], atStart: 0)) == nil, "nothing is said when no slide was added")
let growth = SlideGrowth(try result(parts: [1, 3, 1, 2], atStart: 1))!
check(growth.before == 4 && growth.after == 8, "4 slides became 8")
check(growth.continued == 3 && growth.atStart == 1, "3 continue text and 1 is at the start")
check(growth.splitSlides == [2, 4], "slides 2 and 4 were split")

// The report says how many slides the copy has, worked out by the engine.
let samples = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
let real = try JSONDecoder().decode(ApplyResult.self, from: Data(contentsOf: samples.appendingPathComponent("longer-result.json")))
if let growth = SlideGrowth(real) {
    check(real.reportHtml.contains("\(growth.after) slides. Made with"), "the report gives the same total, \(growth.after)")
} else {
    check(false, "the sample deck with an overview slide has a slide added")
}

let totals = Dictionary(grouping: real.items.filter { $0.slide > 0 }, by: \.slide).mapValues { $0.reduce(0) { $0 + $1.changed } }
check(totals[real.mostChangedSlide] == totals.values.max() && totals.values.max()! > 0, "the slide with the most changes is found")
check(try result(parts: [1], atStart: 0).mostChangedSlide == 1, "and is slide 1 when nothing was changed")

if failures > 0 { exit(1) }
