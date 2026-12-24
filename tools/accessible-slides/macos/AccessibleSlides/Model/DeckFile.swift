// SPDX-License-Identifier: GPL-3.0-or-later
// Keeps large decks out of memory.
//
// The app needs the original deck and the fixed copy for as long as a file is
// open. Read the ordinary way, a 215 MB lecture took 215 MB of memory twice.
// Here a large deck is kept in a private temporary file and mapped: macOS
// reads the parts that are used and can drop them again at any time.
//
// The person's own file is never mapped. If OneDrive or iCloud Drive took it
// off the Mac, or another app shortened it, the app would crash on the next
// read. The temporary file is deleted as soon as it is mapped, so no other
// app can change it, and its space is freed when the deck is closed.
//
// Foundation only, so it can be tested without a Mac (macos/Tests).

import Foundation

enum DeckFile {
    /// Decks smaller than this are simply kept in memory.
    static let largeSize = 16_000_000
    /// Starts the name of every temporary file made here, so that one left
    /// by a crash is found and deleted at the next launch.
    static let temporaryPrefix = "AccessibleSlidesDeck-"

    /// The contents of a deck. Falls back to an ordinary read when a
    /// temporary copy cannot be made, for example because the disk is full.
    static func read(_ url: URL, largeSize: Int = largeSize) throws -> Data {
        let size = (try? url.resourceValues(forKeys: [.fileSizeKey]))?.fileSize ?? 0
        if size >= largeSize {
            // On the Mac's own disk this copy is a clone, which is instant
            // and takes no space.
            let mapped = map { try FileManager.default.copyItem(at: url.resolvingSymlinksInPath(), to: $0) }
            if let mapped, mapped.count == size { return mapped }
        }
        return try Data(contentsOf: url)
    }

    /// The same bytes, moved out of memory when there are many of them.
    static func movedToDisk(_ data: Data, largeSize: Int = largeSize) -> Data {
        guard data.count >= largeSize,
              let mapped = map({ try data.write(to: $0, options: .withoutOverwriting) }),
              mapped.count == data.count
        else { return data }
        return mapped
    }

    /// Maps the file that `make` writes, then deletes its name. The mapping
    /// keeps the bytes until the last use of the data ends.
    private static func map(_ make: (URL) throws -> Void) -> Data? {
        let manager = FileManager.default
        let url = manager.temporaryDirectory.appendingPathComponent(temporaryPrefix + UUID().uuidString)
        defer {
            // A copy of a file locked in Finder is locked too, and could not be deleted.
            #if os(macOS)
            try? manager.setAttributes([.immutable: false], ofItemAtPath: url.path)
            #endif
            try? manager.removeItem(at: url)
        }
        do {
            try make(url)
            return try Data(contentsOf: url, options: .alwaysMapped)
        } catch {
            return nil
        }
    }
}
