// SPDX-License-Identifier: GPL-3.0-or-later
// Tests for FolderScan.swift. Run with macos/Tests/run.sh.

import Foundation

func check(_ passed: Bool, _ what: String) {
    print(passed ? "ok: \(what)" : "FAILED: \(what)")
    if !passed { exit(1) }
}
let root = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
let course = root.appendingPathComponent("Course")
func make(_ path: String) throws {
    let file = course.appendingPathComponent(path)
    try FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
    try Data().write(to: file)
}
for path in ["Week 10.pptx", "Week 2.PPTX", "Old.ppt", "Notes.docx", "Handout.pdf", "Macro.pptm", "~$Week 2.pptx", ".hidden.pptx",
             "Old-accessible.pptx", "Old-accessible 2.pptx", "Making-accessible-slide-decks.pptx", "Talk.key/Index.zip", "Talk.key/Data/inner.pptx",
             "Seminars/Week 1/Intro.odp", "EverySlide copies/Dyslexia/Week 2-accessible-dyslexia.pptx", "EverySlide copies 2/Again.pptx", ".git/x.pptx"] { try make(path) }

func names(_ files: [FolderScan.Found]) -> [String] { files.map { $0.url.lastPathComponent } }

let all = FolderScan.scan([course], subfolders: true)
check(names(all.files) == ["Making-accessible-slide-decks.pptx", "Old.ppt", "Talk.key", "Week 2.PPTX", "Week 10.pptx", "Intro.odp"], "finds each kind of presentation, those in folders last: \(names(all.files))")
check(all.files.first { $0.type == "odp" }?.folder == "Seminars/Week 1", "keeps the folders a file is in")
check(Set(all.leftOut.map(\.lastPathComponent)) == ["Handout.pdf", "Macro.pptm", "Old-accessible.pptx", "Old-accessible 2.pptx"], "lists PDFs, macros and earlier copies as left out")
check(!names(FolderScan.scan([course], subfolders: false).files).contains("Intro.odp"), "folders inside can be left out")

let copy = course.appendingPathComponent("Old-accessible.pptx")
check(names(FolderScan.scan([copy, copy], subfolders: true).files) == ["Old-accessible.pptx"], "a copy the person chose is used, once")
try make("Moved/Talk-accessible-dyslexia-university 2.pptx")
let moved = FolderScan.scan([course.appendingPathComponent("Moved")], subfolders: true, profiles: ["Dyslexia · University"])
check(moved.files.isEmpty && moved.leftOut.count == 1, "a copy for one of several profiles is left out after it is moved")
check(FolderScan.scan([course.appendingPathComponent("Notes.docx")], subfolders: true).leftOut.count == 1, "a file that is not a presentation is listed when it was chosen")
let two = FolderScan.scan([course.appendingPathComponent("Seminars"), course.appendingPathComponent("EverySlide copies")], subfolders: true)
check(two.files.map(\.folder) == ["EverySlide copies/Dyslexia", "Seminars/Week 1"], "two folders are kept apart, and a folder of copies can be chosen")
check(FolderScan.isFolder(course) && !FolderScan.isFolder(course.appendingPathComponent("Talk.key")) && !FolderScan.isFolder(copy), "a Keynote file is not a folder")
