// SPDX-License-Identifier: GPL-3.0-or-later
// Tests for DocumentReading.swift: the alt text drafts and slide titles made
// from what Vision's document recognition reads in a picture. The rules use
// Foundation only, so these run without Vision, on a Mac or on Linux.
//
// Run from tools/accessible-slides/macos:
//   sh Tests/run.sh

import Foundation

var failures = 0
var count = 0

func check(_ actual: String?, _ expected: String?, _ name: String, line: Int = #line) {
    count += 1
    if actual != expected {
        failures += 1
        print("FAIL (line \(line)) \(name)\n  expected: \(expected ?? "nil")\n  actual:   \(actual ?? "nil")")
    }
}

// MARK: Tables

let sales = ReadDocument(
    title: "Sales by region",
    paragraphs: ["Sales by region"],
    tables: [[["Region", "Q1", "Q2"], ["North", "120", "140"], ["South", "90", "95"]]]
)
check(DocumentReading.tableDescription(sales),
      "Table titled “Sales by region” with 3 rows and 3 columns. Column headings: Region, Q1 and Q2.",
      "a table names its title, size and headings")

let noTitle = ReadDocument(tables: [[["Name", "Email"], ["Ada", "ada@example.org"]]])
check(DocumentReading.tableDescription(noTitle),
      "Table with 2 rows and 2 columns. Column headings: Name and Email.",
      "a table with no title")

let longCells = ReadDocument(tables: [[["This first cell is far too long to be a column heading", "B"], ["1", "2"]]])
check(DocumentReading.tableDescription(longCells),
      "Table with 2 rows and 2 columns.",
      "long first-row cells are not treated as headings")

let blankHeading = ReadDocument(tables: [[["", "Q1"], ["North", "120"]]])
check(DocumentReading.tableDescription(blankHeading),
      "Table with 2 rows and 2 columns.",
      "an empty first-row cell means no headings")

let oneRow = ReadDocument(tables: [[["Only", "one", "row"]]])
check(DocumentReading.tableDescription(oneRow), nil, "a single row is not a table")

let two = ReadDocument(tables: [[["A", "B"], ["1", "2"]], [["C", "D"], ["3", "4"]]])
check(DocumentReading.tableDescription(two),
      "Table with 2 rows and 2 columns. Column headings: A and B. The image has 2 tables.",
      "more than one table is counted")

// MARK: Text in screenshots

let screenshot = ReadDocument(
    title: "Account settings",
    paragraphs: ["Account settings", "Change your  password\nand email address."]
)
check(DocumentReading.textDescription(screenshot),
      "Image titled “Account settings”, with the text: “Change your password and email address.”",
      "a screenshot names its title, then its text in reading order, with spaces tidied")

let titleOnly = ReadDocument(title: "Welcome to the course", paragraphs: ["Welcome to the course"])
check(DocumentReading.textDescription(titleOnly),
      "Image with the title “Welcome to the course”.",
      "a picture with only a title")

let untitled = ReadDocument(paragraphs: ["Press Save", "to keep your changes"])
check(DocumentReading.textDescription(untitled),
      "Image with the text: “Press Save to keep your changes”",
      "text with no title")

let tooLittle = ReadDocument(paragraphs: ["OK"])
check(DocumentReading.textDescription(tooLittle), nil, "one or two words fall back to the older Vision path")

let long = ReadDocument(paragraphs: [String(repeating: "word ", count: 60)])
let longText = DocumentReading.textDescription(long) ?? ""
check(String(longText.suffix(2)), "…”", "long text is cut with an ellipsis")
count += 1
if longText.count > 200 { failures += 1; print("FAIL long text is capped: \(longText.count) characters") }

// MARK: Text for Apple Intelligence

check(DocumentReading.promptSummary(sales),
      "Title: Sales by region\nTable 1:\nRegion | Q1 | Q2\nNorth | 120 | 140\nSouth | 90 | 95",
      "the prompt has the title and each table row")
check(DocumentReading.promptSummary(ReadDocument()), nil, "nothing read gives no prompt text")

// MARK: Slide titles from PDF pages

check(DocumentReading.slideTitle(ReadDocument(title: "  Week 3:\nUser research methods. ")),
      "Week 3: User research methods",
      "a title is one line, without a trailing full stop")
check(DocumentReading.slideTitle(ReadDocument(title: "12")), nil, "a page number is not a title")
check(DocumentReading.slideTitle(ReadDocument(title: "12 / 30")), nil, "a page count is not a title")
check(DocumentReading.slideTitle(ReadDocument(title: "www.lboro.ac.uk")), nil, "a bare web address is not a title")
check(DocumentReading.slideTitle(ReadDocument(title: "https://example.org/path")), nil, "a bare link is not a title")
check(DocumentReading.slideTitle(ReadDocument(title: "Hi")), nil, "a two-character title is too short")
check(DocumentReading.slideTitle(ReadDocument()), nil, "no title")
check(DocumentReading.slideTitle(ReadDocument(title: "one two three four five six seven eight nine ten eleven twelve thirteen")),
      "one two three four five six seven eight nine ten…",
      "a long title is cut to ten words")
check(DocumentReading.slideTitle(ReadDocument(title: "设计研究方法")), "设计研究方法", "titles without spaces are kept")

// MARK: Lessons from testing on a Mac (16 December 2026)

// Vision took a window's search field as its title.
let window = ReadDocument(
    title: "Search",
    paragraphs: ["Search", "Displays", "Night Shift Off", "True Tone On", "HDR Off"],
    tables: [[["Night Shift", "Off"], ["True Tone", "On"], ["HDR", "Off"]]],
    allText: "Search Wi-Fi Bluetooth Network Displays Sound Focus Screen Time General Appearance Brightness Night Shift Off True Tone On HDR Off"
)
check(window.usableTitle, nil, "a one-word title such as a search field is not used")
check(DocumentReading.tableDescription(window), nil, "a few rows of settings in a window are not described as a table")
check(DocumentReading.textDescription(window).map { String($0.prefix(22)) }, "Image with the text: “", "the window is described by its text, with no title")
check(DocumentReading.headings(of: [["Night Shift", "Off"], ["True Tone", "On"], ["HDR", "Off"]])?.joined(separator: ","), nil,
      "a first row whose values recur below is data, not headings")
check(ReadDocument(title: "设计方法").usableTitle, "设计方法", "a Chinese heading with no spaces is kept")
check(ReadDocument(title: "-oughborougr University").usableTitle, nil, "a title starting with punctuation is not used")

let page2 = "CGA016 Mechanical Design\nSession 9\nLoughborough University"
check(DocumentReading.slideTitle(ReadDocument(title: "-oughborougr"), pageText: page2), nil, "a misread logo is not a slide title")
check(DocumentReading.slideTitle(ReadDocument(title: "Lougborough Universty"), pageText: page2), nil, "a title not on the page is not used")
check(DocumentReading.slideTitle(ReadDocument(title: "CGA016 Mechanical  Design"), pageText: page2), "CGA016 Mechanical Design",
      "a title found in the page's text is used")
check(DocumentReading.slideTitle(ReadDocument(title: "Lecture 1 Working:"), pageText: "Lecture 1 Working: loads and stresses"), "Lecture 1 Working",
      "punctuation does not stop a match with the page's text")
check(DocumentReading.slideTitle(ReadDocument(title: "Mechanical Design"), pageText: "CGA016 Mechanical Designs"), nil,
      "only whole words match")
check(DocumentReading.slideTitle(ReadDocument(title: "Gear trains"), pageText: ""), "Gear trains",
      "a scanned page with no text of its own keeps Vision's title")

// MARK: Quotation marks round a suggestion

for (raw, wanted) in [
    ("“A red bus”", "A red bus"), ("\"A red bus\"", "A red bus"), ("'“A red bus”'", "A red bus"),
    ("A sign saying “Stop”", "A sign saying “Stop”"), ("“Stop” and “Go” signs", "“Stop” and “Go” signs"),
    ("“Stop” and “Go”", "“Stop” and “Go”"), ("Work by students’", "Work by students’"),
    ("‘It’s raining’", "It’s raining"), ("”", "”"), ("", ""),
] {
    check(DocumentReading.withoutSurroundingQuotes(raw), wanted, "quotation marks in \(raw)")
}

// MARK: Plain-English versions

let rewrite = String(repeating: "Plants make sugar from light. ", count: 20) + "They give off oxygen."
check(DocumentReading.plainWording(" “\(rewrite)”\n"), rewrite, "a long plain-English version keeps its end")

print(failures == 0 ? "All \(count) checks passed." : "\(failures) of \(count) checks failed.")
exit(failures == 0 ? 0 : 1)
