// SPDX-License-Identifier: GPL-3.0-or-later
// Checks Preview's one list: its order, its choices, which row comes next,
// and that it adds up to the same total as every other screen.
// Run with macos/Tests/run.sh.

import Foundation

var failures = 0
func check(_ passed: Bool, _ what: String) {
    print(passed ? "ok: \(what)" : "FAILED: \(what)")
    if !passed { failures += 1 }
}
let samples = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
func sample<T: Decodable>(_ type: T.Type, _ name: String) throws -> T {
    try JSONDecoder().decode(type, from: Data(contentsOf: samples.appendingPathComponent("\(name).json")))
}
struct Answers: Decodable {
    var altText: [String: AltTextDecision]
    var titles: [String: TitleDecision]
    var reviewed: [String]
    var excluded: [String]
}

let analysis = try sample(AnalysisResult.self, "analysis")
let checks = try sample(Catalogue.self, "catalogue").checks.map(\.id)
let wording = [PlainEnglishSuggestion(slide: 2, original: "a", suggestion: "b")]

for name in ["unchecked", "partly", "checked", "ticked"] {
    let answers = try sample(Answers.self, "\(name)-answers"), items = try sample(ApplyResult.self, "\(name)-result").items
    let review = ReviewList(images: analysis.images, titles: answers.titles, altText: answers.altText, items: items,
                            kept: Set(answers.reviewed), undone: Set(answers.excluded))
    let rows = ReviewRow.all(images: analysis.images, titles: answers.titles.keys.compactMap { Int($0) }, items: items,
                             undone: Set(answers.excluded), wording: wording, checks: checks)
    let index = ReviewIndex(review)
    check(Set(rows.map(\.id)).count == rows.count, "\(name): no row is listed twice")
    check(rows.map(\.slide) == rows.map(\.slide).sorted(), "\(name): the rows are in slide order")
    for filter in ReviewFilter.allCases {
        let shown = rows.filter { index.shows($0, in: filter) }
        let weight = filter == .all || filter == .wording ? shown.count : shown.reduce(0) { $0 + index.left($1, in: filter) }
        check(weight == index.count(of: filter, in: rows), "\(name): \(filter) adds up to \(index.count(of: filter, in: rows))")
    }
    let all = rows.filter { index.shows($0, in: .all) }
    check(all.reduce(0) { $0 + index.left($1, in: .all) } == review.total, "\(name): all changes have the same total left, \(review.total)")

    // Going from row to row meets each one that is left, once, then goes round.
    let todo = all.filter { index.left($0, in: .all) > 0 }
    var met: [String] = [], id: String?
    for _ in todo { id = index.next(after: id, in: all, filter: .all)?.id; met.append(id ?? "none") }
    check(met == todo.map(\.id), "\(name): next goes through what is left in order")
    if let last = todo.last, todo.count > 1 { check(index.next(after: last.id, in: all, filter: .all)?.id == todo[0].id, "\(name): after the last it goes back to the first") }
    if todo.count == 1 { check(index.next(after: todo[0].id, in: all, filter: .all) == nil, "\(name): the last one left has no next") }
}

// Within a slide: pictures, title, then the checks in catalogue order.
let answers = try sample(Answers.self, "unchecked-answers"), items = try sample(ApplyResult.self, "unchecked-result").items
func list(undone: Set<String> = [], altTextOn: Bool = true) -> [ReviewRow] {
    ReviewRow.all(images: analysis.images, titles: answers.titles.keys.compactMap { Int($0) }, items: items, undone: undone, wording: [], checks: checks, altTextOn: altTextOn)
}
for (slide, rows) in Dictionary(grouping: list(), by: \.slide) {
    let kinds = rows.map { row -> Int in
        switch row {
        case .image: -2
        case .title: -1
        case .item(let item): item.slide == 0 ? 0 : 1 + (checks.firstIndex(of: item.checkId) ?? checks.count)
        case .wording: .max
        }
    }
    check(kinds == kinds.sorted(), "slide \(slide): pictures, title, then the other checks")
}
let image = analysis.images.first(where: \.needsAltText)!
let group = "alt-text:\(image.slide)"
check(!list().contains { $0.id == group }, "pictures are listed one by one, not again as a group")
let undone = list(undone: [group])
check(undone.contains { $0.id == group } && !undone.contains { $0.id == image.key }, "undone alt text is one row, so it can be redone")
check(!list(altTextOn: false).contains { if case .image = $0 { true } else { false } }, "no pictures when alt text is turned off")

// A finished row keeps its place and its share of the total.
let before = ReviewPage(all: list(), index: ReviewIndex(ReviewList(images: analysis.images, titles: answers.titles, altText: answers.altText, items: items)), filter: .everything, listed: [:])
let listed = before.noted([:]), done = before.rows.first { if case .item = $0 { before.left($0) > 0 } else { false } }!
guard case .item(let kept) = done else { fatalError() }
let after = ReviewPage(all: list(), index: ReviewIndex(ReviewList(images: analysis.images, titles: answers.titles, altText: answers.altText, items: items, kept: [kept.tick])), filter: .everything, listed: listed)
check(before.total == before.left && before.left == before.index.review.total, "nothing is checked at first")
check(after.rows.map(\.id) == before.rows.map(\.id) && after.total == before.total, "a checked row stays in the list")
check(after.left == before.left - kept.left && after.left(done) == 0, "and counts as checked")
check(ReviewPage(all: list(), index: after.index, filter: .everything, listed: [:]).rows.contains { $0.id == done.id } == false, "until the list starts again")
check(before.first(onSlide: before.rows[0].slide)?.id == before.rows[0].id && before.first(onSlide: 999) == nil, "each slide opens on its first row")
check(before.next(afterSlide: 999)?.id == before.rows[0].id && before.next(afterSlide: 0)?.id == before.rows[0].id, "from a slide with none, next goes to a later slide or round to the first")

if failures > 0 { exit(1) }
