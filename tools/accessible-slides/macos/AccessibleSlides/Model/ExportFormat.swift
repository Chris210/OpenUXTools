// SPDX-License-Identifier: GPL-3.0-or-later
// The formats the accessible copy can be saved in, and making a file in each.

import Foundation
import UniformTypeIdentifiers

/// File formats the accessible copy can be saved in.
enum ExportFormat: String, CaseIterable, Identifiable, Codable {
    case pptx, key, pdf, odp
    var id: String { rawValue }
    var fileExtension: String { rawValue }
    /// The file type, for the Save dialog.
    var contentType: UTType { UTType(filenameExtension: rawValue) ?? .data }
    var label: String {
        switch self {
        case .pptx: String(localized: "PowerPoint (.pptx)")
        case .key: String(localized: "Keynote (.key)")
        case .pdf: String(localized: "PDF (tagged)")
        case .odp: String(localized: "OpenDocument (.odp)")
        }
    }
    /// PDF and ODP are made from the fixed PowerPoint file by LibreOffice.
    var needsLibreOffice: Bool { self == .pdf || self == .odp }
    /// Keynote copies are made from the fixed PowerPoint file by Keynote.
    var needsKeynote: Bool { self == .key }
    var isAvailable: Bool {
        if needsLibreOffice { return OfficeConverter.isAvailable }
        if needsKeynote { return KeynoteConverter.isAvailable }
        return true
    }
    /// This format, or PowerPoint when the app it needs is not on this Mac
    /// (for example LibreOffice was removed after PDF was made the default),
    /// so Export never starts on a format that is greyed out and would fail.
    var orPowerPointIfUnavailable: ExportFormat { isAvailable ? self : .pptx }

    /// The default format chosen in Settings, or nil for the original's.
    static var saved: ExportFormat? { UserDefaults.standard.string(forKey: "defaultExportFormat").flatMap(ExportFormat.init(rawValue:)) }
    /// The format a copy of `url` starts with, in the window and in Shortcuts.
    static func starting(for url: URL?) -> ExportFormat { saved?.orPowerPointIfUnavailable ?? .automatic(for: url) }

    /// Automatic saves in the format the file came in, where it can: .pptx stays
    /// .pptx, .odp stays .odp and .key stays .key (made by Keynote). Old .ppt
    /// and WPS (.dps, .dpt) files are saved as .pptx, the closest current
    /// format, because writing the old format back would lose more.
    static func automatic(for url: URL?) -> ExportFormat {
        switch url?.pathExtension.lowercased() {
        case "odp": OfficeConverter.isAvailable ? .odp : .pptx
        case "key": KeynoteConverter.isAvailable ? .key : .pptx
        default: .pptx
        }
    }

    /// Makes a file in this format from the accessible copy in `folder`, with
    /// Keynote or LibreOffice. Only for formats that need one of them.
    func convert(_ deck: Data, named name: String, in folder: URL) async throws -> URL {
        let pptx = folder.appendingPathComponent(name)
        // Away from the main thread, as a deck can be large.
        try await Task.detached(priority: .userInitiated) {
            try deck.write(to: pptx, options: .withoutOverwriting)
        }.value
        return needsKeynote ? try await KeynoteConverter.convertToKeynote(pptx) : try await OfficeConverter.convert(pptx, to: self)
    }
}
