// SPDX-License-Identifier: GPL-3.0-or-later
// Tests for AutomaticProgress. Run with macos/Tests/run.sh.

import Foundation

func check(_ passed: Bool, _ what: String) {
    print(passed ? "ok: \(what)" : "FAILED: \(what)")
    if !passed { exit(1) }
}
let start = Date(timeIntervalSinceReferenceDate: 0)
func at(_ seconds: Double) -> Date { start + seconds }
func near(_ a: Date?, _ b: Double, _ margin: Double) -> Bool { a.map { abs($0.timeIntervalSince(at(b))) <= margin } ?? false }

@MainActor func tests() {
    // 100 pictures of 1 second each, on a Mac at the expected pace.
    var one = AutomaticProgress(now: start)
    check(one.fraction == 0 && one.endsAt == nil, "nothing is claimed before the slides are checked")
    one.plan(writing: 100, slides: 50, now: at(2))
    check(one.fraction == 0 && near(one.endsAt, 103, 0.01), "the first estimate comes from the plan")
    var last = 0.0
    for n in 1...100 {
        one.add(1, now: at(2 + Double(n)))
        check(one.fraction > last && near(one.endsAt, 103, 5), "picture \(n) moves the bar on and leaves the end alone")
        last = one.fraction
    }
    one.finishCopy(now: at(103))
    check(one.fraction == 1, "a finished copy is 100%")
    one.finishFile(now: at(103))
    check(one.fraction == 1, "and stays there")

    // The same on a Mac three times slower: 303 seconds from the plan.
    one = AutomaticProgress(now: start)
    one.plan(writing: 100, slides: 50, now: start)
    for n in 1...50 { one.add(1, now: at(Double(n) * 3)) }
    check(near(one.endsAt, 303, 40), "half way, a slow Mac is mostly allowed for")
    for n in 51...95 { one.add(1, now: at(Double(n) * 3)) }
    check(near(one.endsAt, 303, 8), "near the end it is right")

    // Four presentations of 10 seconds; the second one fails before it is planned.
    let four = AutomaticProgress(files: 4, now: start)
    four.plan(writing: 8.5, slides: 50, copies: 1, now: at(0.5))
    check(near(four.endsAt, 40, 1), "the others are expected to take as long as the first: \(String(describing: four.endsAt))")
    four.add(8.5, now: at(9))
    four.finishCopy(now: at(10))
    four.finishFile(now: at(10))
    check(four.fraction == 0.25 && near(four.endsAt, 40, 5), "a quarter done")
    four.finishFile(now: at(10))
    check(four.fraction == 0.5 && near(four.endsAt, 20, 5), "one that fails counts as done")
    four.plan(writing: 0, slides: 50, copies: 2, now: at(11))
    four.finishCopy(now: at(12))
    check(four.fraction == 0.625, "each copy is part of its presentation")

    check(AutomaticProgress.secondsLeft(until: at(71), now: start) == 75, "rounded up to five seconds")
    check(AutomaticProgress.secondsLeft(until: at(9.9), now: start) == nil, "no number for the last seconds")
    check(AutomaticProgress.secondsLeft(until: at(-5), now: start) == nil, "nor when it takes longer than expected")
}
MainActor.assumeIsolated { tests() }
