// SPDX-License-Identifier: GPL-3.0-or-later
// Tests for SlideCopies.swift. Run with macos/Tests/run.sh.

import Foundation

func check(_ passed: Bool, _ what: String) {
    print(passed ? "ok: \(what)" : "FAILED: \(what)")
    if !passed { exit(1) }
}
struct Oops: Error {}

/// Stands in for the engine: counts what it makes, and can be told to fail.
actor FakeEngine {
    var made: [Int] = []
    var fails = false
    func failing(_ value: Bool) { fails = value }
    func slide(_ deck: DeckVersion, _ number: Int) async throws -> Data {
        made.append(number)
        try await Task.sleep(for: .milliseconds(50))
        if fails { throw Oops() }
        return deck.data + Data("\(number)".utf8)
    }
}

let folder = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true).appendingPathComponent("slides")
func files() -> [String] { ((try? FileManager.default.contentsOfDirectory(atPath: folder.path)) ?? []).sorted() }

let engine = FakeEngine()
let copies = SlideCopies(in: folder) { try await engine.slide($0, $1) }
let before = DeckVersion(slot: "before", data: Data("a".utf8)), after = DeckVersion(slot: "after", data: Data("b".utf8))
check(before != DeckVersion(slot: "before", data: Data("a".utf8)), "each deck opened is a version of its own")

async let first = copies.url(of: 1, in: before)
async let second = copies.url(of: 1, in: before)
let (one, two) = try await (first, second)
check(one == two, "a slide asked for twice at once is one file")
check(try Data(contentsOf: one) == Data("a1".utf8), "the file holds that slide of that deck")
_ = try await copies.url(of: 1, in: before)
check(await engine.made == [1], "and is made only once")

let other = try await copies.url(of: 1, in: after)
check(try Data(contentsOf: other) == Data("b1".utf8), "the same slide of another deck is another file")

await engine.failing(true)
do { _ = try await copies.url(of: 2, in: before); check(false, "a failure is reported") } catch {}
await engine.failing(false)
check(try Data(contentsOf: await copies.url(of: 2, in: before)) == Data("a2".utf8), "a slide that failed is tried again")

copies.discard(after)
try await Task.sleep(for: .milliseconds(300))
check(files().count == 2 && files().allSatisfy { $0.hasPrefix("before-") }, "only an out-of-date deck's copies are deleted")

let late = Task { try? await copies.url(of: 3, in: before) }
try await Task.sleep(for: .milliseconds(10))
copies.discardAll()
_ = await late.value
try await Task.sleep(for: .milliseconds(300))
check(files().isEmpty, "closing the file deletes every copy, also one still being made")
