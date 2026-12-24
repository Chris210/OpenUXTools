// SPDX-License-Identifier: GPL-3.0-or-later
// Tests for ProfileFile.swift. Run with macos/Tests/run.sh.

import Foundation

struct Settings: Codable, Equatable { var font: String; var size: Int; var colour: String }
func check(_ passed: Bool, _ what: String) {
    print(passed ? "ok: \(what)" : "FAILED: \(what)")
    if !passed { exit(1) }
}
func fails(_ text: String) -> Bool { (try? ProfileFile.read(Data(text.utf8), current: mine)) == nil }

let mine = Settings(font: "Arial", size: 24, colour: "adhd")
let theirs = Settings(font: "Verdana", size: 28, colour: "dyslexia")
let saved = try ProfileFile.data(enabled: ["alt-text": true, "timing": false], settings: theirs)
let back = try ProfileFile.read(saved, current: mine)
check(back.settings == theirs, "every setting comes back, the background colour too")
check(back.enabled == ["alt-text": true, "timing": false], "the switches come back")

let old = try ProfileFile.read(Data(#"{"enabled":{"alt-text":1,"timing":0},"settings":{"font":"Verdana"}}"#.utf8), current: mine)
check(old.enabled == ["alt-text": true, "timing": false], "1 and 0 are read as on and off")
check(old.settings == Settings(font: "Verdana", size: 24, colour: "adhd"), "a setting the file lacks is left as it is")
check(try ProfileFile.read(Data(#"{"enabled":{}}"#.utf8), current: mine).settings == mine, "a file with no settings changes none")
check(fails("not a profile") && fails("[]") && fails(#"{"name":"x"}"#) && fails(#"{"settings":{"size":"big"}}"#), "other files are refused")
