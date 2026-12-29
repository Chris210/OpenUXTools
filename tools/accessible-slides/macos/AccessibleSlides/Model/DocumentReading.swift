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
    /// All the text Vision read, tables included. Empty when not known.
    var allText: String = ""

    /// The title, when it is likely to be a real heading. Vision takes the
    /// first prominent text as the title, which in a screenshot can be a
    /// search field ("Search") or a button, so a one-word title, or one that
    /// does not start with a letter or digit, is not used.
    var usableTitle: String? {
        guard let title = title.map(DocumentReading.clean), DocumentReading.looksLikeHeading(title),
              title.split(separator: " ").count >= 2 || DocumentReading.writtenWithoutSpaces(title) else { return nil }
        return title
    }

    /// Every paragraph that is not the title, with spaces tidied.
    var bodyParagraphs: [String] {
        let heading = usableTitle
        return paragraphs.map(DocumentReading.clean).filter { !$0.isEmpty && $0 != heading }
    }
}

enum DocumentReading {
    /// Collapses runs of spaces and line breaks into single spaces.
    static func clean(_ text: String) -> String {
        text.split(whereSeparator: \.isWhitespace).joined(separator: " ")
    }

    /// Takes off quotation marks put round the whole text. Marks round only
    /// some of the words, such as a sign saying “Stop”, belong to the text.
    static func withoutSurroundingQuotes(_ text: String) -> String {
        var text = text
        let pairs: [(Character, Character)] = [("“", "”"), ("\"", "\""), ("‘", "’"), ("'", "'")]
        while text.count >= 2, let first = text.first, let last = text.last, pairs.contains(where: { $0 == (first, last) }) {
            let inner = text.dropFirst().dropLast()
            // “Stop” and “Go” starts and ends with marks, but not one pair.
            if inner.contains(first) || (last != "’" && inner.contains(last)) { break }
            text = String(inner)
        }
        return text
    }

    /// A plain-English version as it goes on the slide: never cut short, as it
    /// takes the place of the whole paragraph.
    static func plainWording(_ reply: String) -> String {
        withoutSurroundingQuotes(reply.trimmingCharacters(in: .whitespacesAndNewlines)).trimmingCharacters(in: .whitespacesAndNewlines)
    }

    private static func wordCount(_ text: String) -> Int {
        text.split(whereSeparator: \.isWhitespace).count
    }

    /// Starts with a letter or digit and has at least three letters. Rules
    /// out misread logos such as "-oughborougr" and stray marks.
    static func looksLikeHeading(_ text: String) -> Bool {
        guard let first = text.first, first.isLetter || first.isNumber else { return false }
        return text.filter(\.isLetter).count >= 3
    }

    /// True for Chinese, Japanese and Thai text, which has no spaces between
    /// words, so one "word" can be a whole heading.
    static func writtenWithoutSpaces(_ text: String) -> Bool {
        text.unicodeScalars.contains { (0x0E00...0x0E7F).contains($0.value) || (0x3040...0x9FFF).contains($0.value) }
    }

    /// Lower case, letters and digits only, single spaces: for comparing text
    /// Vision read with text taken from a PDF.
    static func normalised(_ text: String) -> String {
        text.lowercased()
            .map { $0.isLetter || $0.isNumber ? $0 : " " }
            .split(separator: " ", omittingEmptySubsequences: true)
            .map { String($0) }
            .joined(separator: " ")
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

    /// A first draft of alt text for a picture that is mainly a table: its
    /// title where Vision found one, its size and its column headings. Nil
    /// when there is no table with at least two rows and two columns, or when
    /// the table holds less than half of the words in the picture (a
    /// screenshot of a window with a few rows of settings is not a table).
    static func tableDescription(_ document: ReadDocument) -> String? {
        guard let table = document.tables.first(where: { $0.count >= 2 && ($0.map(\.count).max() ?? 0) >= 2 }) else { return nil }
        let total = wordCount(document.allText)
        let inTables = document.tables.reduce(0) { $0 + $1.joined().reduce(0) { $0 + wordCount($1) } }
        if total > 0, inTables * 2 < total { return nil }
        let rows = table.count
        let columns = table.map(\.count).max() ?? 0
        var text = "Table"
        if let title = document.usableTitle { text += " titled “\(capped(title, 80))”" }
        text += " with \(rows) rows and \(columns) columns"
        if let headings = headings(of: table) { text += ". Column headings: " + englishList(headings) }
        if document.tables.count > 1 { text += ". The image has \(document.tables.count) tables" }
        return text + "."
    }

    /// The first row, when it looks like column headings: at most 8 cells,
    /// each with text of 30 characters or fewer, and none repeated further
    /// down its column. A row of values such as "On" and "Off" that recur
    /// below is data, not headings.
    static func headings(of table: [[String]]) -> [String]? {
        guard let first = table.first else { return nil }
        let headings = first.map(clean)
        guard headings.count <= 8, headings.allSatisfy({ !$0.isEmpty && $0.count <= 30 }) else { return nil }
        for (column, heading) in headings.enumerated() {
            let below = table.dropFirst().compactMap { $0.indices.contains(column) ? clean($0[column]).lowercased() : nil }
            if below.contains(heading.lowercased()) { return nil }
        }
        return headings
    }

    /// A first draft of alt text for a picture with text in it, such as a
    /// screenshot: its title, then its text in reading order. Nil when Vision
    /// read too little to help (fewer than three words in all), so the
    /// existing Vision path can name what the picture may show instead.
    static func textDescription(_ document: ReadDocument) -> String? {
        let title = document.usableTitle ?? ""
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
        if let title = document.usableTitle { lines.append("Title: \(title)") }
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
    /// Nil for a missing title, a page number, a bare web address, a title
    /// that is only one or two characters long, or one that does not start
    /// with a letter or digit.
    ///
    /// `pageText` is the PDF's own text for the page. When the page has
    /// text, Vision's title is used only if those words are on the page:
    /// Vision can take a logo for the title and misread it (for example
    /// "-oughborougr" for a Loughborough University logo). A scanned page
    /// has no text to check against, so only the other rules apply.
    static func slideTitle(_ document: ReadDocument, pageText: String? = nil) -> String? {
        guard var title = document.title.map(clean) else { return nil }
        title = title.trimmingCharacters(in: CharacterSet(charactersIn: ".:;, "))
        guard title.count >= 3, looksLikeHeading(title) else { return nil }
        if let pageText {
            let page = normalised(pageText)
            if page.filter(\.isLetter).count >= 3 {
                let wanted = normalised(title)
                guard !wanted.isEmpty, (" " + page + " ").contains(" " + wanted + " ") else { return nil }
            }
        }
        // Page numbers such as "12" or "12 / 30".
        if title.allSatisfy({ $0.isNumber || $0 == "/" || $0 == " " }) { return nil }
        // The engine never uses a bare web address as a title.
        if title.range(of: #"^(?:https?://)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:[/?#]\S*)?$"#, options: [.regularExpression, .caseInsensitive]) != nil { return nil }
        let words = title.split(separator: " ")
        if words.count > 12 { title = words.prefix(10).joined(separator: " ") + "…" }
        return title
    }
}
