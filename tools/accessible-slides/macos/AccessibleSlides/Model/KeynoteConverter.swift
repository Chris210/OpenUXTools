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

    /// Asks Keynote to export `input` (.key) as a .pptx copy in a private
    /// temporary folder. Keynote opens a copy: were the original already open
    /// there, closing it afterwards would close the person's own window and
    /// lose changes they had not saved.
    static func convertToPowerPoint(_ input: URL) async throws -> URL {
        let name = input.lastPathComponent
        guard let app = installedIdentifier else {
            throw ConversionError(message: String(localized: "\(name) is a Keynote file. To open it here, Keynote must be installed on this Mac. Or, on a Mac with Keynote, choose File > Export To > PowerPoint, then choose the new .pptx file here."))
        }
        let folder = FileManager.default.temporaryDirectory
            .appendingPathComponent("AccessibleSlidesImport", isDirectory: true)
            .appendingPathComponent(UUID().uuidString, isDirectory: true)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        // Its own name, so Keynote cannot confuse it with the original.
        let copy = folder.appendingPathComponent(UUID().uuidString).appendingPathExtension("key")
        let output = folder.appendingPathComponent(input.deletingPathExtension().lastPathComponent).appendingPathExtension("pptx")
        do {
            do {
                // Away from the main thread, as a deck can be large.
                try await Task.detached(priority: .userInitiated) { try FileManager.default.copyItem(at: input, to: copy) }.value
            } catch {
                throw ConversionError(message: DeckOpening.Problem.unreadable.message(for: name))
            }
            try await run(app, toPowerPoint: true, input: copy, output: output, name: name)
        } catch {
            try? FileManager.default.removeItem(at: folder)
            throw error
        }
        return output
    }

    /// Asks Keynote to open the fixed .pptx and save it as a Keynote file.
    static func convertToKeynote(_ input: URL) async throws -> URL {
        guard let app = installedIdentifier else {
            throw ConversionError(message: String(localized: "Keynote export needs Keynote on this Mac. PowerPoint export works without it."))
        }
        let output = input.deletingPathExtension().appendingPathExtension("key")
        try await run(app, toPowerPoint: false, input: input, output: output, name: input.lastPathComponent)
        return output
    }

    /// Runs one conversion without blocking the main thread, so the window,
    /// the progress bar and VoiceOver keep working while Keynote is busy.
    /// The Apple Events are sent with `NSAppleEventDescriptor.sendEvent`
    /// (AESendMessage), which may be called from any thread, unlike
    /// NSAppleScript, which must run on the main thread. Paths travel as file
    /// URL descriptors, so no user text is ever compiled as script.
    private static func run(_ app: String, toPowerPoint: Bool, input: URL, output: URL, name: String) async throws {
        do {
            try await launchIfNeeded(app)
            try await Task.detached(priority: .userInitiated) {
                try KeynoteEvents.convert(bundleID: app, input: input, output: output, toPowerPoint: toPowerPoint)
            }.value
        } catch let failure as KeynoteEvents.Failure {
            switch failure.code {
            case -1743, -10004:
                throw ConversionError(message: String(localized: "Keynote access was denied. In System Settings > Privacy & Security > Automation, allow Every Slide to control Keynote and try again."))
            case -1712:
                throw ConversionError(message: String(localized: "Keynote timed out. Check for an open dialog in Keynote and try again."))
            case -600, -609:
                throw ConversionError(message: String(localized: "Open Keynote, finish any setup prompts and try again."))
            default:
                let detail = failure.message ?? "Error \(failure.code)"
                throw ConversionError(message: String(localized: "Keynote could not convert \(name). \(detail)"))
            }
        }
        guard FileManager.default.fileExists(atPath: output.path) else {
            throw ConversionError(message: String(localized: "Keynote did not create \(output.lastPathComponent). Check Keynote for a message and try again."))
        }
    }

    /// Apple Events sent to a bundle identifier do not start the app, so
    /// start Keynote in the background first and wait for it to finish
    /// launching. NSAppleScript used to do this for us.
    @MainActor private static func launchIfNeeded(_ app: String) async throws {
        func ready() -> Bool {
            NSRunningApplication.runningApplications(withBundleIdentifier: app).contains { $0.isFinishedLaunching }
        }
        if ready() { return }
        guard let url = NSWorkspace.shared.urlForApplication(withBundleIdentifier: app) else {
            throw KeynoteEvents.Failure(code: -600, message: nil)
        }
        let configuration = NSWorkspace.OpenConfiguration()
        configuration.activates = false
        _ = try? await NSWorkspace.shared.openApplication(at: url, configuration: configuration)
        for _ in 0..<120 where !ready() { // up to 60 seconds
            try await Task.sleep(nanoseconds: 500_000_000)
        }
        guard ready() else { throw KeynoteEvents.Failure(code: -600, message: nil) }
        // Give Keynote a moment to install its Apple Event handlers.
        try await Task.sleep(nanoseconds: 1_000_000_000)
    }
}

/// The Apple Events behind `open`, `export … as Microsoft PowerPoint`,
/// `save … in` and `close … saving no`, using the codes in Keynote's
/// scripting dictionary (Keynote.sdef and the Cocoa standard suite).
/// Nothing here touches AppKit state, so it is safe off the main thread.
enum KeynoteEvents {
    struct Failure: Error, Sendable {
        let code: Int
        let message: String?
    }

    private static func code(_ text: String) -> FourCharCode {
        text.utf8.reduce(0) { ($0 << 8) | FourCharCode($1) }
    }

    private static func event(_ target: NSAppleEventDescriptor, _ eventClass: String, _ eventID: String) -> NSAppleEventDescriptor {
        NSAppleEventDescriptor(eventClass: code(eventClass), eventID: code(eventID), targetDescriptor: target, returnID: AEReturnID(kAutoGenerateReturnID), transactionID: AETransactionID(kAnyTransactionID))
    }

    private static func send(_ event: NSAppleEventDescriptor, timeout: TimeInterval) throws -> NSAppleEventDescriptor {
        let reply: NSAppleEventDescriptor
        do {
            reply = try event.sendEvent(options: [.waitForReply, .canInteract], timeout: timeout)
        } catch let error as NSError {
            throw Failure(code: error.code, message: nil)
        }
        let number = Int(reply.paramDescriptor(forKeyword: keyErrorNumber)?.int32Value ?? 0)
        if number != 0 {
            throw Failure(code: number, message: reply.paramDescriptor(forKeyword: keyErrorString)?.stringValue)
        }
        return reply
    }

    /// Keynote answers `open` with a reference to the new document. Some
    /// versions leave the class out of that reference, so rebuild it as
    /// `document id "…"` when Keynote gives an id.
    private static func documentReference(from reply: NSAppleEventDescriptor) throws -> NSAppleEventDescriptor {
        guard let returned = reply.paramDescriptor(forKeyword: keyDirectObject) else {
            throw Failure(code: -1708, message: nil)
        }
        guard let id = returned.forKeyword(code("seld"))?.stringValue else { return returned }
        let record = NSAppleEventDescriptor.record()
        record.setDescriptor(NSAppleEventDescriptor(typeCode: code("docu")), forKeyword: code("want"))
        record.setDescriptor(NSAppleEventDescriptor.null(), forKeyword: code("from"))
        record.setDescriptor(NSAppleEventDescriptor(enumCode: code("ID  ")), forKeyword: code("form"))
        record.setDescriptor(NSAppleEventDescriptor(string: id), forKeyword: code("seld"))
        return record.coerce(toDescriptorType: code("obj ")) ?? returned
    }

    /// Opens `input` in Keynote, exports it as PowerPoint or saves it as
    /// Keynote at `output`, then closes it without saving. Blocks the
    /// calling thread, so never call it on the main thread.
    static func convert(bundleID: String, input: URL, output: URL, toPowerPoint: Bool, timeout: TimeInterval = 300) throws {
        dispatchPrecondition(condition: .notOnQueue(.main))
        let keynote = NSAppleEventDescriptor(bundleIdentifier: bundleID)
        let open = event(keynote, "aevt", "odoc")
        open.setParam(NSAppleEventDescriptor(fileURL: input), forKeyword: keyDirectObject)
        let document = try documentReference(from: send(open, timeout: timeout))
        defer {
            let close = event(keynote, "core", "clos")
            close.setParam(document, forKeyword: keyDirectObject)
            close.setParam(NSAppleEventDescriptor(enumCode: code("no  ")), forKeyword: code("savo"))
            _ = try? send(close, timeout: 60)
        }
        let write = toPowerPoint ? event(keynote, "Knst", "expo") : event(keynote, "core", "save")
        write.setParam(document, forKeyword: keyDirectObject)
        write.setParam(NSAppleEventDescriptor(fileURL: output), forKeyword: code("kfil"))
        if toPowerPoint {
            write.setParam(NSAppleEventDescriptor(enumCode: code("Kppt")), forKeyword: code("exft"))
        }
        _ = try send(write, timeout: timeout)
    }
}
