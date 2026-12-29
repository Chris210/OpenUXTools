// SPDX-License-Identifier: GPL-3.0-or-later
// Checks for FontInstaller: which files are copied, which are left alone and
// what is reported. Run with `sh Tests/run.sh`.
//
// Usage: tests <Resources/Fonts folder> <empty folder> <catalogue.ts>

import Foundation

var count = 0
var failures = 0
func check(_ passed: Bool, _ name: String) {
    count += 1
    if !passed { failures += 1; print("FAILED: \(name)") }
}

let fonts = URL(fileURLWithPath: CommandLine.arguments[1])
let folder = URL(fileURLWithPath: CommandLine.arguments[2])
let atkinson = "Atkinson Hyperlegible Next"
let offered = [atkinson, "Arial", "Verdana"]
let files = FontInstaller.included[atkinson]!
let source = { (name: String) -> URL? in
    ["ttf", "otf"].map { fonts.appendingPathComponent("\(name).\($0)") }.first { FileManager.default.fileExists(atPath: $0.path) }
}
func inside(_ url: URL) -> [String] { ((try? FileManager.default.contentsOfDirectory(atPath: url.path)) ?? []).sorted() }

// Every font the engine offers is either included or known to come with macOS.
let catalogue = try String(contentsOf: URL(fileURLWithPath: CommandLine.arguments[3]), encoding: .utf8)
let line = catalogue.split(separator: "\n").first { $0.hasPrefix("export const FONT_CHOICES = [") } ?? ""
let choices = line.split(separator: "'").enumerated().filter { $0.offset % 2 == 1 }.map { String($0.element) }
check(!choices.isEmpty, "FONT_CHOICES is found in the engine")
check(choices.allSatisfy { FontInstaller.included[$0] != nil || ["Arial", "Verdana"].contains($0) }, "every offered font is included or comes with macOS: \(choices)")
check(FontInstaller.included.values.joined().allSatisfy { source($0) != nil }, "every included file is in the app")

// Nothing there yet: all four files are copied, byte for byte.
let first = folder.appendingPathComponent("first/Fonts")
var report = FontInstaller.install(offered, families: ["Arial", "Verdana"], names: [], to: first, source: source)
check(report == .init(installed: [atkinson], alreadyThere: ["Arial", "Verdana"]), "Atkinson is installed, the others were there")
check(inside(first) == files.map { $0 + ".ttf" }.sorted(), "four files, and nothing else")
check(files.allSatisfy { (try? Data(contentsOf: first.appendingPathComponent($0 + ".ttf"))) == (try? Data(contentsOf: source($0)!)) }, "the files are unchanged")
check(FontInstaller.confirm(report, names: Set(files)) == report, "confirmed once macOS uses all four")
check(FontInstaller.confirm(report, names: Set(files.dropLast())).inactive == [atkinson], "not confirmed while one is missing")

// OpenDyslexic's files keep their own type.
let weighted = folder.appendingPathComponent("weighted")
report = FontInstaller.install(["OpenDyslexic"], families: [], names: [], to: weighted, source: source)
check(report.installed == ["OpenDyslexic"] && inside(weighted) == FontInstaller.included["OpenDyslexic"]!.map { $0 + ".otf" }.sorted(), "OpenDyslexic is installed as .otf")

// All there already: nothing is written.
let second = folder.appendingPathComponent("second")
report = FontInstaller.install(offered, families: Set(offered), names: Set(files), to: second, source: source)
check(report == .init(alreadyThere: offered) && report.isComplete, "all were there")
check(inside(second).isEmpty, "nothing is copied")

// EverySlide's own copy makes the family look available; the names decide.
report = FontInstaller.install([atkinson], families: [atkinson], names: [], to: second, source: source)
check(report.installed == [atkinson], "the app's own copy does not count as installed")

// A file with the same name is kept, and only missing styles are copied.
let third = folder.appendingPathComponent("third")
try FileManager.default.createDirectory(at: third, withIntermediateDirectories: true)
let own = Data("the person's own file".utf8)
try own.write(to: third.appendingPathComponent(files[1] + ".ttf"))
_ = FontInstaller.install([atkinson], families: [], names: [files[0]], to: third, source: source)
check((try? Data(contentsOf: third.appendingPathComponent(files[1] + ".ttf"))) == own, "a file already there is not replaced")
check(!inside(third).contains(files[0] + ".ttf") && inside(third).count == 3, "a style already in use is not copied again")

// Problems are reported.
report = FontInstaller.install(offered, families: ["Arial"], names: Set(files), to: second, source: source)
check(report.notIncluded == ["Verdana"] && !report.isComplete, "a missing font that is not ours is named")
let blocked = folder.appendingPathComponent("blocked")
try own.write(to: blocked)
report = FontInstaller.install([atkinson], families: [], names: [], to: blocked, source: source)
check(report.failed == [atkinson] && report.reason != nil && report.installed.isEmpty, "a folder that cannot be written is reported")
report = FontInstaller.install([atkinson], families: [], names: [], to: folder.appendingPathComponent("fourth"), source: { _ in nil })
check(report.failed == [atkinson], "a file missing from the app is reported")

print("FontInstaller: \(count - failures) of \(count) checks passed")
exit(failures == 0 ? 0 : 1)
