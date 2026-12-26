// SPDX-License-Identifier: GPL-3.0-or-later
// Waits for a pause in a run of quick changes, then does the work once.

import Foundation

@MainActor
final class DelayedWork {
    private let delay: Duration
    private var waiting: Task<Void, Never>?

    init(after delay: Duration) { self.delay = delay }

    /// Does `work` after the delay, unless something newer is scheduled first.
    func schedule(_ work: @escaping @MainActor () async -> Void) {
        waiting?.cancel()
        waiting = Task { @MainActor in
            try? await Task.sleep(for: delay)
            guard !Task.isCancelled else { return }
            // Forgotten before it starts, so cancel() only ever stops work
            // that is still waiting.
            waiting = nil
            await work()
        }
    }

    /// Drops work that has not started.
    func cancel() {
        waiting?.cancel()
        waiting = nil
    }
}
