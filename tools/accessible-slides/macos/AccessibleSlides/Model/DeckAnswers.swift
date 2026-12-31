// SPDX-License-Identifier: GPL-3.0-or-later
// Everything a person decides about a deck, so that Edit > Undo and Redo can
// put one decision back (see `AppModel.undoable`).
//
// Foundation only, so it can be tested without a Mac (macos/Tests).

import Foundation

struct DeckAnswers: Codable {
    /// Changes undone and kept in Preview, by item id.
    var undone: Set<String> = []
    var kept: Set<String> = []
    var altText: [String: AltTextDecision] = [:]
    var titles: [String: TitleDecision] = [:]
    var captions: [String: CaptionDecision] = [:]
    /// The reading order chosen for a slide, by slide number.
    var readingOrder: [String: [String]] = [:]
    /// Objects the person does not want read out, by slide number.
    var readingSkipped: [String: [String]] = [:]
    /// Plain-English wording to use, by slide number, then the paragraph as written.
    var newWording: [String: [String: String]] = [:]
    /// Bigger changes the person chose, by item id, and the table headings they wrote.
    var offers: Set<String> = []
    var headings: [String: String] = [:]
    /// Speaking prompts the person rewrote, by slide number.
    var speakingPrompts: [String: String] = [:]
    /// The switches on Choose fixes, and the numbers and menus beside them.
    var enabled: [String: Bool] = [:]
    var settings: EngineSettings = .defaults
    var limits: ReviewLimits?
    /// The profiles they came from.
    var profiles: [ProfileChoice] = []

    /// What `SavedAnswers` keeps: not the switches and settings, which are
    /// remembered for every deck.
    private enum CodingKeys: CodingKey { case undone, kept, altText, titles, captions, readingOrder, readingSkipped, newWording, speakingPrompts, offers, headings }

    /// Puts back what one step changed, from `after` to `before`, and nothing
    /// else: suggestions still being written may have arrived since, and
    /// undoing something else must not take them away.
    mutating func putBack(_ before: DeckAnswers, from after: DeckAnswers) {
        Self.putBack(&undone, before.undone, after.undone)
        Self.putBack(&kept, before.kept, after.kept)
        Self.putBack(&altText, before.altText, after.altText)
        Self.putBack(&titles, before.titles, after.titles)
        Self.putBack(&captions, before.captions, after.captions)
        Self.putBack(&readingOrder, before.readingOrder, after.readingOrder)
        Self.putBack(&readingSkipped, before.readingSkipped, after.readingSkipped)
        Self.putBack(&newWording, before.newWording, after.newWording)
        Self.putBack(&offers, before.offers, after.offers)
        Self.putBack(&headings, before.headings, after.headings)
        Self.putBack(&speakingPrompts, before.speakingPrompts, after.speakingPrompts)
        Self.putBack(&enabled, before.enabled, after.enabled)
        if before.limits != after.limits { limits = before.limits }
        if before.profiles != after.profiles { profiles = before.profiles }
        func setting<Value: Equatable>(_ path: WritableKeyPath<EngineSettings, Value>) {
            if before.settings[keyPath: path] != after.settings[keyPath: path] { settings[keyPath: path] = before.settings[keyPath: path] }
        }
        // Not the WCAG level: that is set in Settings, not for one deck.
        setting(\.font)
        setting(\.minimumPointSize)
        setting(\.busySlideWords)
        setting(\.busySlideObjects)
        setting(\.longSentenceWords)
        setting(\.backgroundColour)
        setting(\.readingLimit)
    }

    /// True when a step changed nothing, so there is nothing to undo.
    func isSame(as other: DeckAnswers) -> Bool {
        undone == other.undone && kept == other.kept && altText == other.altText && titles == other.titles && captions == other.captions
            && readingOrder == other.readingOrder && readingSkipped == other.readingSkipped && newWording == other.newWording && speakingPrompts == other.speakingPrompts && offers == other.offers && headings == other.headings && enabled == other.enabled && settings == other.settings && limits == other.limits && profiles == other.profiles
    }

    private static func putBack(_ now: inout Set<String>, _ before: Set<String>, _ after: Set<String>) {
        now.subtract(after.subtracting(before))
        now.formUnion(before.subtracting(after))
    }

    private static func putBack<Value: Equatable>(_ now: inout [String: Value], _ before: [String: Value], _ after: [String: Value]) {
        for key in Set(before.keys).union(after.keys) where before[key] != after[key] { now[key] = before[key] }
    }
}

extension DeckAnswers {
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        self.init()
        undone = try c.decode(Set<String>.self, forKey: .undone)
        kept = try c.decode(Set<String>.self, forKey: .kept)
        altText = try c.decode([String: AltTextDecision].self, forKey: .altText)
        titles = try c.decode([String: TitleDecision].self, forKey: .titles)
        // Answers kept by an earlier version have none.
        captions = try c.decodeIfPresent([String: CaptionDecision].self, forKey: .captions) ?? [:]
        readingOrder = try c.decode([String: [String]].self, forKey: .readingOrder)
        readingSkipped = try c.decodeIfPresent([String: [String]].self, forKey: .readingSkipped) ?? [:]
        newWording = try c.decode([String: [String: String]].self, forKey: .newWording)
        offers = try c.decodeIfPresent(Set<String>.self, forKey: .offers) ?? []
        headings = try c.decodeIfPresent([String: String].self, forKey: .headings) ?? [:]
        speakingPrompts = try c.decodeIfPresent([String: String].self, forKey: .speakingPrompts) ?? [:]
    }
}

extension RunOptions {
    /// Makes the copy with these answers. The switches and settings are set apart, as each profile has its own.
    mutating func use(_ answers: DeckAnswers) {
        func some<Value: Collection>(_ value: Value) -> Value? { value.isEmpty ? nil : value }
        excluded = Array(answers.undone)
        reviewed = Array(answers.kept)
        altText = answers.altText
        titles = answers.titles
        captions = some(answers.captions)
        readingOrder = some(answers.readingOrder)
        readingSkipped = some(answers.readingSkipped)
        newWording = some(answers.newWording)
        offers = some(Array(answers.offers))
        headings = some(answers.headings)
        speakingPrompts = some(answers.speakingPrompts)
    }
}
