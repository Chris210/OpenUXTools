// SPDX-License-Identifier: GPL-3.0-or-later
// Saves the accessible copy as tagged PDF or OpenDocument (.odp) using
// LibreOffice, which is free and open source. macOS cannot turn a PowerPoint
// file into a tagged PDF by itself. LibreOffice runs on this Mac only, with
// no window, and with its own temporary settings so that it works even when
// LibreOffice is already open.

import AppKit
import Foundation

enum OfficeConverter {
    static let downloadPage = URL(string: "https://www.libreoffice.org/download/download-libreoffice/")!

    /// The LibreOffice program, if it is installed.
    static var sofficeURL: URL? {
        var apps: [URL] = []
        if let found = NSWorkspace.shared.urlForApplication(withBundleIdentifier: "org.libreoffice.script") { apps.append(found) }
        apps.append(URL(fileURLWithPath: "/Applications/LibreOffice.app"))
        apps.append(FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Applications/LibreOffice.app"))
        return apps
            .map { $0.appendingPathComponent("Contents/MacOS/soffice") }
            .first { FileManager.default.isExecutableFile(atPath: $0.path) }
    }

    static var isAvailable: Bool { sofficeURL != nil }

    /// LibreOffice's export filter for each format. PDF is tagged and marked
    /// as PDF/UA (ISO 14289), the accessible PDF standard.
    private static func filter(for format: ExportFormat) -> String {
        switch format {
        case .pdf:
            let options = #"{"UseTaggedPDF":{"type":"boolean","value":"true"},"PDFUACompliance":{"type":"boolean","value":"true"},"ExportNotes":{"type":"boolean","value":"false"},"ExportBookmarks":{"type":"boolean","value":"true"}}"#
            return "pdf:impress_pdf_Export:\(options)"
        case .odp:
            return "odp:impress8"
        case .pptx:
            return "pptx"
        }
    }

    struct ConversionError: LocalizedError {
        let message: String
        var errorDescription: String? { message }
    }

    /// Converts `input` and returns the new file, in the same folder.
    static func convert(_ input: URL, to format: ExportFormat) async throws -> URL {
        guard let soffice = sofficeURL else {
            throw ConversionError(message: String(localized: "PDF and ODP export use LibreOffice, which is free. Install LibreOffice from libreoffice.org, then export again. PowerPoint export works without it."))
        }
        let folder = input.deletingLastPathComponent()
        let profile = FileManager.default.temporaryDirectory.appendingPathComponent("AccessibleSlidesLibreOffice", isDirectory: true)
        let arguments = [
            "-env:UserInstallation=\(profile.absoluteString)",
            "--headless", "--norestore", "--nolockcheck", "--nodefault", "--nologo",
            "--convert-to", filter(for: format),
            "--outdir", folder.path,
            input.path,
        ]
        let output = folder.appendingPathComponent(input.deletingPathExtension().lastPathComponent).appendingPathExtension(format.fileExtension)

        try await Task.detached(priority: .userInitiated) {
            let process = Process()
            process.executableURL = soffice
            process.arguments = arguments
            process.standardOutput = FileHandle.nullDevice
            process.standardError = FileHandle.nullDevice
            try process.run()
            // Large decks can take a while; give up after three minutes.
            let deadline = Date().addingTimeInterval(180)
            while process.isRunning && Date() < deadline { try await Task.sleep(nanoseconds: 200_000_000) }
            if process.isRunning {
                process.terminate()
                throw ConversionError(message: String(localized: "LibreOffice took too long to convert this presentation. Try PowerPoint export, or export again."))
            }
        }.value

        guard FileManager.default.fileExists(atPath: output.path) else {
            throw ConversionError(message: String(localized: "LibreOffice could not convert this presentation. The PowerPoint copy still works; try exporting as PowerPoint."))
        }
        return output
    }
}
