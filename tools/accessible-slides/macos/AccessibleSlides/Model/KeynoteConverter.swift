// SPDX-License-Identifier: GPL-3.0-or-later
// Opens Keynote (.key) files and saves Keynote copies by asking Keynote
// itself to convert, because the Keynote file format is private. Keynote
// must be installed. macOS asks once for permission ("EverySlide
// wants to control Keynote"). Everything happens on this Mac.
//
// Each conversion between Keynote and PowerPoint can lose things, such as
// some animations, text effects and image effects; Apple lists them at
// https://www.apple.com/keynote/compatibility/. Keynote has no reading-order
// setting, so reading-order fixes may not survive a Keynote copy.

import AppKit
import Carbon
import Foundation

enum KeynoteConverter {
    /// Keynote's bundle identifiers, newest first. Since the Apple Creator
    /// Studio update (January 2026) Keynote is "Keynote Creator Studio.app"
    /// with the identifier com.apple.Keynote; older copies use
    /// com.apple.iWork.Keynote. Either may be installed, or both.
    static let bundleIdentifiers = ["com.apple.Keynote", "com.apple.iWork.Keynote"]

    /// The identifier of the Keynote installed on this Mac, if any.
    static var installedIdentifier: String? {
        bundleIdentifiers.first { NSWorkspace.shared.urlForApplication(withBundleIdentifier: $0) != nil }
    }

    static var isAvailable: Bool { installedIdentifier != nil }

    struct ConversionError: LocalizedError {
        let message: String
        var errorDescription: String? { message }
    }

    /// Paths are passed as arguments, never pasted into the script text. The
    /// bundle identifier is written into the script because AppleScript needs
    /// to know the app when it compiles Keynote's commands; it only ever comes
    /// from `bundleIdentifiers` above.
    private static func toPowerPoint(_ app: String) -> String { """
    on convertDeck(argv)
        set inputFile to POSIX file (item 1 of argv)
        set outputFile to POSIX file (item 2 of argv)
        with timeout of 300 seconds
        tell application id "\(app)"
            set theDocument to open inputFile
            export theDocument to outputFile as Microsoft PowerPoint
            close theDocument saving no
        end tell
        end timeout
    end convertDeck
    """ }

    private static func toKeynote(_ app: String) -> String { """
    on convertDeck(argv)
        set inputFile to POSIX file (item 1 of argv)
        set outputFile to POSIX file (item 2 of argv)
        with timeout of 300 seconds
        tell application id "\(app)"
            set theDocument to open inputFile
            save theDocument in outputFile
            close theDocument saving no
        end tell
        end timeout
    end convertDeck
    """ }

    /// Asks Keynote to export `input` (.key) as a .pptx copy in a private
    /// temporary folder. The original is only read, never changed.
    static func convertToPowerPoint(_ input: URL) async throws -> URL {
        let name = input.lastPathComponent
        guard let app = installedIdentifier else {
            throw ConversionError(message: String(localized: "\(name) is a Keynote file. To open it here, Keynote must be installed on this Mac. Or, on a Mac with Keynote, choose File > Export To > PowerPoint, then choose the new .pptx file here."))
        }
        let folder = FileManager.default.temporaryDirectory
            .appendingPathComponent("AccessibleSlidesImport", isDirectory: true)
            .appendingPathComponent(UUID().uuidString, isDirectory: true)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let output = folder.appendingPathComponent(input.deletingPathExtension().lastPathComponent).appendingPathExtension("pptx")
        try await run(toPowerPoint(app), input: input, output: output, name: name)
        return output
    }

    /// Asks Keynote to open the fixed .pptx and save it as a Keynote file.
    static func convertToKeynote(_ input: URL) async throws -> URL {
        guard let app = installedIdentifier else {
            throw ConversionError(message: String(localized: "Keynote export needs Keynote on this Mac. PowerPoint export works without it."))
        }
        let output = input.deletingPathExtension().appendingPathExtension("key")
        try await run(toKeynote(app), input: input, output: output, name: input.lastPathComponent)
        return output
    }

    @MainActor private static func run(_ script: String, input: URL, output: URL, name: String) async throws {
        // Send the events from Every Slide so macOS applies its Keynote permission.
        // Keep user paths out of executable AppleScript, including quotes and newlines.
        guard let compiled = NSAppleScript(source: script) else {
            throw ConversionError(message: "Could not prepare Keynote conversion.")
        }
        let event = NSAppleEventDescriptor(eventClass: AEEventClass(kASAppleScriptSuite), eventID: AEEventID(kASSubroutineEvent), targetDescriptor: nil, returnID: AEReturnID(kAutoGenerateReturnID), transactionID: AETransactionID(kAnyTransactionID))
        event.setParam(NSAppleEventDescriptor(string: "convertdeck"), forKeyword: AEKeyword(keyASSubroutineName))
        let args = NSAppleEventDescriptor.list()
        let paths = NSAppleEventDescriptor.list()
        paths.insert(NSAppleEventDescriptor(string: input.path), at: 1)
        paths.insert(NSAppleEventDescriptor(string: output.path), at: 2)
        args.insert(paths, at: 1)
        event.setParam(args, forKeyword: AEKeyword(keyDirectObject))
        var failure: NSDictionary?
        compiled.executeAppleEvent(event, error: &failure)
        if let failure {
            let code = (failure[NSAppleScript.errorNumber] as? NSNumber)?.intValue ?? 0
            switch code {
            case -1743, -10004:
                throw ConversionError(message: String(localized: "Keynote access was denied. In System Settings > Privacy & Security > Automation, allow Every Slide to control Keynote and try again."))
            case -1712:
                throw ConversionError(message: String(localized: "Keynote timed out. Check for an open dialog in Keynote and try again."))
            case -600:
                throw ConversionError(message: String(localized: "Open Keynote, finish any setup prompts and try again."))
            default:
                let detail = failure[NSAppleScript.errorMessage] as? String ?? "Error \(code)"
                throw ConversionError(message: String(localized: "Keynote could not convert \(name). \(detail)"))
            }
        }
        guard FileManager.default.fileExists(atPath: output.path) else {
            throw ConversionError(message: String(localized: "Keynote did not create \(output.lastPathComponent). Check Keynote for a message and try again."))
        }
    }
}
