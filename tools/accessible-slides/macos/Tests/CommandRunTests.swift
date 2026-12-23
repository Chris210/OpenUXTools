// SPDX-License-Identifier: GPL-3.0-or-later
// Tests for CommandRun.swift. Run with macos/Tests/run.sh.

import Foundation

func check(_ passed: Bool, _ what: String) {
    print(passed ? "ok: \(what)" : "FAILED: \(what)")
    if !passed { exit(1) }
}
let shell = URL(fileURLWithPath: "/bin/sh")
let log = URL(fileURLWithPath: CommandLine.arguments[1]).appendingPathComponent("messages.txt")
_ = FileManager.default.createFile(atPath: log.path, contents: nil)
let trace = URL(fileURLWithPath: CommandLine.arguments[1]).appendingPathComponent("trace.txt")
func seconds(since start: Date) -> TimeInterval { Date().timeIntervalSince(start) }

let status = try await CommandRun.run(shell, ["-c", "echo problem >&2; exit 3"], timeout: 10, messages: log)
check(status == 3, "the exit status is returned")
check((try? String(contentsOf: log, encoding: .utf8)) == "problem\n", "messages are kept")

var start = Date()
do {
    _ = try await CommandRun.run(shell, ["-c", "exec sleep 30"], timeout: 0.5, messages: log)
    check(false, "a slow program times out")
} catch is CommandRun.TimedOut {}
check(seconds(since: start) < 4, "a slow program is stopped")

// "exec" leaves one process, not a shell and a child: on Linux, Foundation
// counts a program as running until its children have gone too.
start = Date()
let unwanted = Task { try await CommandRun.run(shell, ["-c", "exec sleep 30"], timeout: 30, messages: log) }
try await Task.sleep(nanoseconds: 500_000_000)
unwanted.cancel()
let result = await unwanted.result
if case .success = result { check(false, "a cancelled run ends with an error") }
check(seconds(since: start) < 2, "a cancelled run stops at once")

do { _ = try await CommandRun.run(shell, ["-c", "sleep 2; echo done > '\(trace.path)'"], timeout: 0.5, messages: log) } catch {}
try await Task.sleep(nanoseconds: 2_500_000_000)
check(!FileManager.default.fileExists(atPath: trace.path), "a stopped program does not carry on")

// One that ignores the request to quit is ended after five seconds.
start = Date()
do { _ = try await CommandRun.run(shell, ["-c", "trap '' TERM; while :; do sleep 1; done"], timeout: 0.5, messages: log) } catch {}
check((5..<9).contains(seconds(since: start)), "a program that will not quit is ended")

actor Record {
    var inside = 0, most = 0, order: [Int] = []
    func enter(_ n: Int) { inside += 1; most = max(most, inside); order.append(n) }
    func leave() { inside -= 1 }
}
let turns = Turnstile(), record = Record()
await withTaskGroup(of: Void.self) { group in
    for n in 0..<5 {
        group.addTask {
            await turns.enter()
            await record.enter(n)
            try? await Task.sleep(nanoseconds: 20_000_000)
            await record.leave()
            await turns.leave()
        }
    }
}
check(await record.most == 1, "only one is let through at a time")
check(await record.order.sorted() == [0, 1, 2, 3, 4], "everyone gets a turn")
