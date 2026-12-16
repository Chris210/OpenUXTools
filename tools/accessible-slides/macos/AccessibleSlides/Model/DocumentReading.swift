// SPDX-License-Identifier: GPL-3.0-or-later
// What Apple's Vision framework read in a picture, as plain text, and the
// alt text drafts and slide titles made from it.
//
// This file uses Foundation only, so its rules can be tested without Vision
// (see macos/Tests/DocumentReadingTests.swift). DocumentReader.swift fills
// it in from Vision's document recognition on macOS 26 and later.

import Foundation

/// The structure Vision found in one picture: its title, its paragraphs in
/// reading order, and any tables (rows of cell text) and lists.
struct ReadDocument: Sendable, Equatable {
    var title: String?
    var paragraphs: [String] = []
    var tables: [[[String]]] = []
    var lists: [[String]] = []

    /// Every paragraph that is not the title, with spaces tidied.
    var bodyParagraphs: [String] {
        let heading = title.map(DocumentReading.clean)
        return paragraphs.map(DocumentReading.clean).filter { !$0.isEmpty && $0 != heading }
    }
}

enum DocumentReading {
    /// Collapses runs of spaces and line breaks into single spaces.
    static func clean(_ text: String) -> String {
        text.split(whereSeparator: \.isWhitespace).joined(separator: " ")
    }

    private static func wordCount(_ text: String) -> Int {
        text.split(whereSeparator: \.isWhitespace).count
    }

    /// "a, b and c". The drafts are written in English, so the list is too.
    static func englishList(_ items: [String]) -> String {
        guard items.count > 1 else { return items.first ?? "" }
        return items.dropLast().joined(separator: ", ") + " and " + items.last!
    }

    private static func capped(_ text: String, _ limit: Int) -> String {
        text.count > limit ? String(text.prefix(limit - 1)).trimmingCharacters(in: .whitespaces) + "…" : text
    }

    // MARK: Alt text

    /// A first draft of alt text for a table: its title where Vision found
    /// one, its size and its column headings. Nil when there is no table with
    /// at least two rows and two columns.
    static func tableDescription(_ document: ReadDocument) -> String? {
        guard let table = document.tables.first(where: { $0.count >= 2 && ($0.map(\.count).max() ?? 0) >= 2 }) else { return nil }
        let rows = table.count
        let columns = table.map(\.count).max() ?? 0
        var text = "Table"
        if let title = document.title.map(clean), !title.isEmpty { text += " titled “\(capped(title, 80))”" }
        text += " with \(rows) rows and \(columns) columns"
        // The first row holds the headings when every cell in it has a few
        // words of text. Long cells are more likely to be data than headings.
        let headings = table[0].map(clean)
        if headings.allSatisfy({ !$0.isEmpty && $0.count <= 30 }), headings.count <= 8 {
            text += ". Column headings: " + englishList(headings)
        }
        if document.tables.count > 1 { text += ". The image has \(document.tables.count) tables" }
        return text + "."
    }

    /// A first draft of alt text for a picture with text in it, such as a
    /// screenshot: its title, then its text in reading order. Nil when Vision
    /// read too little to help (fewer than three words in all), so the
    /// existing Vision path can name what the picture may show instead.
    static func textDescription(_ document: ReadDocument) -> String? {
        let title = document.title.map(clean) ?? ""
        let body = document.bodyParagraphs.joined(separator: " ")
        guard wordCount(title) + wordCount(body) >= 3 else { return nil }
        if title.isEmpty { return "Image with the text: “\(capped(body, 160))”" }
        if body.isEmpty { return "Image with the title “\(capped(title, 120))”." }
        return "Image titled “\(capped(title, 80))”, with the text: “\(capped(body, 140))”"
    }

    /// The words read in the picture, for Apple Intelligence to use when it
    /// writes alt text (macOS 27). Tables are written one row per line with
    /// cells separated by " | ". Nil when nothing was read.
    static func promptSummary(_ document: ReadDocument, limit: Int = 800) -> String? {
        var lines: [String] = []
        if let title = document.title.map(clean), !title.isEmpty { lines.append("Title: \(title)") }
        let body = document.bodyParagraphs
        if !body.isEmpty { lines.append(contentsOf: body) }
        for (index, table) in document.tables.prefix(2).enumerated() {
            lines.append("Table \(index + 1):")
            for row in table.prefix(12) { lines.append(row.map(clean).joined(separator: " | ")) }
        }
        guard !lines.isEmpty else { return nil }
        return capped(lines.joined(separator: "\n"), limit)
    }

    // MARK: Slide titles

    /// The title Vision found on a page of a PDF, made fit to use as a slide
    /// title: one line, no trailing full stop or colon, at most 12 words.
    /// Nil for a missing title, a page number, a bare web address or a
    /// title that is only one or two characters long.
    static func slideTitle(_ document: ReadDocument) -> String? {
        guard var title = document.title.map(clean) else { return nil }
        title = title.trimmingCharacters(in: CharacterSet(charactersIn: ".:;, "))
        guard title.count >= 3 else { return nil }
        // Page numbers such as "12" or "12 / 30".
        if title.allSatisfy({ $0.isNumber || $0 == "/" || $0 == " " }) { return nil }
        // The engine never uses a bare web address as a title.
        if title.range(of: #"^(?:https?://)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:[/?#]\S*)?$"#, options: [.regularExpression, .caseInsensitive]) != nil { return nil }
        let words = title.split(separator: " ")
        if words.count > 12 { title = words.prefix(10).joined(separator: " ") + "…" }
        return title
    }
}
