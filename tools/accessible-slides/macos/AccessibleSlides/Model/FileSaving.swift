// SPDX-License-Identifier: GPL-3.0-or-later
// Puts a finished file where the person chose, without ever leaving them
// with half a file or with nothing.
//
// The new file is first written in full to a private folder on the same disk.
// Only then does a file already at that place go to the Bin, and the new one
// is moved in, which happens in one step. Some disks (many network drives)
// have no Bin; there the old file is replaced, as the Save dialog has already
// asked.
//
// Foundation only, so it can be tested without a Mac (macos/Tests).

import Foundation

enum FileSaving {
    /// - Parameters:
    ///   - write: makes the new file at the address it is given.
    ///   - bin: moves a file to the Bin.
    static func save(to destination: URL, bin: (URL) throws -> Void, write: (URL) throws -> Void) throws {
        let manager = FileManager.default
        let folder = try workingFolder(for: destination)
        defer { try? manager.removeItem(at: folder) }
        let finished = folder.appendingPathComponent(destination.lastPathComponent)
        try write(finished)
        if manager.fileExists(atPath: destination.path) {
            do {
                try bin(destination)
            } catch let error as CocoaError where error.code == .featureUnsupported {
                let old = folder.appendingPathComponent("replaced", isDirectory: false)
                try manager.moveItem(at: destination, to: old)
                do {
                    try manager.moveItem(at: finished, to: destination)
                } catch {
                    try? manager.moveItem(at: old, to: destination)
                    throw error
                }
                return
            }
        }
        try manager.moveItem(at: finished, to: destination)
    }

    /// A private folder on the same disk as `destination`, or the usual
    /// temporary folder when that disk cannot give one.
    private static func workingFolder(for destination: URL) throws -> URL {
        let manager = FileManager.default
        if let folder = try? manager.url(for: .itemReplacementDirectory, in: .userDomainMask, appropriateFor: destination.deletingLastPathComponent(), create: true) { return folder }
        let folder = manager.temporaryDirectory.appendingPathComponent("AccessibleSlidesExport-\(UUID().uuidString)", isDirectory: true)
        try manager.createDirectory(at: folder, withIntermediateDirectories: true)
        return folder
    }
}
