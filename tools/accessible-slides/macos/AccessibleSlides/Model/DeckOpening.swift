// SPDX-License-Identifier: GPL-3.0-or-later
// Which files can be opened, how, and what to say about those that cannot.
// The window and the Make Slides Accessible action (Shortcuts, Siri, Quick
// Actions) both use these rules, so a file is treated the same by each.
//
// Foundation only, so it can be tested without a Mac (macos/Tests).

import Foundation

enum DeckOpening {
    /// What has to happen before a file can be checked.
    enum Route: Equatable {
        /// PowerPoint's own format, read as it is. A show (.ppsx) or template
        /// (.potx) is the same kind of file; its copy is saved as .pptx.
        case read
        case convertWithKeynote
        case convertWithLibreOffice
        /// A PDF has lost the slide structure (titles, reading order, alt
        /// text) that the checks depend on, so the original deck is asked for.
        case pdf
        case macros
        case notAPresentation
    }

    static func route(for url: URL) -> Route {
        switch url.pathExtension.lowercased() {
        case "pptx", "ppsx", "potx": .read
        case "key": .convertWithKeynote
        case "ppt", "odp", "dps", "dpt": .convertWithLibreOffice
        case "pdf": .pdf
        case "pptm", "ppsm", "potm": .macros
        default: .notAPresentation
        }
    }

    /// Why a file cannot be opened. `name` is the file the person chose.
    enum Problem: Equatable {
        case pdf, macros, notAPresentation
        case unreadable
        /// Password-protected files and old .ppt files share one container.
        case protectedOrOld
        case damaged

        func message(for name: String) -> String {
            switch self {
            case .pdf: String(localized: "\(name) is a PDF. A PDF has lost the structure EverySlide needs to fix, such as slide titles and reading order. Choose the original PowerPoint (.pptx or .ppt), Keynote or OpenDocument (.odp) file instead.")
            case .macros: String(localized: "\(name) contains macros, which EverySlide does not change or keep. In PowerPoint, choose File > Save As and pick PowerPoint Presentation (.pptx), then choose the new file here.")
            case .notAPresentation: String(localized: "\(name) is not a presentation. Choose a PowerPoint (.pptx) file.")
            case .unreadable: String(localized: "\(name) could not be read. Check that it is not open in another app, and that it has finished downloading if it is stored in iCloud Drive or OneDrive.")
            case .protectedOrOld: String(localized: "\(name) is password-protected or saved in the old PowerPoint format. Remove the password, or in PowerPoint choose File > Save As > PowerPoint Presentation (.pptx), then choose the new file here.")
            case .damaged: String(localized: "\(name) does not look like a PowerPoint (.pptx) file. It may be damaged. Try opening it in PowerPoint and saving it again.")
            }
        }
    }

    /// Checks the contents, not just the name: a .pptx file is a ZIP package.
    /// `data` is nil when the file could not be read. Nil when all is well.
    static func problem(with data: Data?) -> Problem? {
        guard let data else { return .unreadable }
        let signature = [UInt8](data.prefix(4))
        if signature == [0xD0, 0xCF, 0x11, 0xE0] { return .protectedOrOld }
        return signature == [0x50, 0x4B, 0x03, 0x04] ? nil : .damaged
    }

    #if os(macOS)
    /// Reads a deck away from the main thread, downloading it first if it is
    /// stored only in iCloud Drive or OneDrive. Nil when it cannot be read.
    static func read(_ url: URL) async -> Data? {
        await Task.detached(priority: .userInitiated) { () -> Data? in
            var data: Data?
            var coordinationError: NSError?
            NSFileCoordinator(filePresenter: nil).coordinate(readingItemAt: url, options: [], error: &coordinationError) { readable in
                data = try? DeckFile.read(readable)
            }
            return data ?? (try? DeckFile.read(url))
        }.value
    }
    #endif
}
