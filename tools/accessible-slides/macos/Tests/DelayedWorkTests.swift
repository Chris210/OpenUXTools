// SPDX-License-Identifier: GPL-3.0-or-later
// Tests for DelayedWork: a burst of changes does the work once.
// Run with macos/Tests/run.sh.

import Foundation

var failures = 0
@MainActor func check(_ condition: Bool, _ what: String) {
    if !condition { failures += 1; print("FAILED: \(what)") }
}

let delayed = DelayedWork(after: .milliseconds(100))
var done: [Int] = []

for number in 1...5 { delayed.schedule { done.append(number) } }
check(done.isEmpty, "nothing happens before the pause")
try await Task.sleep(for: .milliseconds(600))
check(done == [5], "five quick changes do the work once, with the last one")

delayed.schedule { done.append(6) }
delayed.cancel()
try await Task.sleep(for: .milliseconds(600))
check(done == [5], "cancelled work is not done")

// Work that has started is not stopped by cancel(), or by itself.
delayed.schedule {
    delayed.cancel()
    check(!Task.isCancelled, "work that has started is not cancelled")
    done.append(7)
}
try await Task.sleep(for: .milliseconds(600))
check(done == [5, 7], "work can be scheduled again")

if failures > 0 { exit(1) }
print("DelayedWork: all tests passed")
