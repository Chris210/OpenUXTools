// SPDX-License-Identifier: GPL-3.0-or-later
// What is left for a person to check. Every screen counts from this one list,
// and it counts as the engine does (`Item.left`), so no two totals disagree:
// one for each picture, one for each slide title, and one for each other
// thing listed on a slide.
//
// Foundation only, so it can be tested without a Mac (macos/Tests).

import Foundation

extension Item {
    /// The mark that a person has checked this. A change that was kept and
    /// later taken back has another mark, so it asks to be looked at again.
    /// The engine reads the same marks (`sawFlag` in context.ts).
    var tick: String { status == .flag ? "\(id):flag" : id }
}

struct ReviewList {
    /// Pictures and titles that nobody has checked yet.
    let images: [ImageInfo]
    let titles: [Int]
    /// Everything else the engine lists for a person.
    let others: [Item]
    /// Things found that the profile in use does not list. Not in any total.
    let outside: [Item]
    /// The `images` with no alt text at all, not even a suggestion, and the others.
    let missing: [ImageInfo]
    let suggested: [ImageInfo]
    var missingAltText: Int { missing.count }
    /// True when the copy was made with the alt text check turned off and
    /// has pictures without alt text.
    let altTextIsOff: Bool

    /// Ticks and undone changes count at once. The engine's own list follows
    /// when the copy has been made again.
    init(images: [ImageInfo], titles: [String: TitleDecision], altText: [String: AltTextDecision], items: [Item],
         kept: Set<String> = [], undone: Set<String> = [], altTextOn: Bool = true, titlesOn: Bool = true) {
        func isClosed(_ id: String) -> Bool { undone.contains(id) || items.contains { $0.id == id && $0.status == .off } }
        func hasAnswer(_ image: ImageInfo) -> Bool {
            altText[image.key].map { $0.decorative || !$0.text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty } ?? false
        }
        let needed = images.filter(\.needsAltText)
        let slides = Set(needed.map(\.slide))
        let closed = Set(slides.filter { isClosed("alt-text:\($0)") })
        self.images = altTextOn ? needed.filter { !closed.contains($0.slide) && !(altText[$0.key]?.reviewed == true && hasAnswer($0)) } : []
        self.titles = titlesOn ? titles.filter { !$0.value.reviewed }.keys.compactMap { Int($0) }.filter { !isClosed("slide-titles:\($0)") }.sorted() : []
        others = items.filter { item in
            item.left > 0 && item.checkId != "slide-titles" && !(item.checkId == "alt-text" && slides.contains(item.slide))
                && !undone.contains(item.id) && !kept.contains(item.tick)
        }
        outside = items.filter { item in
            (item.status == .flag || item.status == .needsReview) && item.left == 0 && !undone.contains(item.id) && !kept.contains(item.tick)
        }
        missing = self.images.filter { !hasAnswer($0) }
        suggested = self.images.filter(hasAnswer)
        altTextIsOff = items.contains { $0.checkId == "alt-text" && $0.status == .off }
    }

    /// Alt text and titles the app wrote that no one has checked.
    var suggestions: Int { suggested.count + titles.count }
    var otherCount: Int { others.reduce(0) { $0 + $1.left } }
    var total: Int { images.count + titles.count + otherCount }

    /// The slide of each one. The whole deck's (slide 0) are listed with slide 1.
    var slides: [Int] {
        images.map(\.slide) + titles + others.flatMap { Array(repeating: max($0.slide, 1), count: $0.left) }
    }
    func count(onSlide slide: Int) -> Int { slides.filter { $0 == slide }.count }

    /// False while a picture has no alt text, or alt text or a title is
    /// unchecked. The app never says a copy is ready then.
    var isReady: Bool { images.isEmpty && titles.isEmpty && !altTextIsOff && !others.contains { $0.checkId == "alt-text" } }
}
