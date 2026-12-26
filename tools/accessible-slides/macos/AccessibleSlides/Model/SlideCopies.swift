// SPDX-License-Identifier: GPL-3.0-or-later
// The one-slide copies of a deck that Quick Look shows in Before and After.
// Each is made once, reused, and deleted when its deck is out of date.
//
// Foundation only, so it can be tested without a Mac (macos/Tests).

import Foundation

/// One version of a deck: the original ("before") or the accessible copy
/// ("after"). A new version is made whenever the contents change.
struct DeckVersion: Equatable, Sendable {
    let slot: String
    let version = UUID().uuidString
    let data: Data

    // The version stands for the contents, which can be very large.
    static func == (a: DeckVersion, b: DeckVersion) -> Bool { a.version == b.version }
}

@MainActor
final class SlideCopies {
    typealias Maker = @Sendable (_ deck: DeckVersion, _ number: Int) async throws -> Data

    private let folder: URL
    private let make: Maker
    private var copies: [String: [Int: Task<URL, Error>]] = [:]

    init(in folder: URL, make: @escaping Maker) {
        self.folder = folder
        self.make = make
    }

    /// The file holding only slide `number`. Asked for twice, it is made once.
    func url(of number: Int, in deck: DeckVersion) async throws -> URL {
        if let task = copies[deck.version]?[number] { return try await task.value }
        let folder = folder, make = make
        let task = Task { () throws -> URL in
            let copy = try await make(deck, number)
            return try await Self.write(copy, to: folder.appendingPathComponent("\(deck.slot)-\(number)-\(UUID().uuidString).pptx"))
        }
        copies[deck.version, default: [:]][number] = task
        do {
            return try await task.value
        } catch {
            // Forgotten, so the next request tries again.
            copies[deck.version]?[number] = nil
            throw error
        }
    }

    /// Deletes the copies of a deck that is out of date, also those still
    /// being made.
    func discard(_ deck: DeckVersion) {
        delete(copies.removeValue(forKey: deck.version))
    }

    func discardAll() {
        for tasks in copies.values { delete(tasks) }
        copies = [:]
    }

    private func delete(_ tasks: [Int: Task<URL, Error>]?) {
        for task in (tasks ?? [:]).values {
            Task { if let url = try? await task.value { try? FileManager.default.removeItem(at: url) } }
        }
    }

    private nonisolated static func write(_ data: Data, to url: URL) async throws -> URL {
        try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        try data.write(to: url, options: .atomic)
        return url
    }
}
