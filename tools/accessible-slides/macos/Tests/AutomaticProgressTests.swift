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
    var one = AutomaticProgress(now: start, store: nil)
    check(one.fraction == 0 && one.endsAt == nil, "nothing is claimed before the slides are checked")
    one.plan(writing: 100, slides: 50, now: at(2))
    check(one.fraction == 0 && near(one.endsAt, 113.1, 0.01), "the first estimate comes from the plan")
    var last = 0.0
    for n in 1...100 {
        one.add(1, now: at(2 + Double(n)))
        check(one.fraction > last && one.endsAt! <= at(113.2) && one.endsAt! >= at(100), "picture \(n) moves the bar on and never puts the end back")
        last = one.fraction
    }
    one.finishCopy(now: at(103))
    check(one.fraction == 1, "a finished copy is 100%")
    one.finishFile(now: at(103))
    check(one.fraction == 1, "and stays there")

    // The same on a Mac three times slower: 303 seconds from the plan.
    one = AutomaticProgress(now: start, store: nil)
    one.plan(writing: 100, slides: 50, now: start)
    var raises = 0
    var end = one.endsAt!
    for n in 1...95 {
        one.add(1, now: at(Double(n) * 3))
        if one.endsAt! > end { raises += 1 }
        end = one.endsAt!
    }
    check(raises <= 3, "a slow Mac puts the end back only a few times: \(raises)")
    check(near(one.endsAt, 310, 50), "near the end it is about right: \(String(describing: one.endsAt))")

    // The pace is kept, so the next run on that Mac starts from the right time.
    let store = UserDefaults(suiteName: "AutomaticProgressTests")!
    store.removePersistentDomain(forName: "AutomaticProgressTests")
    one = AutomaticProgress(now: start, store: store)
    one.plan(writing: 100, slides: 50, now: start)
    for n in 1...100 { one.add(1, now: at(Double(n) * 3)) }
    one = AutomaticProgress(now: start, store: store)
    one.plan(writing: 100, slides: 50, now: start)
    check(near(one.endsAt, 333, 10), "the second run expects this Mac's pace: \(String(describing: one.endsAt))")
    end = one.endsAt!
    var later = false
    for n in 1...100 {
        one.add(1, now: at(Double(n) * 3))
        if one.endsAt! > end { later = true }
        end = one.endsAt!
    }
    check(!later, "and its countdown never goes up")
    store.removePersistentDomain(forName: "AutomaticProgressTests")

    // Four presentations of 10 seconds; the second one fails before it is planned.
    let four = AutomaticProgress(files: 4, now: start, store: nil)
    four.plan(writing: 8.5, slides: 50, copies: 1, now: at(0.5))
    check(near(four.endsAt, 44, 1.5), "the others are expected to take as long as the first: \(String(describing: four.endsAt))")
    four.add(8.5, now: at(9))
    four.finishCopy(now: at(10))
    four.finishFile(now: at(10))
    check(four.fraction == 0.25 && near(four.endsAt, 42, 5), "a quarter done")
    four.finishFile(now: at(10))
    check(four.fraction == 0.5 && near(four.endsAt, 21, 5), "one that fails counts as done")
    four.plan(writing: 0, slides: 50, copies: 2, now: at(11))
    four.finishCopy(now: at(12))
    check(four.fraction == 0.625, "each copy is part of its presentation")

    check(AutomaticProgress.secondsLeft(until: at(71), now: start) == 75, "rounded up to five seconds")
    check(AutomaticProgress.secondsLeft(until: at(9.9), now: start) == nil, "no number for the last seconds")
    check(AutomaticProgress.secondsLeft(until: at(-5), now: start) == nil, "nor when it takes longer than expected")
}
MainActor.assumeIsolated { tests() }
