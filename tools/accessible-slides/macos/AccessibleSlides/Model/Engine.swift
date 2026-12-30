// SPDX-License-Identifier: GPL-3.0-or-later
// Runs the shared TypeScript engine (Resources/engine.js) in JavaScriptCore.
// The same engine will power the Tauri version, so every check behaves the
// same on every platform. Everything happens on this Mac; nothing is sent
// anywhere.

import Foundation
import JavaScriptCore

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
            throw EngineError(code: "missing-engine", message: "EverySlide is missing its engine.js file. Run “npm run build:engine” and build again.")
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

    func captions(_ text: String) throws -> CaptionCheck {
        try call("captions", [text], as: CaptionCheck.self)
    }

    /// The deck's pictures or videos by package path.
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
