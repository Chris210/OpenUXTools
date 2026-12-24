// SPDX-License-Identifier: GPL-3.0-or-later
// Saves the accessible copy as tagged PDF or OpenDocument (.odp), and opens
// old PowerPoint (.ppt), OpenDocument (.odp) and WPS (.dps, .dpt) files by converting them to
// .pptx (and PDFs, when the person chooses to), using
// LibreOffice, which is free and open source. macOS cannot turn a PowerPoint
// file into a tagged PDF by itself. LibreOffice runs on this Mac only, with
// no window, and with its own temporary settings so that it works even when
// LibreOffice is already open.

import AppKit
import Foundation
import os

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
        } catch is CommandRun.TimedOut {
            throw ConversionError(message: String(localized: "LibreOffice took too long to convert this presentation. Try PowerPoint export, or export again."))
        }
    }

    /// Saves the HTML accessibility report as a tagged PDF in `folder`.
    /// LibreOffice has to open the page as a Writer document: opened as a web
    /// page, which is its default, it loses the main heading and the PDF does
    /// not pass PDF/UA (checked with veraPDF, December 2026).
    static func reportPDF(from html: String, named name: String, in folder: URL) async throws -> URL {
        let page = folder.appendingPathComponent(name).appendingPathExtension("html")
        do {
            try Data(html.utf8).write(to: page)
            let options = #"{"UseTaggedPDF":{"type":"boolean","value":"true"},"PDFUACompliance":{"type":"boolean","value":"true"},"ExportBookmarks":{"type":"boolean","value":"true"}}"#
            return try await run(page, filter: "pdf:writer_pdf_Export:\(options)", inputFilter: "HTML (StarWriter)", fileExtension: "pdf", into: folder)
        } catch {
            throw ConversionError(message: String(localized: "LibreOffice could not make the PDF report. Choose the HTML or CSV report instead."))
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
        // The caller removes the folder once the copy is read. When there is
        // no copy, nothing is left behind.
        var succeeded = false
        defer { if !succeeded { try? FileManager.default.removeItem(at: folder) } }
        do {
            let converted = try await run(input, filter: "pptx:Impress MS PowerPoint 2007 XML", fileExtension: "pptx", into: folder)
            succeeded = true
            return converted
        } catch is CommandRun.TimedOut {
            throw ConversionError(message: String(localized: "LibreOffice took too long to convert \(name). Save it as PowerPoint (.pptx) in the app that made it, then choose the new file here."))
        } catch {
            throw ConversionError(message: String(localized: "LibreOffice could not convert \(name). It may be password-protected or damaged. Save it as PowerPoint (.pptx) in the app that made it, then choose the new file here."))
        }
    }

    /// Turns a PDF into a .pptx copy in a private temporary folder, with
    /// LibreOffice's PDF import for presentations. Only used when the person
    /// chooses it: a PDF has lost its slide titles, reading order and
    /// structure, so the result is a best guess. The PDF is copied first and
    /// LibreOffice reads the copy, so the original is never opened for
    /// writing and no lock file is left beside it.
    static func convertPDFToPowerPoint(_ input: URL) async throws -> URL {
        let name = input.lastPathComponent
        guard sofficeURL != nil else {
            throw ConversionError(message: String(localized: "Converting a PDF needs LibreOffice, which is free. Install LibreOffice from libreoffice.org, then try again. Or choose the original PowerPoint, Keynote or OpenDocument file instead."))
        }
        let folder = FileManager.default.temporaryDirectory
            .appendingPathComponent("AccessibleSlidesImport", isDirectory: true)
            .appendingPathComponent(UUID().uuidString, isDirectory: true)
        let source = folder.appendingPathComponent("source", isDirectory: true)
        try FileManager.default.createDirectory(at: source, withIntermediateDirectories: true)
        var succeeded = false
        defer { if !succeeded { try? FileManager.default.removeItem(at: folder) } }
        let copy = source.appendingPathComponent(name)
        do {
            try FileManager.default.copyItem(at: input, to: copy)
        } catch {
            throw ConversionError(message: String(localized: "\(name) could not be read. Check that it is not open in another app, and that it has finished downloading if it is stored in iCloud Drive or OneDrive."))
        }
        do {
            let converted = try await run(copy, filter: "pptx:Impress MS PowerPoint 2007 XML", inputFilter: "impress_pdf_import", fileExtension: "pptx", into: folder)
            try? FileManager.default.removeItem(at: source)
            succeeded = true
            return converted
        } catch is CommandRun.TimedOut {
            throw ConversionError(message: String(localized: "LibreOffice took too long to convert \(name). Choose the original PowerPoint, Keynote or OpenDocument file instead."))
        } catch {
            throw ConversionError(message: String(localized: "LibreOffice could not convert \(name). It may be password-protected or damaged. Choose the original PowerPoint, Keynote or OpenDocument file instead."))
        }
    }

    private static let logger = Logger(subsystem: "org.openuxtools.accessibleslides", category: "LibreOffice")

    private struct Failed: Error {}
    /// LibreOffice runs once at a time with these settings: a second start
    /// hands its work to the first and quits, which looked like a failure.
    private static let turns = Turnstile()

    private static func run(_ input: URL, filter: String, inputFilter: String? = nil, fileExtension: String, into folder: URL) async throws -> URL {
        guard let soffice = sofficeURL else { throw Failed() }
        let profile = FileManager.default.temporaryDirectory.appendingPathComponent("AccessibleSlidesLibreOffice", isDirectory: true)
        var arguments = [
            "-env:UserInstallation=\(profile.absoluteString)",
            "--headless", "--norestore", "--nolockcheck", "--nodefault", "--nologo",
        ]
        // A PDF opens in LibreOffice Draw unless the import filter says
        // Impress, and Draw cannot save as PowerPoint.
        if let inputFilter { arguments.append("--infilter=\(inputFilter)") }
        arguments += [
            "--convert-to", filter,
            "--outdir", folder.path,
            input.path,
        ]
        let output = folder.appendingPathComponent(input.deletingPathExtension().lastPathComponent).appendingPathExtension(fileExtension)
        // LibreOffice's messages go to a private temporary file (a pipe could
        // fill up and stall it), so a failure can be explained in the log.
        let messages = FileManager.default.temporaryDirectory
            .appendingPathComponent("LibreOffice-\(UUID().uuidString).txt")
        FileManager.default.createFile(atPath: messages.path, contents: nil)

        defer { try? FileManager.default.removeItem(at: messages) }

        await turns.enter()
        let status: Int32
        do {
            // Large decks can take a while; give up after three minutes.
            status = try await CommandRun.run(soffice, arguments, timeout: 180, messages: messages)
            await turns.leave()
        } catch {
            await turns.leave()
            throw error
        }

        let said = (try? String(contentsOf: messages, encoding: .utf8)) ?? ""
        guard FileManager.default.fileExists(atPath: output.path) else {
            logger.error("LibreOffice exited with status \(status) and wrote no file. Sandboxed: \(ProcessInfo.processInfo.environment["APP_SANDBOX_CONTAINER_ID"] != nil). Messages: \(String(said.suffix(2000)), privacy: .private)")
            throw Failed()
        }
        return output
    }
}
