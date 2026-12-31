// SPDX-License-Identifier: GPL-3.0-or-later
// Does slow work on many things, a few at once. Reading a picture and writing
// a title or alt text use different parts of the Mac, so one can go on while
// another waits. Four is enough: on an M5 Pro, eight was no faster.
//
// Foundation only, so it can be tested without a Mac (macos/Tests).

import Foundation

/// Does `work` on every item, four at a time, and hands over each result as it
/// comes, in any order. Stops when the task is cancelled or `done` returns false.
@MainActor
func fewAtATime<Item: Sendable, Result: Sendable>(_ items: [Item], work: @escaping @Sendable (Item) async -> Result,
                                                  done: (Item, Result) -> Bool) async {
    await withTaskGroup(of: (Item, Result).self) { group in
        var waiting = items.makeIterator()
        func addNext() {
            guard let item = waiting.next() else { return }
            group.addTask(priority: .userInitiated) { (item, await work(item)) }
        }
        for _ in 0..<4 { addNext() }
        for await (item, result) in group {
            guard !Task.isCancelled, done(item, result) else { return group.cancelAll() }
            addNext()
        }
    }
}
