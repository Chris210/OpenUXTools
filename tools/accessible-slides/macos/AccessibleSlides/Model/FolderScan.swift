// SPDX-License-Identifier: GPL-3.0-or-later
// Finds the presentations in the files and folders a person chose, for making
// several copies at once.
//
// Foundation only, so it can be tested without a Mac (macos/Tests).

import Foundation

enum FolderScan {
    struct Found: Hashable, Sendable, Identifiable {
        let url: URL
        /// The folders between the one chosen and the file, such as "Week 1/Seminar". Kept for the copy.
        var folder = ""
        var id: URL { url }
        var type: String { url.pathExtension.lowercased() }
    }

    struct Result: Equatable, Sendable {
        var files: [Found] = []
        /// PDFs, files with macros, and copies made earlier.
        var leftOut: [URL] = []
    }

    /// A folder to look inside. A Keynote file can be a folder too.
    static func isFolder(_ url: URL) -> Bool {
        var isDirectory: ObjCBool = false
        return FileManager.default.fileExists(atPath: url.path, isDirectory: &isDirectory) && isDirectory.boolValue
            && DeckOpening.route(for: url) == .notAPresentation && !isPackage(url)
    }

    /// `profiles` are the names that copies made earlier may end with.
    /// Stops early, with what it has, when its task is cancelled.
    static func scan(_ chosen: [URL], subfolders: Bool, profiles: [String] = []) -> Result {
        var result = Result()
        var seen = Set<String>()
        func add(_ url: URL, in folder: String, choseIt: Bool) {
            guard seen.insert(url.standardizedFileURL.path).inserted else { return }
            switch DeckOpening.route(for: url) {
            case .read, .convertWithKeynote, .convertWithLibreOffice:
                if !choseIt, CopyNames.isCopy(url.lastPathComponent, profiles: profiles) { result.leftOut.append(url) } else { result.files.append(Found(url: url, folder: folder)) }
            case .pdf, .macros: result.leftOut.append(url)
            case .notAPresentation: if choseIt { result.leftOut.append(url) }
            }
        }
        for url in chosen {
            guard isFolder(url) else { add(url, in: "", choseIt: true); continue }
            guard let inside = FileManager.default.enumerator(atPath: url.path) else { continue }
            // Files from two folders are kept apart.
            let top = chosen.count > 1 ? [url.lastPathComponent] : []
            while let path = inside.nextObject() as? String, !Task.isCancelled {
                let parts = path.split(separator: "/").map(String.init)
                guard let name = parts.last else { continue }
                let file = url.appendingPathComponent(path)
                let isDirectory = inside.fileAttributes?[.type] as? FileAttributeType == .typeDirectory
                if isDirectory {
                    let isKeynote = DeckOpening.route(for: file) == .convertWithKeynote
                    if isKeynote || !subfolders || name.hasPrefix(".") || name.hasPrefix(CopyNames.folder) || isPackage(file) { inside.skipDescendants() }
                    guard isKeynote else { continue }
                }
                // "~$" starts the name of the file Office keeps beside one that is open.
                guard !name.hasPrefix("."), !name.hasPrefix("~$") else { continue }
                add(file, in: (top + parts.dropLast()).joined(separator: "/"), choseIt: false)
            }
        }
        result.files.sort { ($0.folder + "/" + $0.url.lastPathComponent).localizedStandardCompare($1.folder + "/" + $1.url.lastPathComponent) == .orderedAscending }
        return result
    }

    /// An app or a photo library, which Finder shows as one file.
    private static func isPackage(_ url: URL) -> Bool {
        #if os(macOS)
        (try? url.resourceValues(forKeys: [.isPackageKey]))?.isPackage ?? false
        #else
        false
        #endif
    }
}
