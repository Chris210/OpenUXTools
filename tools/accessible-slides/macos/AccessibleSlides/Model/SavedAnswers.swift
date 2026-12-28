// SPDX-License-Identifier: GPL-3.0-or-later
// Keeps what a person has decided about a deck on this Mac, so quitting, a
// crash or opening another file does not lose it. One small file for each
// deck, named after the deck's contents, so a moved or renamed deck still
// finds its answers and no file name is stored.
//
// Foundation only, so it can be tested without a Mac (macos/Tests).

import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif

struct SavedAnswers {
    static let standard = SavedAnswers(folder: URL.applicationSupportDirectory.appendingPathComponent("EverySlide/Answers", isDirectory: true))

    let folder: URL

    #if canImport(CryptoKit)
    static func key(for deck: Data) -> String {
        SHA256.hash(data: deck).map { String(format: "%02x", $0) }.joined()
    }
    #endif

    private func file(_ key: String) -> URL { folder.appendingPathComponent(key + ".json") }

    func load(_ key: String) -> DeckAnswers? {
        (try? Data(contentsOf: file(key))).flatMap { try? JSONDecoder().decode(DeckAnswers.self, from: $0) }
    }

    /// A failure is not shown: the answers are still in the open window.
    func save(_ answers: DeckAnswers, for key: String) {
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try? JSONEncoder().encode(answers).write(to: file(key), options: .atomic)
    }

    func remove(_ key: String) {
        try? FileManager.default.removeItem(at: file(key))
    }

    /// The privacy sheet promises this. Counted from the last answer.
    func removeOld(now: Date = Date()) {
        let files = (try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)) ?? []
        for file in files {
            let changed = (try? FileManager.default.attributesOfItem(atPath: file.path))?[.modificationDate] as? Date
            if let changed, changed < now.addingTimeInterval(-90 * 24 * 60 * 60) { try? FileManager.default.removeItem(at: file) }
        }
    }
}
