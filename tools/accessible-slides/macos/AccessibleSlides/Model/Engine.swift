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

struct CheckDefinition: Codable, Identifiable, Hashable {
    let id: String
    let standard: Standard
    let group: String
    let title: String
    let description: String
    let reference: String
    let behaviour: Behaviour
    let defaultOn: Bool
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

struct EngineSettings: Codable, Equatable {
    var font: String
    var minimumPointSize: Int
    var busySlideWords: Int

    static let defaults = EngineSettings(font: "Atkinson Hyperlegible Next", minimumPointSize: 24, busySlideWords: 40)
}

struct Catalogue: Codable {
    let checks: [CheckDefinition]
    let groups: [CheckGroup]
    let sources: [Source]
    let settings: EngineSettings

    func check(_ id: String) -> CheckDefinition? { checks.first { $0.id == id } }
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
    let fileBase64: String
    let items: [Item]
    let reportHtml: String
    let counts: ApplyCounts
    /// 1 when a "Slides to review" slide was added at the start of the deck.
    let slidesAddedAtStart: Int?
    /// Original slide numbers that were given a comment to review.
    let commentedSlides: [Int]?

    var fileData: Data? { Data(base64Encoded: fileBase64) }
}

struct EngineError: Error, LocalizedError, Codable {
    let code: String
    let message: String
    var errorDescription: String? { message }
}

// MARK: - The bridge

/// One JavaScriptCore context, used from one task at a time.
actor Engine {
    typealias ProgressHandler = @Sendable (Int, Int, String) -> Void

    // The engine runs serially. Limit UI traffic during fast passes over large decks.
    private func installProgress(_ handler: ProgressHandler?) throws {
        guard let handler else { return }
        _ = try load()
        var last = Date.distantPast
        let callback: @convention(block) (Int32, Int32, String) -> Void = { number, total, pass in
            let now = Date()
            guard now.timeIntervalSince(last) >= 0.08 else { return }
            last = now
            handler(Int(number), Int(total), pass)
        }
        context?.setObject(callback, forKeyedSubscript: "reportSlide" as NSString)
    }

    static let shared = Engine()

    private var context: JSContext?
    private var bridge: JSValue?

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
        var loadError: String?
        context.exceptionHandler = { _, exception in
            loadError = exception?.toString()
        }
        _ = context.evaluateScript(source, withSourceURL: url)
        if let loadError { throw EngineError(code: "internal", message: "The engine failed to load: \(loadError)") }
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
        guard let output = bridge.invokeMethod(method, withArguments: arguments)?.toString(),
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

    func analyse(_ file: Data, options: RunOptions, progress: ProgressHandler? = nil) throws -> AnalysisResult {
        try installProgress(progress)
        defer { context?.globalObject.deleteProperty("reportSlide") }
        return try call("analyse", [file.base64EncodedString(), try json(options)], as: AnalysisResult.self)
    }

    func apply(_ file: Data, options: RunOptions, fileName: String, outputName: String, date: String, progress: ProgressHandler? = nil) throws -> ApplyResult {
        try installProgress(progress)
        defer { context?.globalObject.deleteProperty("reportSlide") }
        let names = ["fileName": fileName, "outputName": outputName, "date": date]
        return try call("apply", [file.base64EncodedString(), try json(options), try json(names)], as: ApplyResult.self)
    }

    /// Which version of each preview deck the engine holds in memory.
    private var rememberedVersions: [String: String] = [:]

    /// A copy of the deck that holds only one slide (1-based), for previews.
    /// The deck is sent to the engine once per slot and version ('before' or
    /// 'after'), so moving between slides only costs the one-slide copy.
    func slide(_ file: Data, number: Int, slot: String, version: String) throws -> Data {
        if rememberedVersions[slot] != version {
            _ = try call("remember", [slot, version, file.base64EncodedString()], as: Bool.self)
            rememberedVersions[slot] = version
        }
        let encoded = try call("rememberedSlide", [slot, version, number], as: String.self)
        guard let data = Data(base64Encoded: encoded) else {
            throw EngineError(code: "internal", message: "The slide preview could not be read.")
        }
        return data
    }

    /// Image bytes by package path, for alt text suggestions and thumbnails.
    func media(_ file: Data, paths: [String]) throws -> [String: Data] {
        let encoded = try call("media", [file.base64EncodedString(), try json(paths)], as: [String: String].self)
        return encoded.compactMapValues { Data(base64Encoded: $0) }
    }
}
