// SPDX-License-Identifier: GPL-3.0-or-later
// Runs another program and waits for it without blocking a thread. The
// program is stopped when it takes too long or when its result is no longer
// wanted (the task is cancelled, because the person opened another file).
//
// Foundation only, so it can be tested without a Mac (macos/Tests).

import Foundation

enum CommandRun {
    struct TimedOut: Error {}

    /// Returns the program's exit status. What it says goes to `messages`.
    static func run(_ program: URL, _ arguments: [String], timeout: TimeInterval, messages: URL) async throws -> Int32 {
        try Task.checkCancellation()
        let process = Process()
        process.executableURL = program
        process.arguments = arguments
        process.standardOutput = FileHandle.nullDevice
        let log = try? FileHandle(forWritingTo: messages)
        process.standardError = log ?? FileHandle.nullDevice
        defer { try? log?.close() }
        try process.run()
        let deadline = Date().addingTimeInterval(timeout)
        do {
            while process.isRunning {
                guard Date() < deadline else { throw TimedOut() }
                try await Task.sleep(nanoseconds: 200_000_000)
            }
        } catch {
            await stop(process)
            throw error
        }
        return process.terminationStatus
    }

    /// Asks the program to quit and waits for it to go. One that has not gone
    /// after five seconds is ended.
    private static func stop(_ process: Process) async {
        process.terminate()
        for _ in 0..<25 where process.isRunning { await pause() }
        guard process.isRunning else { return }
        kill(process.processIdentifier, SIGKILL)
        for _ in 0..<25 where process.isRunning { await pause() }
    }

    /// Waits 0.2 seconds, even in a cancelled task, where Task.sleep returns at once.
    private static func pause() async {
        await Task.detached { try? await Task.sleep(nanoseconds: 200_000_000) }.value
    }
}

/// Lets one piece of work through at a time, in the order it arrived.
actor Turnstile {
    private var isTaken = false
    private var waiting: [CheckedContinuation<Void, Never>] = []

    func enter() async {
        guard isTaken else { isTaken = true; return }
        await withCheckedContinuation { waiting.append($0) }
    }

    func leave() {
        if waiting.isEmpty { isTaken = false } else { waiting.removeFirst().resume() }
    }
}
