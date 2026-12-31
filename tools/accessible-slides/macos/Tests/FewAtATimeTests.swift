// SPDX-License-Identifier: GPL-3.0-or-later
// Tests for fewAtATime: everything is done once, four at a time, and it stops when told.
// Run with macos/Tests/run.sh.

import Foundation

var failures = 0
@MainActor func check(_ condition: Bool, _ what: String) {
    if !condition { failures += 1; print("FAILED: \(what)") }
}

actor Counter {
    var running = 0, most = 0, started = 0
    func start() { running += 1; started += 1; most = max(most, running) }
    func stop() { running -= 1 }
}

let counter = Counter()
let work: @Sendable (Int) async -> Int = { number in
    await counter.start()
    try? await Task.sleep(for: .milliseconds(20))
    await counter.stop()
    return number * 2
}

var results: [Int: Int] = [:]
await fewAtATime(Array(1...20), work: work) { results[$0] = $1; return true }
check(results == Dictionary(uniqueKeysWithValues: (1...20).map { ($0, $0 * 2) }), "every item gets its own result")
let most = await counter.most
check(most == 4, "four run at once, not \(most)")

await fewAtATime([Int](), work: work) { _, _ in check(false, "no items, no results"); return true }

var before = await counter.started
var handed = 0
await fewAtATime(Array(1...20), work: work) { _, _ in handed += 1; return false }
var started = await counter.started - before
check(handed == 1 && started == 4, "stops when told: \(handed) handed over, \(started) started")

before = await counter.started
handed = 0
let task = Task { await fewAtATime(Array(1...20), work: work) { _, _ in handed += 1; return true } }
try await Task.sleep(for: .milliseconds(5))
task.cancel()
await task.value
started = await counter.started - before
check(handed == 0 && started <= 4, "stops when cancelled: \(handed) handed over, \(started) started")

if failures > 0 { exit(1) }
print("FewAtATime: all tests passed")
