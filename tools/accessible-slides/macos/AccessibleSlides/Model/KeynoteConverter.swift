// SPDX-License-Identifier: GPL-3.0-or-later
// Opens Keynote (.key) files and saves Keynote copies by asking Keynote
// itself to convert, because the Keynote file format is private. Keynote
// must be installed. macOS asks once for permission ("Accessible Slides
// wants to control Keynote"). Everything happens on this Mac.
//
// Each conversion between Keynote and PowerPoint can lose things, such as
// some animations, text effects and image effects; Apple lists them at
// https://www.apple.com/keynote/compatibility/. Keynote has no reading-order
// setting, so reading-order fixes may not survive a Keynote copy.

import AppKit
import Foundation

enum KeynoteConverter {
    static let bundleIdentifier = "com.apple.iWork.Keynote"

    static var isAvailable: Bool {
        NSWorkspace.shared.urlForApplication(withBundleIdentifier: bundleIdentifier) != nil
    }

    struct ConversionError: LocalizedError {
        let message: String
        var errorDescription: String? { message }
    }

    /// Paths are passed as arguments, never pasted into the script text.
    private static let toPowerPoint = """
    on run argv
        set inputFile to POSIX file (item 1 of argv)
        set outputFile to POSIX file (item 2 of argv)
        tell application id "com.apple.iWork.Keynote"
            set theDocument to open inputFile
            export theDocument to outputFile as Microsoft PowerPoint
            close theDocument saving no
        end tell
    end run
    """

    private static let toKeynote = """
    on run argv
        set inputFile to POSIX file (item 1 of argv)
        set outputFile to POSIX file (item 2 of argv)
        tell application id "com.apple.iWork.Keynote"
            set theDocument to open inputFile
            save theDocument in outputFile
            close theDocument saving no
        end tell
    end run
    """

    /// Asks Keynote to export `input` (.key) as a .pptx copy in a private
    /// temporary folder. The original is only read, never changed.
    static func convertToPowerPoint(_ input: URL) async throws -> URL {
        let name = input.lastPathComponent
        guard isAvailable else {
            throw ConversionError(message: String(localized: "\(name) is a Keynote file. To open it here, Keynote must be installed on this Mac. Or, on a Mac with Keynote, choose File > Export To > PowerPoint, then choose the new .pptx file here."))
        }
        let folder = FileManager.default.temporaryDirectory
            .appendingPathComponent("AccessibleSlidesImport", isDirectory: true)
            .appendingPathComponent(UUID().uuidString, isDirectory: true)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let output = folder.appendingPathComponent(input.deletingPathExtension().lastPathComponent).appendingPathExtension("pptx")
        try await run(toPowerPoint, input: input, output: output, name: name)
        return output
    }

    /// Asks Keynote to open the fixed .pptx and save it as a Keynote file.
    static func convertToKeynote(_ input: URL) async throws -> URL {
        guard isAvailable else {
            throw ConversionError(message: String(localized: "Keynote export needs Keynote on this Mac. PowerPoint export works without it."))
        }
        let output = input.deletingPathExtension().appendingPathExtension("key")
        try await run(toKeynote, input: input, output: output, name: input.lastPathComponent)
        return output
    }

    private static func run(_ script: String, input: URL, output: URL, name: String) async throws {
        let result: (status: Int32, error: String) = try await Task.detached(priority: .userInitiated) {
            let process = Process()
            process.executableURL = URL(fileURLWithPath: "/usr/bin/osascript")
            process.arguments = ["-e", script, input.path, output.path]
            let errorPipe = Pipe()
            process.standardOutput = FileHandle.nullDevice
            process.standardError = errorPipe
            try process.run()
            // Keynote can take a while with large decks; give up after five minutes.
            let deadline = Date().addingTimeInterval(300)
            while process.isRunning && Date() < deadline { try await Task.sleep(nanoseconds: 200_000_000) }
            if process.isRunning {
                process.terminate()
                return (-1, "timeout")
            }
            let data = errorPipe.fileHandleForReading.readDataToEndOfFile()
            return (process.terminationStatus, String(decoding: data, as: UTF8.self))
        }.value

        if result.status == -1 {
            throw ConversionError(message: String(localized: "Keynote took too long to convert \(name). Try again, or export it from Keynote yourself."))
        }
        // -1743: the person has not allowed Accessible Slides to control Keynote.
        if result.error.contains("-1743") {
            throw ConversionError(message: String(localized: "Accessible Slides is not allowed to control Keynote. Open System Settings > Privacy & Security > Automation, turn on Keynote under Accessible Slides, then try again."))
        }
        guard result.status == 0, FileManager.default.fileExists(atPath: output.path) else {
            throw ConversionError(message: String(localized: "Keynote could not convert \(name). It may be password-protected or damaged. Try exporting it from Keynote yourself."))
        }
    }
}
