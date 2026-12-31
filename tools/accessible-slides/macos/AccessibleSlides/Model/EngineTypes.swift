// SPDX-License-Identifier: GPL-3.0-or-later
// What the app and the engine say to each other, written out in Swift. The
// engine's own versions are in engine/src: catalogue.ts, presets.ts,
// context.ts and index.ts. macos/Tests/EngineTypesTests.swift compares the
// two, so a change to one that the other lacks fails the tests.
//
// Foundation only, so it can be tested without a Mac (macos/Tests).

import Foundation

enum Behaviour: String, Codable { case auto, review, flag }
enum Standard: String, Codable { case wcag, neurodivergent }

/// Who a neurodivergent-friendly change mainly helps ("Helps: …" in Choose fixes).
enum Helps: String, Codable, Hashable {
    case autistic, dyslexic, adhd

    var label: String {
        switch self {
        case .autistic: String(localized: "Autistic")
        case .dyslexic: String(localized: "Dyslexic")
        case .adhd: String(localized: "ADHD")
        }
    }
}

struct CheckDefinition: Codable, Identifiable, Hashable {
    let id: String
    let standard: Standard
    let group: String
    let title: String
    let description: String
    let reference: String
    let behaviour: Behaviour
    let defaultOn: Bool
    /// Who the change mainly helps. Empty for accessibility checks, which help everyone.
    let helps: [Helps]

    private enum CodingKeys: String, CodingKey {
        case id, standard, group, title, description, reference, behaviour, defaultOn, helps
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decode(String.self, forKey: .id)
        standard = try c.decode(Standard.self, forKey: .standard)
        group = try c.decode(String.self, forKey: .group)
        title = try c.decode(String.self, forKey: .title)
        description = try c.decode(String.self, forKey: .description)
        reference = try c.decode(String.self, forKey: .reference)
        behaviour = try c.decode(Behaviour.self, forKey: .behaviour)
        defaultOn = try c.decode(Bool.self, forKey: .defaultOn)
        // Tags the app does not know yet are skipped rather than failing.
        let raw = try c.decodeIfPresent([String].self, forKey: .helps) ?? []
        helps = raw.compactMap(Helps.init(rawValue:))
    }
}

struct CheckGroup: Codable, Hashable {
    let standard: Standard
    let name: String
    let note: String
}

struct Source: Codable, Hashable, Identifiable {
    let id: String
    let citation: String
    let url: String
    /// Harvard reference in Markdown: *italic* title, [url](url) link.
    let harvard: String?
}

/// The WCAG 2.2 level a deck is checked against. AA includes A, and AAA includes both.
enum WCAGLevel: String, Codable, CaseIterable { case a = "A", aa = "AA", aaa = "AAA" }

struct EngineSettings: Codable, Equatable {
    var font: String
    var minimumPointSize: Int
    var busySlideWords: Int
    var busySlideObjects: Int
    var longSentenceWords: Int
    /// The background colour every slide gets (`SlideBackground` raw value); "default" keeps the deck's own.
    var backgroundColour: String
    var wcagLevel = WCAGLevel.aa
    /// How hard a slide may be before Reading level lists it, at A and AA: years of schooling, or an `IELTSLimit` id. AAA always uses nine years.
    var readingLimit = "9"
    /// From the lowest limit a preset sets (primary school) to postgraduate study.
    static let readingYears = 6...18
    static let sentenceWords = 10...40

    init(font: String, minimumPointSize: Int, busySlideWords: Int, busySlideObjects: Int = 6, longSentenceWords: Int = 20, backgroundColour: String = "default") {
        self.font = font
        self.minimumPointSize = minimumPointSize
        self.busySlideWords = busySlideWords
        self.busySlideObjects = busySlideObjects
        self.longSentenceWords = longSentenceWords
        self.backgroundColour = backgroundColour
    }

    /// Settings saved by earlier versions lack the newer values; those take
    /// their defaults, so the person's font and sizes are kept.
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        let d = Self.defaults
        font = try c.decodeIfPresent(String.self, forKey: .font) ?? d.font
        minimumPointSize = try c.decodeIfPresent(Int.self, forKey: .minimumPointSize) ?? d.minimumPointSize
        busySlideWords = try c.decodeIfPresent(Int.self, forKey: .busySlideWords) ?? d.busySlideWords
        busySlideObjects = try c.decodeIfPresent(Int.self, forKey: .busySlideObjects) ?? d.busySlideObjects
        longSentenceWords = try c.decodeIfPresent(Int.self, forKey: .longSentenceWords) ?? d.longSentenceWords
        backgroundColour = try c.decodeIfPresent(String.self, forKey: .backgroundColour) ?? d.backgroundColour
        readingLimit = try c.decodeIfPresent(String.self, forKey: .readingLimit) ?? d.readingLimit
        // A level this version does not know must not lose the other settings.
        wcagLevel = (try? c.decodeIfPresent(WCAGLevel.self, forKey: .wcagLevel)) ?? d.wcagLevel
    }

    /// The same settings, with each number inside the range its control
    /// allows. A profile file can hold anything.
    var withinLimits: EngineSettings {
        var value = self
        value.minimumPointSize = min(max(minimumPointSize, 18), 40)
        value.busySlideWords = min(max(busySlideWords, 20), 150)
        value.busySlideObjects = min(max(busySlideObjects, 3), 20)
        value.longSentenceWords = min(max(longSentenceWords, Self.sentenceWords.lowerBound), Self.sentenceWords.upperBound)
        if let years = Int(readingLimit) {
            value.readingLimit = String(min(max(years, Self.readingYears.lowerBound), Self.readingYears.upperBound))
        } else if !IELTSLimit.ids.contains(readingLimit) {
            value.readingLimit = Self.defaults.readingLimit
        }
        return value
    }

    /// These settings with a preset's limits. The text size is a minimum, so a
    /// larger one of the person's own wins.
    func applying(_ limits: Preset.Limits) -> EngineSettings {
        var value = self
        value.minimumPointSize = max(minimumPointSize, limits.minimumPointSize ?? 0)
        value.longSentenceWords = limits.longSentenceWords ?? longSentenceWords
        value.readingLimit = limits.readingLimit ?? readingLimit
        value.backgroundColour = limits.backgroundColour ?? backgroundColour
        return value
    }

    static let defaults = EngineSettings(font: "Atkinson Hyperlegible Next", minimumPointSize: 24, busySlideWords: 40, busySlideObjects: 6, longSentenceWords: 20)
}

/// An IELTS band offered as a reading level limit. The engine's IELTS_LIMITS
/// says where the years come from and why they are only a rough guide.
struct IELTSLimit: Codable, Hashable, Identifiable {
    let id: String
    let bands: String
    let cefr: String
    let years: Double

    /// For checking a profile file, which can hold anything.
    static let ids: Set<String> = ["ielts-b1", "ielts-b2", "ielts-c1", "ielts-c2"]
}

/// One choice that decides which changes are made (engine/src/presets.ts).
struct Preset: Codable, Identifiable {
    /// The numbers and background colour a preset brings. Those it leaves out stay as they are in Settings.
    struct Limits: Codable, Hashable {
        var minimumPointSize: Int?
        var longSentenceWords: Int?
        var readingLimit: String?
        var backgroundColour: String?
    }

    let id: String
    /// Who it was put together for, such as "Dyslexia".
    let need: String
    /// Where the deck will be used, such as "University". Often empty.
    let audience: String
    /// The one to start with when its need is chosen.
    let first: Bool
    let description: String
    let note: String
    let settings: Limits
    /// The ids of the changes it makes, at each WCAG level.
    let on: [String: Set<String>]
    /// The changes that belong to the need itself, which the app asks a person to check.
    let lists: Set<String>

    static let recommended = "recommended"
    static let accessibility = "accessibility"

    /// Every accessibility change is made too, as in the other built-in profiles.
    func isOn(_ check: CheckDefinition, at level: WCAGLevel) -> Bool {
        check.standard == .wcag || on[level.rawValue]?.contains(check.id) ?? false
    }
}

/// The limits a preset put into the settings in Review Each Change, and the
/// settings as they were before it. The preset's numbers show in the fixes'
/// own controls, but they must not become the person's settings: Automatic
/// and the next profile use the person's own (`own`).
struct ReviewLimits: Codable, Equatable {
    static let key = "reviewLimits"
    var before: EngineSettings
    let limits: Preset.Limits

    /// The person's own settings. A number changed since the preset was
    /// chosen is theirs, so it stays.
    func own(_ now: EngineSettings) -> EngineSettings {
        let preset = before.applying(limits)
        var value = now
        if now.minimumPointSize == preset.minimumPointSize { value.minimumPointSize = before.minimumPointSize }
        if now.longSentenceWords == preset.longSentenceWords { value.longSentenceWords = before.longSentenceWords }
        if now.readingLimit == preset.readingLimit { value.readingLimit = before.readingLimit }
        if now.backgroundColour == preset.backgroundColour { value.backgroundColour = before.backgroundColour }
        return value
    }

    static func load() -> ReviewLimits? {
        UserDefaults.standard.data(forKey: key).flatMap { try? JSONDecoder().decode(ReviewLimits.self, from: $0) }
    }
}

struct Catalogue: Codable {
    /// The changes at each WCAG level. Wording and defaults can differ between levels.
    private let levels: [String: [CheckDefinition]]
    /// The level chosen in Settings.
    var level = WCAGLevel.aa
    /// Changes shown on Choose fixes and in fix profiles.
    var checks: [CheckDefinition] { checks(at: level) }
    let groups: [CheckGroup]
    let sources: [Source]
    let settings: EngineSettings
    /// The fonts offered in Settings and on Choose fixes, from the engine's
    /// FONT_CHOICES. Text already in one of them is left as it is, so the
    /// menus and that rule always use the same list.
    let fonts: [String]?
    let ieltsLimits: [IELTSLimit]
    /// In menu order. The first is the one Automatic starts with.
    let presets: [Preset]

    private enum CodingKeys: String, CodingKey { case levels, groups, sources, settings, fonts, ieltsLimits, presets }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        levels = try c.decode([String: [CheckDefinition]].self, forKey: .levels)
        groups = try c.decode([CheckGroup].self, forKey: .groups)
        sources = try c.decode([Source].self, forKey: .sources)
        settings = try c.decode(EngineSettings.self, forKey: .settings)
        fonts = try c.decodeIfPresent([String].self, forKey: .fonts)
        ieltsLimits = try c.decodeIfPresent([IELTSLimit].self, forKey: .ieltsLimits) ?? []
        presets = try c.decodeIfPresent([Preset].self, forKey: .presets) ?? []
    }

    func checks(at level: WCAGLevel) -> [CheckDefinition] { levels[level.rawValue] ?? [] }

    /// The presets that Review Each Change has no profile of its own for: its
    /// own cover Anyone and Accessibility only (see `ProfileChoice`).
    var reviewPresets: [Preset] { presets.filter { $0.id != Preset.recommended && $0.id != Preset.accessibility } }

    /// The preset for a need: for the same audience as now if it has one.
    func preset(need: String, audience: String) -> Preset? {
        let choices = presets.filter { $0.need == need }
        return choices.first { $0.audience == audience } ?? choices.first(where: \.first)
    }

    func check(_ id: String) -> CheckDefinition? { checks.first { $0.id == id } }
}

enum Severity: String, Codable { case fail, review, suggestion }
enum ItemStatus: String, Codable { case found, fixed, needsReview = "needs-review", flag, excluded, off }

struct Item: Codable, Identifiable, Hashable {
    let id: String
    let checkId: String
    let slide: Int
    let count: Int
    /// How many changes were made here.
    let changed: Int
    /// How many are left for a person to check (see `ReviewList`).
    let left: Int
    let severity: Severity
    let detail: String
    let status: ItemStatus
    let suggestion: String?
    /// A bigger change made here only when a person chooses it.
    var offer: Offer? = nil
}

/// A plain panel behind words, or a merged cell's label written in each row.
enum Offer: String, Codable { case panel, `repeat` }

/// A picture as a few coloured squares, by rows from the top left: red, green,
/// blue and how solid it is, a byte each.
struct PictureColours: Codable {
    let width: Int
    let height: Int
    /// Written as base64 text, as the engine reads it.
    let rgba: Data
}

/// A column with no name in a first row that may hold headings.
struct TableHeading: Codable, Hashable {
    /// The slide, the table on it from 0, and the column.
    let key: String
    let slide: Int
    /// From 1.
    let column: Int
    /// What is in the column.
    let values: [String]
    /// The headings beside it.
    let others: [String]
    /// Which table on the slide, from 1.
    var table: Int { (key.split(separator: ":").dropFirst().first.flatMap { Int($0) } ?? 0) + 1 }
}

struct ImageInfo: Codable, Identifiable, Hashable {
    var id: String { key }
    let key: String
    let slide: Int
    let shapeId: Int
    let name: String
    let kind: String // picture, chart, diagram, video or equation
    let mediaPath: String?
    let altText: String
    let decorative: Bool
    let needsAltText: Bool
    let chartTitle: String?
    /// The video file, for a video in the deck with no captions yet.
    var videoPath: String? = nil
    /// A draft the engine worked out from a chart's data or an equation.
    var suggestion: String? = nil
}

struct TitleSuggestion: Codable, Hashable {
    let slide: Int
    let current: String
    let suggestion: String
}

struct Summary: Codable, Hashable {
    let wcagFail: Int
    let wcagReview: Int
    let neurodivergent: Int
    let autoFixable: Int
    let slidesWithIssues: Int
}

struct SlideText: Codable, Hashable {
    let slide: Int
    /// The slide's title as written, empty when it has none.
    var title: String? = nil
    /// The language the deck gives the slide's text (its own tags, then the
    /// deck's, then the default text style). Empty when unknown or mixed.
    var lang: String? = nil
    let paragraphs: [String]
}

struct AnalysisResult: Codable {
    let slideCount: Int
    let items: [Item]
    let images: [ImageInfo]
    let titles: [TitleSuggestion]
    /// Each slide's paragraphs, for on-device suggestions and language detection.
    let slides: [SlideText]?
    let headings: [TableHeading]
    /// The pictures behind text, by package path, whose colours the engine asks for.
    let backdrops: [String]
    let summary: Summary
}

struct AltTextDecision: Codable, Equatable {
    var text: String
    var decorative: Bool
    /// False while the text was written automatically and nobody has checked it.
    var reviewed: Bool
}

struct CaptionDecision: Codable, Equatable {
    /// WebVTT or SRT.
    var text: String
    /// The language spoken, such as en-GB. Empty uses the slide's.
    var lang: String
    var reviewed: Bool
}

/// What the engine makes of captions (see `readCaptions` in engine/src/captions.ts).
struct CaptionCheck: Codable, Equatable {
    let count: Int
    /// The first line that can't be used, from 1.
    let problem: Int?
}

struct TitleDecision: Codable, Equatable {
    var text: String
    var reviewed: Bool
}

struct RunOptions: Codable {
    var enabled: [String: Bool]
    var settings: EngineSettings
    var excluded: [String]
    var reviewed: [String]
    var altText: [String: AltTextDecision]
    var titles: [String: TitleDecision]
    /// Date and time written on comments left on slides.
    var commentDate: String?
    /// Language detected from each slide's text (Natural Language), by slide number.
    var languageHints: [String: String]? = nil
    /// The words Vision reads in each picture, by package path, to find pictures of text.
    var pictureText: [String: String]? = nil
    /// True for the windowless run (Shortcuts, Siri, Quick Actions), where no one
    /// checks the copy before it is saved. The engine then leaves unchecked alt
    /// text and slide titles as comments on their slides instead of writing them.
    var suggestAsComments: Bool? = nil
    /// The reading order chosen in Preview, by slide number: `ReadingItem` keys.
    var readingOrder: [String: [String]]? = nil
    /// Objects not to be read out, by slide number: `ReadingItem` keys.
    var readingSkipped: [String: [String]]? = nil
    /// The checks whose findings a person is asked about. Nil for all of them.
    var listed: [String]? = nil
    /// Plain-English wording to use, by slide number: each paragraph as written, and its new words.
    var newWording: [String: [String: String]]? = nil
    /// Captions for videos in the deck, by `ImageInfo.key`.
    var captions: [String: CaptionDecision]? = nil
    /// The colours of `AnalysisResult.backdrops`, by package path.
    var pictureColours: [String: PictureColours]? = nil
    /// The items whose `offer` the person took up, by id.
    var offers: [String]? = nil
    /// Headings the person wrote, by `TableHeading.key`.
    var headings: [String: String]? = nil
    /// Speaking prompts a person rewrote, by slide number, one on each line.
    var speakingPrompts: [String: String]? = nil

    /// A time in the form PowerPoint uses for comment dates.
    static func commentDate(_ date: Date) -> String {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = "yyyy-MM-dd'T'HH:mm:ss.SSS"
        return formatter.string(from: date)
    }
}

/// One object that a screen reader finds on a slide (see engine/src/reading.ts).
struct ReadingItem: Codable, Hashable {
    let key: String
    let kind: String
    let name: String
    let text: String
    /// No description, so only its presence can be announced.
    let missing: Bool
    /// Marked as decorative.
    let skipped: Bool
}

/// Where an item can be seen on a slide of the copy (see engine/src/areas.ts).
/// Shares of the slide, 0 to 1. `part` is the slide it is on when the slide was split, from 0.
struct SlideArea: Codable, Hashable {
    let part: Int
    let x: Double
    let y: Double
    let w: Double
    let h: Double
}

struct ApplyCounts: Codable, Hashable {
    let changesApplied: Int
    let altTextConfirmed: Int
    let titlesConfirmed: Int
    let needsReview: Int
    let turnedOff: Int
    let slidesChanged: Int
}

struct ApplyResult: Codable {
    /// The accessible copy, with the original pictures, video and sound in it.
    var fileData: Data
    let items: [Item]
    let reportHtml: String
    let reportCsv: String
    /// What is read on each original slide, in order: one list for each slide it became.
    let reading: [[[ReadingItem]]]?
    let counts: ApplyCounts
    /// 1 when a "Slides to review" slide was added at the start of the deck.
    let slidesAddedAtStart: Int?
    /// Original slide numbers that were given a comment to review.
    let commentedSlides: [Int]?
    /// For each original slide (index 0 = slide 1), its slide number in the copy.
    let slideMap: [Int]?
    /// For each original slide, how many slides it became. More than 1 when
    /// text that would have run below the slide was moved onto new slides.
    let slideParts: [Int]?
    /// Where each item, by its id, and each picture, by its key, can be seen.
    /// Empty when its place is not known. No entry when it cannot be seen.
    let areas: [String: [SlideArea]]?

    private enum CodingKeys: String, CodingKey {
        // The engine sends the file as base64 text, which JSONDecoder reads into Data.
        case fileData = "fileBase64"
        case items, reportHtml, reportCsv, reading, counts, slidesAddedAtStart, commentedSlides, slideMap, slideParts, areas
    }
}

struct EngineError: Error, LocalizedError, Codable {
    let code: String
    let message: String
    var errorDescription: String? { message }
}
