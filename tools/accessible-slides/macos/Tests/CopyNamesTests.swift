// SPDX-License-Identifier: GPL-3.0-or-later
// Tests for CopyNames.swift. Run with macos/Tests/run.sh.

import Foundation

func check(_ passed: Bool, _ what: String) {
    print(passed ? "ok: \(what)" : "FAILED: \(what)")
    if !passed { exit(1) }
}
let folder = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
let talk = folder.appendingPathComponent("Talk v1.2.ppt")

check(CopyNames.suggested(for: talk) == "Talk v1.2-accessible.pptx", "the copy is named after the original")
check(CopyNames.suggested(for: talk, ending: "odp") == "Talk v1.2-accessible.odp", "the copy can have another ending")
check(CopyNames.suggested(for: talk, profile: "dyslexic") == "Talk v1.2-accessible (dyslexic).pptx", "a copy says which profile it is for")
check(CopyNames.suggested(for: talk, profile: "Year 9/10 (B)") == "Talk v1.2-accessible (Year 9-10 B).pptx", "a saved profile's name is made safe")
check(CopyNames.suggested(for: talk, profile: nil) == "Talk v1.2-accessible.pptx", "a copy for anyone has no brackets")
check(CopyNames.isCopy("Talk-accessible (dyslexic).pptx") && CopyNames.isCopy("Talk-accessible (ADHD) 2.pptx"), "earlier copies are known by their brackets")
check(!CopyNames.isCopy("Talk-accessible design.pptx"), "other names are not")
check(CopyNames.base("Talk.PPTX") == "Talk" && CopyNames.base("Talk v1.2") == "Talk v1.2", "only the ending of a format is taken off")
check(CopyNames.safeBase("Week 3/4: intro.pptx", original: talk) == "Week 3-4- intro", "folder separators are replaced")
check(CopyNames.safeBase("..hidden.pdf", original: talk) == "hidden", "a name never hides the file")
check(CopyNames.safeBase("  .pptx", original: talk) == "Talk v1.2-accessible", "an empty name becomes the suggested one")
check(CopyNames.safeBase("", original: nil) == "presentation-accessible", "a name is never empty")

let copy = folder.appendingPathComponent("Copy.pptx")
check(CopyNames.unused(copy) == copy, "a free name is used as it is")
try Data().write(to: copy)
check(CopyNames.unused(copy).lastPathComponent == "Copy 2.pptx", "a taken name gets a number")
try Data().write(to: folder.appendingPathComponent("Copy 2.pptx"))
check(CopyNames.unused(copy).lastPathComponent == "Copy 3.pptx", "the next free number is used")

check(CopyNames.isSameFile(copy, folder.appendingPathComponent("./Copy.pptx")), "one file is the same file")
check(!CopyNames.isSameFile(copy, folder.appendingPathComponent("Copy 2.pptx")), "two files are not")
check(CopyNames.isSameFile(folder.appendingPathComponent("New.pptx"), folder.appendingPathComponent("new.pptx")), "names that differ only in capitals are taken as one file")
