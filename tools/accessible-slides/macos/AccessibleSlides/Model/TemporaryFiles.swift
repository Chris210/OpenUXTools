// SPDX-License-Identifier: GPL-3.0-or-later
// The temporary folders the app works in, and clearing up after a run that
// quit unexpectedly.

import Foundation

enum TemporaryFiles {
    /// The one-slide copies shown in Preview.
    static let slides = FileManager.default.temporaryDirectory.appendingPathComponent("AccessibleSlidesSlides", isDirectory: true)

    /// Runs `work` with a new private folder, which is deleted afterwards.
    static func withExportFolder<T>(isolation: isolated (any Actor)? = #isolation, _ work: (URL) async throws -> T) async throws -> T {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent("AccessibleSlidesExport-\(UUID().uuidString)", isDirectory: true)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        return try await work(folder)
    }

    /// Deletes preview, slide, import and export files left in the temporary
    /// folder by an earlier run (for example one that quit unexpectedly).
    /// They are listed now, before any file is opened, so files this run is
    /// about to make (a file opened from Finder at launch) are never in the list.
    static func removeLeftovers() {
        let manager = FileManager.default
        let temporary = manager.temporaryDirectory
        var leftovers: [URL] = []
        for folder in [slides, temporary.appendingPathComponent("AccessibleSlidesImport", isDirectory: true)] {
            leftovers += ((try? manager.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)) ?? [])
        }
        let names = (try? manager.contentsOfDirectory(atPath: temporary.path)) ?? []
        for name in names where name.hasPrefix("AccessibleSlidesPreview-") || name.hasPrefix("AccessibleSlidesExport-")
            || name.hasPrefix(DeckFile.temporaryPrefix) {
            leftovers.append(temporary.appendingPathComponent(name))
        }
        // Decks another app passed to the Make Slides Accessible action. The
        // shortcut may still be using a recent one.
        for name in names where name.hasPrefix("AccessibleSlidesShortcut-") {
            let url = temporary.appendingPathComponent(name)
            let made = (try? url.resourceValues(forKeys: [.creationDateKey]))?.creationDate ?? Date()
            if made < Date().addingTimeInterval(-24 * 60 * 60) { leftovers.append(url) }
        }
        guard !leftovers.isEmpty else { return }
        let old = leftovers
        Task.detached(priority: .utility) {
            for url in old { try? FileManager.default.removeItem(at: url) }
        }
    }
}
