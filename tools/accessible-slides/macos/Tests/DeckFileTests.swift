// SPDX-License-Identifier: GPL-3.0-or-later
// Checks for DeckFile: large decks are read and kept without filling memory,
// and leave no files behind. Run with `sh Tests/run.sh`.
//
// Usage: tests <folder>

import Foundation

var count = 0
var failures = 0
func check(_ passed: Bool, _ name: String) {
    count += 1
    if !passed { failures += 1; print("FAILED: \(name)") }
}

let manager = FileManager.default
let folder = URL(fileURLWithPath: CommandLine.arguments[1])
func leftovers() -> Int {
    ((try? manager.contentsOfDirectory(atPath: manager.temporaryDirectory.path)) ?? []).filter { $0.hasPrefix(DeckFile.temporaryPrefix) }.count
}
let before = leftovers()

let bytes = Data((0..<5_000_000).map { UInt8(truncatingIfNeeded: $0 &* 31 >> 3) })
let file = folder.appendingPathComponent("deck with spaces.pptx")
try bytes.write(to: file)

let small = try DeckFile.read(file)
check(small == bytes, "a small deck reads the same")
let large = try DeckFile.read(file, largeSize: 1_000)
check(large == bytes, "a large deck reads the same")
check(large.startIndex == 0, "and counts from 0")

// The original can change or go while the app is using it.
try Data("shorter".utf8).write(to: file)
check(large == bytes, "changing the original does not change the deck that is open")
try manager.removeItem(at: file)
check(large == bytes, "nor does deleting it")

let link = folder.appendingPathComponent("link.pptx")
let real = folder.appendingPathComponent("real.pptx")
try bytes.write(to: real)
try manager.createSymbolicLink(at: link, withDestinationURL: real)
check(try DeckFile.read(link, largeSize: 1_000) == bytes, "a link to a deck reads the deck")

check(DeckFile.movedToDisk(bytes, largeSize: 1_000) == bytes, "a deck moved to disk is the same")
check(DeckFile.movedToDisk(Data(), largeSize: 0) == Data(), "an empty deck is still empty")
check((try? DeckFile.read(folder.appendingPathComponent("missing.pptx"))) == nil, "a missing deck is an error")
check(leftovers() == before, "no temporary files are left")

#if os(Linux)
/// Memory the app itself takes up, in MB. Mapped files are not counted, as on the Mac.
func ownMemory() -> Int {
    let status = (try? String(contentsOfFile: "/proc/self/status", encoding: .utf8)) ?? ""
    let line = status.split(separator: "\n").first { $0.hasPrefix("RssAnon") } ?? ""
    return (Int(line.filter(\.isNumber)) ?? 0) / 1_000
}
let big = folder.appendingPathComponent("big.pptx")
try Data(repeating: 7, count: 200_000_000).write(to: big)
let start = ownMemory()
let mapped = try DeckFile.read(big)
var sum = 0
for at in stride(from: 0, to: mapped.count, by: 4_096) { sum += Int(mapped[at]) }
check(sum > 0 && ownMemory() - start < 20, "a 200 MB deck takes under 20 MB: \(ownMemory() - start) MB")
#endif

print(failures == 0 ? "DeckFile: all \(count) checks passed" : "DeckFile: \(failures) of \(count) checks failed")
exit(failures == 0 ? 0 : 1)
