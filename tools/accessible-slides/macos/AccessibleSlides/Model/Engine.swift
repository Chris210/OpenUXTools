// SPDX-License-Identifier: GPL-3.0-or-later
// Runs the shared TypeScript engine (Resources/engine.js) in JavaScriptCore.
// The same engine will power the Tauri version, so every check behaves the
// same on every platform. Everything happens on this Mac; nothing is sent
// anywhere.

import Foundation
import JavaScriptCore

// MARK: - Types shared with the engine (see engine/src)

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
    /// False when Automatic mode leaves the change off (it adds a slide or changes brand colours).
    let automatic: Bool

    private enum CodingKeys: String, CodingKey {
        case id, standard, group, title, description, reference, behaviour, defaultOn, helps, automatic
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
        automatic = try c.decodeIfPresent(Bool.self, forKey: .automatic) ?? true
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

    /// The Harvard reference with an italic title and a working link.
    var reference: AttributedString {
        let options = AttributedString.MarkdownParsingOptions(interpretedSyntax: .inlineOnlyPreservingWhitespace)
        return (try? AttributedString(markdown: harvard ?? citation, options: options)) ?? AttributedString(citation)
    }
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

    init(font: String, minimumPointSize: Int, busySlideWords: Int, busySlideObjects: Int = 6, longSentenceWords: Int = 20, backgroundColour: String = SlideBackground.deckDefault.rawValue) {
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

/// One choice that decides which changes Automatic makes (engine/src/presets.ts).
struct Preset: Decodable, Identifiable {
    /// The numbers a preset brings. Those it leaves out stay as they are in Settings.
    struct Limits: Codable, Hashable {
        var minimumPointSize: Int?
        var longSentenceWords: Int?
        var readingLimit: String?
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

    static let recommended = "recommended"

    /// Review Each Change makes every accessibility change, as its other
    /// profiles do, because there a person sees each one.
    func isOnInReview(_ check: CheckDefinition, at level: WCAGLevel) -> Bool {
        check.standard == .wcag || on[level.rawValue]?.contains(check.id) ?? false
    }
}

/// The limits a preset put into the settings in Review Each Change, and the
/// settings as they were before it. The preset's numbers show in the fixes'
/// own controls, but they must not become the person's settings: Automatic
/// and the next profile use the person's own (`own`).
struct ReviewLimits: Codable {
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
        return value
    }

    static func load() -> ReviewLimits? {
        UserDefaults.standard.data(forKey: key).flatMap { try? JSONDecoder().decode(ReviewLimits.self, from: $0) }
    }
}

struct Catalogue: Decodable {
    /// The changes at each WCAG level. Wording and defaults can differ between levels.
    private let levels: [String: [CheckDefinition]]
    /// The level chosen in Settings.
    var level = WCAGLevel.aa
    /// Changes shown on Choose fixes and in fix profiles.
    var checks: [CheckDefinition] { checks(at: level) }
    /// Every change, including those set only in Settings (the background colour).
    private var allChecks: [CheckDefinition] { levels[level.rawValue] ?? [] }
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

    /// Changes controlled only from Settings, not switched on Choose fixes.
    static let settingsOnly: Set<String> = ["background-colour"]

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

    func checks(at level: WCAGLevel) -> [CheckDefinition] {
        (levels[level.rawValue] ?? []).filter { !Self.settingsOnly.contains($0.id) }
    }

    /// The presets offered in Review Each Change, whose own profiles already
    /// cover Recommended and Accessibility only.
    var reviewPresets: [Preset] { presets.filter { $0.id != Preset.recommended && $0.id != "accessibility" } }

    /// The preset for a need: for the same audience as now if it has one.
    func preset(need: String, audience: String) -> Preset? {
        let choices = presets.filter { $0.need == need }
        return choices.first { $0.audience == audience } ?? choices.first(where: \.first)
    }

    func check(_ id: String) -> CheckDefinition? { allChecks.first { $0.id == id } }
}

enum Severity: String, Codable { case fail, review, suggestion }
enum ItemStatus: String, Codable { case found, fixed, needsReview = "needs-review", flag, excluded, off }

struct Item: Codable, Identifiable, Hashable {
    let id: String
    let checkId: String
    let slide: Int
    let count: Int
    let severity: Severity
    let detail: String
    let status: ItemStatus
    let suggestion: String?
}

struct ImageInfo: Codable, Identifiable, Hashable {
    var id: String { key }
    let key: String
    let slide: Int
    let shapeId: Int
    let name: String
    let kind: String // picture, chart, diagram or video
    let mediaPath: String?
    let altText: String
    let decorative: Bool
    let needsAltText: Bool
    let chartTitle: String?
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
    let summary: Summary
}

struct AltTextDecision: Codable, Equatable {
    var text: String
    var decorative: Bool
    /// False while the text was written automatically and nobody has checked it.
    var reviewed: Bool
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

    private enum CodingKeys: String, CodingKey {
        // The engine sends the file as base64 text, which JSONDecoder reads into Data.
        case fileData = "fileBase64"
        case items, reportHtml, reportCsv, reading, counts, slidesAddedAtStart, commentedSlides, slideMap, slideParts
    }
}

struct EngineError: Error, LocalizedError, Codable {
    let code: String
    let message: String
    var errorDescription: String? { message }
}

// MARK: - The bridge

/// One JavaScriptCore context, used from one task at a time.
///
/// Callers pass whole decks and get whole decks back. Inside, the engine only
/// ever sees a deck whose pictures, video and sound are empty (DeckPackage):
/// JavaScriptCore runs out of memory on large decks otherwise.
actor Engine {
    /// Slide number, number of slides, the pass running, and how much of the
    /// whole run is done (0 to 1), for the progress bar.
    typealias ProgressHandler = @Sendable (Int, Int, String, Double) -> Void

    // The engine runs serially. Limit UI traffic during fast passes over large decks.
    private func installProgress(_ handler: ProgressHandler?) throws {
        guard let handler else { return }
        _ = try load()
        var last = Date.distantPast
        let callback: @convention(block) (Int32, Int32, String, Double) -> Void = { number, total, pass, done in
            let now = Date()
            guard now.timeIntervalSince(last) >= 0.08 else { return }
            last = now
            handler(Int(number), Int(total), pass, done.isFinite ? min(max(done, 0), 1) : 0)
        }
        context?.setObject(callback, forKeyedSubscript: "reportSlide" as NSString)
    }

    static let shared = Engine()

    private var context: JSContext?
    private var bridge: JSValue?

    /// What JavaScript last threw outside the engine's own error handling,
    /// such as running out of memory.
    private final class Thrown { var message: String? }
    private let thrown = Thrown()

    private func load() throws -> JSValue {
        if let bridge { return bridge }
        guard let url = Bundle.main.url(forResource: "engine", withExtension: "js"),
              let source = try? String(contentsOf: url, encoding: .utf8)
        else {
            throw EngineError(code: "missing-engine", message: "The app is missing its engine.js file. Run “npm run build:engine” and build again.")
        }
        guard let context = JSContext() else {
            throw EngineError(code: "internal", message: "JavaScriptCore could not start.")
        }
        context.exceptionHandler = { [thrown] _, exception in
            thrown.message = exception?.toString()
        }
        _ = context.evaluateScript(source, withSourceURL: url)
        if let loadError = thrown.message { throw EngineError(code: "internal", message: "The engine failed to load: \(loadError)") }
        guard let bridge = context.objectForKeyedSubscript("AccessibleSlidesEngine")?.objectForKeyedSubscript("bridge"),
              !bridge.isUndefined
        else {
            throw EngineError(code: "internal", message: "The engine did not start.")
        }
        self.context = context
        self.bridge = bridge
        return bridge
    }

    private struct Envelope<T: Decodable>: Decodable {
        let ok: Bool
        let value: T?
        let error: EngineError?
    }

    private func call<T: Decodable>(_ method: String, _ arguments: [Any], as type: T.Type) throws -> T {
        let bridge = try load()
        thrown.message = nil
        let returned = bridge.invokeMethod(method, withArguments: arguments)
        // Without this the text "undefined" would be read as the answer, and
        // the person told that the data is not in the correct format.
        if let message = thrown.message { throw EngineError(code: "internal", message: "The engine failed: \(message)") }
        guard let output = returned?.toString(),
              let data = output.data(using: .utf8)
        else {
            throw EngineError(code: "internal", message: "The engine returned nothing.")
        }
        let envelope = try JSONDecoder().decode(Envelope<T>.self, from: data)
        if let value = envelope.value, envelope.ok { return value }
        throw envelope.error ?? EngineError(code: "internal", message: "The engine failed.")
    }

    private func json<T: Encodable>(_ value: T) throws -> String {
        String(decoding: try JSONEncoder().encode(value), as: UTF8.self)
    }

    func catalogue() throws -> Catalogue {
        try call("catalogue", [], as: Catalogue.self)
    }

    /// The deck as sent to the engine: without the parts it never reads.
    private func engineText(_ file: Data) -> String {
        (DeckPackage(file)?.engineCopy() ?? file).base64EncodedString()
    }

    /// `output`, made by the engine, with the pictures, video and sound of
    /// `file` back in it. A deck that was sent whole comes back whole.
    private func restoringMedia(of file: Data, in output: Data) throws -> Data {
        guard let deck = DeckPackage(file), deck.engineCopy() != nil else { return output }
        guard let whole = deck.restoring(output) else {
            throw EngineError(code: "internal", message: String(localized: "The accessible copy could not be made."))
        }
        return whole
    }

    func analyse(_ file: Data, options: RunOptions, progress: ProgressHandler? = nil) throws -> AnalysisResult {
        try installProgress(progress)
        defer { context?.globalObject.deleteProperty("reportSlide") }
        return try call("analyse", [engineText(file), try json(options)], as: AnalysisResult.self)
    }

    /// `convertedFrom` is "pdf" when the deck was made from a PDF, so the
    /// report warns that its structure was guessed.
    /// A call cancelled while it waited for the engine is not started.
    func apply(_ file: Data, options: RunOptions, fileName: String, outputName: String, date: String, convertedFrom: String? = nil, progress: ProgressHandler? = nil) throws -> ApplyResult {
        try Task.checkCancellation()
        try installProgress(progress)
        defer { context?.globalObject.deleteProperty("reportSlide") }
        var names = ["fileName": fileName, "outputName": outputName, "date": date]
        if let convertedFrom { names["convertedFrom"] = convertedFrom }
        var result = try call("apply", [engineText(file), try json(options), try json(names)], as: ApplyResult.self)
        result.fileData = DeckFile.movedToDisk(try restoringMedia(of: file, in: result.fileData))
        return result
    }

    /// Which version of each preview deck the engine holds in memory.
    private var rememberedVersions: [String: String] = [:]

    /// A copy of the deck that holds only one slide (1-based), for previews.
    /// The deck is sent to the engine once per slot and version ('before' or
    /// 'after'), so moving between slides only costs the one-slide copy.
    func slide(_ file: Data, number: Int, slot: String, version: String) throws -> Data {
        if rememberedVersions[slot] != version {
            _ = try call("remember", [slot, version, engineText(file)], as: Bool.self)
            rememberedVersions[slot] = version
        }
        let encoded = try call("rememberedSlide", [slot, version, number], as: String.self)
        guard let data = Data(base64Encoded: encoded) else {
            throw EngineError(code: "internal", message: "The slide preview could not be read.")
        }
        return try restoringMedia(of: file, in: data)
    }

    /// The deck's pictures by package path, for alt text suggestions and thumbnails.
    func pictures(_ file: Data, paths: [String]) -> DeckPictures {
        let deck = DeckPackage(file)
        // PowerPoint stores pictures without compressing them again, so
        // nearly all are read straight from the file, one at a time, when
        // they are asked for. The engine unpacks the rest now.
        let packed = Set(paths).filter { deck?.isStored($0) != true }
        guard !packed.isEmpty else { return DeckPictures(deck: deck, unpacked: [:]) }
        let copy = deck?.engineCopy(keeping: packed) ?? file
        let encoded = (try? call("media", [copy.base64EncodedString(), try json(Array(packed))], as: [String: String].self)) ?? [:]
        return DeckPictures(deck: deck, unpacked: encoded.compactMapValues { Data(base64Encoded: $0) })
    }
}

/// The pictures of one deck. A photo-heavy lecture can hold hundreds of
/// megabytes of them, so each is read only when it is needed.
struct DeckPictures: Sendable {
    fileprivate let deck: DeckPackage?
    fileprivate let unpacked: [String: Data]

    func data(_ path: String?) -> Data? {
        guard let path else { return nil }
        return unpacked[path] ?? deck?.storedPart(path)
    }
}
