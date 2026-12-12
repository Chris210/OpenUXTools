// SPDX-License-Identifier: GPL-3.0-or-later
// Saves the accessible copy as tagged PDF or OpenDocument (.odp), and opens
// old PowerPoint (.ppt), OpenDocument (.odp) and WPS (.dps, .dpt) files by converting them to
// .pptx, using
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
        case .pptx, .key:
            // Not made by LibreOffice: .pptx is written directly and .key by Keynote.
            return "pptx"
        }
    }

    struct ConversionError: LocalizedError {
        let message: String
        var errorDescription: String? { message }
    }

    /// Converts `input` and returns the new file, in the same folder.
    static func convert(_ input: URL, to format: ExportFormat) async throws -> URL {
        guard sofficeURL != nil else {
            throw ConversionError(message: String(localized: "PDF and ODP export use LibreOffice, which is free. Install LibreOffice from libreoffice.org, then export again. PowerPoint export works without it."))
        }
        do {
            return try await run(input, filter: filter(for: format), fileExtension: format.fileExtension, into: input.deletingLastPathComponent())
        } catch is Failed {
            throw ConversionError(message: String(localized: "LibreOffice could not convert this presentation. The PowerPoint copy still works; try exporting as PowerPoint."))
        } catch is TimedOut {
            throw ConversionError(message: String(localized: "LibreOffice took too long to convert this presentation. Try PowerPoint export, or export again."))
        }
    }

    /// Turns an old PowerPoint file (.ppt), an OpenDocument presentation
    /// (.odp) or a WPS Presentation file (.dps, .dpt; LibreOffice reads these
    /// with its PowerPoint 97 filter, ignoring WPS-only extras) into a .pptx copy in a private temporary folder. The original
    /// is only read, never changed.
    static func convertToPowerPoint(_ input: URL) async throws -> URL {
        let name = input.lastPathComponent
        guard sofficeURL != nil else {
            if ["dps", "dpt"].contains(input.pathExtension.lowercased()) {
                throw ConversionError(message: String(localized: "\(name) is a WPS Presentation file. To open it here, install LibreOffice, which is free, from libreoffice.org. Or, in WPS Office, save it as PowerPoint (.pptx), then choose the new file here."))
            }
            if input.pathExtension.lowercased() == "odp" {
                throw ConversionError(message: String(localized: "\(name) is an OpenDocument file. To open it here, install LibreOffice, which is free, from libreoffice.org. Or, in LibreOffice or Keynote, save it as PowerPoint (.pptx), then choose the new file here."))
            }
            throw ConversionError(message: String(localized: "\(name) uses the old PowerPoint format (.ppt). To open it here, install LibreOffice, which is free, from libreoffice.org. Or, in PowerPoint, choose File > Save As and pick PowerPoint Presentation (.pptx), then choose the new file here."))
        }
        let folder = FileManager.default.temporaryDirectory
            .appendingPathComponent("AccessibleSlidesImport", isDirectory: true)
            .appendingPathComponent(UUID().uuidString, isDirectory: true)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        do {
            return try await run(input, filter: "pptx:Impress MS PowerPoint 2007 XML", fileExtension: "pptx", into: folder)
        } catch is TimedOut {
            throw ConversionError(message: String(localized: "LibreOffice took too long to convert \(name). Save it as PowerPoint (.pptx) in the app that made it, then choose the new file here."))
        } catch {
            throw ConversionError(message: String(localized: "LibreOffice could not convert \(name). It may be password-protected or damaged. Save it as PowerPoint (.pptx) in the app that made it, then choose the new file here."))
        }
    }

    private struct Failed: Error {}
    private struct TimedOut: Error {}

    private static func run(_ input: URL, filter: String, fileExtension: String, into folder: URL) async throws -> URL {
        guard let soffice = sofficeURL else { throw Failed() }
        let profile = FileManager.default.temporaryDirectory.appendingPathComponent("AccessibleSlidesLibreOffice", isDirectory: true)
        let arguments = [
            "-env:UserInstallation=\(profile.absoluteString)",
            "--headless", "--norestore", "--nolockcheck", "--nodefault", "--nologo",
            "--convert-to", filter,
            "--outdir", folder.path,
            input.path,
        ]
        let output = folder.appendingPathComponent(input.deletingPathExtension().lastPathComponent).appendingPathExtension(fileExtension)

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
                throw TimedOut()
            }
        }.value

        guard FileManager.default.fileExists(atPath: output.path) else { throw Failed() }
        return output
    }
}
