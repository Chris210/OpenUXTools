// SPDX-License-Identifier: GPL-3.0-or-later
// Tests for FileSaving.swift. Run with macos/Tests/run.sh.

import Foundation

struct Oops: Error {}
func check(_ passed: Bool, _ what: String) {
    print(passed ? "ok: \(what)" : "FAILED: \(what)")
    if !passed { exit(1) }
}
let manager = FileManager.default
let folder = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
let binned = folder.appendingPathComponent("binned.pptx")
let target = folder.appendingPathComponent("copy.pptx")
func text(_ url: URL) -> String? { try? String(contentsOf: url, encoding: .utf8) }
func write(_ words: String) -> (URL) throws -> Void { { try Data(words.utf8).write(to: $0) } }
let toBin: (URL) throws -> Void = { try manager.moveItem(at: $0, to: binned) }

try FileSaving.save(to: target, bin: { _ in throw Oops() }, write: write("one"))
check(text(target) == "one", "a new file is saved, and nothing goes to the Bin")

do {
    try FileSaving.save(to: target, bin: toBin) { try Data("half".utf8).write(to: $0); throw Oops() }
    check(false, "a failed write is reported")
} catch {}
check(text(target) == "one" && !manager.fileExists(atPath: binned.path), "a failed write leaves the old file in place")

do { try FileSaving.save(to: target, bin: { _ in throw Oops() }, write: write("two")); check(false, "a Bin error is reported") } catch {}
check(text(target) == "one", "the old file stays when it cannot go to the Bin")

try FileSaving.save(to: target, bin: toBin, write: write("two"))
check(text(target) == "two" && text(binned) == "one", "the old file goes to the Bin and the new one takes its place")

try FileSaving.save(to: target, bin: { _ in throw CocoaError(.featureUnsupported) }, write: write("three"))
check(text(target) == "three", "a disk with no Bin has the file replaced")
check(try manager.contentsOfDirectory(atPath: folder.path).sorted() == ["binned.pptx", "copy.pptx"], "no working files are left behind")
