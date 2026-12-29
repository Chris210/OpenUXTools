// SPDX-License-Identifier: GPL-3.0-or-later
// The one list in Preview: a row for each thing a person can look at, the
// choices in its Show menu, and which row comes next. What is left to check
// is counted by `ReviewList`, so this list and every total agree.
//
// Foundation only, so it can be tested without a Mac (macos/Tests).

import Foundation

/// A plainer version of a long paragraph, for the person to use if they want it.
struct PlainEnglishSuggestion: Identifiable, Hashable {
    let id = UUID()
    let slide: Int
    let original: String
    let suggestion: String
}

enum ReviewRow: Identifiable, Hashable {
    /// `number` counts the pictures (or charts, and so on) that need alt text on one slide.
    case image(ImageInfo, number: Int)
    case title(Int)
    case item(Item)
    case wording(PlainEnglishSuggestion)

    var id: String {
        switch self {
        case .image(let image, _): image.key
        case .title(let slide): "slide-titles:\(slide)"
        case .item(let item): item.id
        case .wording(let wording): "wording:\(wording.id)"
        }
    }

    /// The slide it is listed under. The whole presentation's (slide 0) are under slide 1.
    var slide: Int {
        switch self {
        case .image(let image, _): max(image.slide, 1)
        case .title(let slide): max(slide, 1)
        case .item(let item): max(item.slide, 1)
        case .wording(let wording): max(wording.slide, 1)
        }
    }

    /// Its key in `ApplyResult.areas`.
    var areaKey: String {
        if case .wording(let wording) = self { return "long-sentences:\(wording.slide)" }
        return id
    }

    /// Every row, in order: by slide, with alt text in picture order, then the
    /// title, then the other checks in the order of `checks`. Nothing is
    /// listed twice: an item that groups pictures, or a title, that have a
    /// row of their own is left out.
    static func all(images: [ImageInfo], titles: [Int], items: [Item], undone: Set<String>, wording: [PlainEnglishSuggestion],
                    checks: [String], altTextOn: Bool = true, titlesOn: Bool = true) -> [ReviewRow] {
        // Undone alt text or titles are one item again, so they can be redone.
        func isUndone(_ id: String) -> Bool { undone.contains(id) }
        var numbers: [String: Int] = [:]
        let pictures: [ReviewRow] = (altTextOn ? images : []).filter { $0.needsAltText && !isUndone("alt-text:\($0.slide)") }.map { image in
            numbers["\(image.slide) \(image.kind)", default: 0] += 1
            return .image(image, number: numbers["\(image.slide) \(image.kind)"]!)
        }
        let named = Set((titlesOn ? titles : []).filter { !isUndone("slide-titles:\($0)") })
        let pictured = Set(pictures.map(\.slide))
        let place = Dictionary(checks.enumerated().map { ($1, $0) }, uniquingKeysWith: min)
        let others = items.filter { item in
            item.status != .off && !(item.checkId == "alt-text" && pictured.contains(item.slide)) && !(item.checkId == "slide-titles" && named.contains(item.slide))
        }
        .sorted { ($0.slide, place[$0.checkId] ?? .max, $0.id) < ($1.slide, place[$1.checkId] ?? .max, $1.id) }
        // Item by item within a slide, so a sort by slide alone keeps the order.
        let rows = pictures + named.sorted().map(ReviewRow.title) + others.map(ReviewRow.item) + wording.map(ReviewRow.wording)
        return rows.enumerated().sorted { ($0.element.slide, $0.offset) < ($1.element.slide, $1.offset) }.map(\.element)
    }
}

/// The choices in the Show menu.
enum ReviewFilter: CaseIterable, Identifiable {
    case everything, missing, suggested, titles, others, all, wording, outside
    var id: Self { self }
}

/// `ReviewList`, looked up by row.
struct ReviewIndex {
    let review: ReviewList
    private let left: [String: Int]
    private let missing: Set<String>
    private let outside: Set<String>

    init(_ review: ReviewList) {
        self.review = review
        var left = Dictionary(review.others.map { ($0.id, $0.left) }, uniquingKeysWith: max)
        for image in review.images { left[image.key] = 1 }
        for slide in review.titles { left["slide-titles:\(slide)"] = 1 }
        self.left = left
        missing = Set(review.missing.map(\.key))
        outside = Set(review.outside.map(\.id))
    }

    func isMissing(_ row: ReviewRow) -> Bool { missing.contains(row.id) }

    /// How much is left to check in a row. Those outside the profile are in
    /// no total, so they count, as one each, only where they are what is shown.
    func left(_ row: ReviewRow, in filter: ReviewFilter) -> Int {
        filter == .outside ? (outside.contains(row.id) ? 1 : 0) : left[row.id] ?? 0
    }

    func shows(_ row: ReviewRow, in filter: ReviewFilter) -> Bool {
        switch (filter, row) {
        case (.everything, _): left[row.id] != nil
        case (.missing, _): isMissing(row)
        case (.suggested, .image): left[row.id] != nil && !isMissing(row)
        case (.titles, .title): left[row.id] != nil
        case (.others, .item): left[row.id] != nil
        case (.all, .image), (.all, .title), (.all, .item): true
        case (.wording, .wording): true
        case (.outside, _): outside.contains(row.id)
        default: false
        }
    }

    /// The number beside a choice in the Show menu.
    func count(of filter: ReviewFilter, in rows: [ReviewRow]) -> Int {
        switch filter {
        case .everything: review.total
        case .missing: review.missingAltText
        case .suggested: review.suggested.count
        case .titles: review.titles.count
        case .others: review.otherCount
        case .outside: review.outside.count
        case .all, .wording: rows.filter { shows($0, in: filter) }.count
        }
    }

    /// The next row with something left to check after the one with this id,
    /// going round to those that were skipped. Nil when it is the last.
    func next(after id: String?, in rows: [ReviewRow], filter: ReviewFilter) -> ReviewRow? {
        let index = rows.firstIndex { $0.id == id } ?? -1
        return (rows.dropFirst(index + 1) + rows.prefix(max(index, 0))).first { left($0, in: filter) > 0 }
    }
}

/// What the list shows: the rows that match the choice in the Show menu, and
/// those that did when it was made. A finished row keeps its place, so
/// nothing moves while someone is working.
struct ReviewPage {
    let index: ReviewIndex
    let filter: ReviewFilter
    let all: [ReviewRow]
    let rows: [ReviewRow]
    /// How much there was to check, and how much of it is left.
    let total: Int
    let left: Int

    /// `listed` is how much was left in each row when it was first listed.
    init(all: [ReviewRow], index: ReviewIndex, filter: ReviewFilter, listed: [String: Int]) {
        self.index = index
        self.filter = filter
        self.all = all
        rows = all.filter { listed[$0.id] != nil || index.shows($0, in: filter) }
        total = rows.reduce(0) { $0 + max(listed[$1.id] ?? 0, index.left($1, in: filter)) }
        left = rows.reduce(0) { $0 + index.left($1, in: filter) }
    }

    func left(_ row: ReviewRow) -> Int { index.left(row, in: filter) }
    func next(after id: String?) -> ReviewRow? { index.next(after: id, in: rows, filter: filter) }

    /// The row to open on a slide: its first with something left, else its first.
    func first(onSlide slide: Int) -> ReviewRow? {
        let here = rows.filter { $0.slide == slide }
        return here.first { left($0) > 0 } ?? here.first
    }

    /// The first with something left after this slide, else the first of all.
    func next(afterSlide slide: Int) -> ReviewRow? {
        let open = rows.filter { left($0) > 0 }
        return open.first { $0.slide > slide } ?? open.first
    }

    /// `listed`, with what is in the list now.
    func noted(_ listed: [String: Int]) -> [String: Int] {
        rows.reduce(into: listed) { $0[$1.id] = max($0[$1.id] ?? 0, left($1)) }
    }
}
