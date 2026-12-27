// SPDX-License-Identifier: GPL-3.0-or-later
// How many more slides the copy has than the deck, and why: text that ran
// over goes on to a new slide, and up to two slides are added at the start.
//
// Foundation only, so it can be tested without a Mac (macos/Tests).

import Foundation

extension ApplyResult {
    /// The original slide with the most changes, or the first one.
    var mostChangedSlide: Int {
        var changes: [Int: Int] = [:]
        for item in items where item.slide > 0 { changes[item.slide, default: 0] += item.changed }
        return changes.max { ($0.value, -$0.key) < ($1.value, -$1.key) }?.key ?? 1
    }
}

struct SlideGrowth: Equatable {
    let before: Int
    /// Slides added at the start, such as "Slides to review".
    let atStart: Int
    /// The original slides whose text goes on to new slides.
    let splitSlides: [Int]
    /// The new slides that carry their text on.
    let continued: Int
    var after: Int { before + atStart + continued }

    /// Nil when the copy has as many slides as the deck.
    init?(_ result: ApplyResult) {
        let parts = result.slideParts ?? []
        before = parts.count
        atStart = result.slidesAddedAtStart ?? 0
        splitSlides = parts.indices.filter { parts[$0] > 1 }.map { $0 + 1 }
        continued = parts.reduce(0) { $0 + max($1, 1) - 1 }
        if before == 0 || atStart + continued == 0 { return nil }
    }

    /// Whole sentences, so each language can word them its own way.
    var sentence: String {
        var sentences = [String(localized: "The copy has more slides than your presentation: \(after) instead of \(before).")]
        if continued > 0 { sentences.append(String(localized: "Slides that continue text that ran over: \(continued).")) }
        if atStart > 0 { sentences.append(String(localized: "Slides added at the start: \(atStart).")) }
        return sentences.joined(separator: " ")
    }
}
