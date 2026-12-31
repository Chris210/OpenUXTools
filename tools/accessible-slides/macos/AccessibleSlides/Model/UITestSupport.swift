// SPDX-License-Identifier: GPL-3.0-or-later
// Hooks for the UI tests in UITests/, in Debug builds only.
//
// A UI test cannot click through Finder or the folder picker, so the test
// tells the app which deck to open and which folder to save in, through
// environment variables. Release builds compile none of this: every value
// below is fixed to "off", so nothing a person does can reach these hooks.

import Foundation

enum UITestSupport {
    #if DEBUG
    private static var environment: [String: String] { ProcessInfo.processInfo.environment }

    /// True when the app was launched by the UI tests.
    static var isActive: Bool { environment["EVERYSLIDE_UI_TESTING"] == "1" }

    /// Gives the run empty settings of its own, before anything reads them, so
    /// a test never changes the profiles and choices of the person at the Mac.
    /// Launch arguments still come first. Everything asks for the standard
    /// settings, SwiftUI included, so the answer is changed in that one place.
    static func useOwnSettings() {
        let name = "org.openuxtools.accessibleslides.uitests"
        guard isActive, let own = UserDefaults(suiteName: name),
              let standard = class_getClassMethod(UserDefaults.self, #selector(getter: UserDefaults.standard)) else { return }
        own.removePersistentDomain(forName: name)
        let answer: @convention(block) (AnyObject) -> UserDefaults = { _ in own }
        method_setImplementation(standard, imp_implementationWithBlock(answer))
    }

    /// The deck, or folder of decks, to open at launch, as if it had been dropped on the window.
    static var fileToOpen: URL? {
        guard isActive, let path = environment["EVERYSLIDE_UI_TEST_OPEN"], !path.isEmpty else { return nil }
        return URL(fileURLWithPath: path)
    }

    /// The folder to save in, instead of asking with the folder picker.
    static var exportFolder: URL? {
        guard isActive, let path = environment["EVERYSLIDE_UI_TEST_EXPORT_FOLDER"], !path.isEmpty else { return nil }
        let folder = URL(fileURLWithPath: path, isDirectory: true)
        // The test runner's sandbox cannot make it.
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        return folder
    }

    /// Makes a copy as the Shortcuts action does, from a deck put in the folder to save in.
    @MainActor static func runShortcut() {
        guard isActive, let path = environment["EVERYSLIDE_UI_TEST_SHORTCUT"], let folder = exportFolder else { return }
        let deck = folder.appendingPathComponent("problem-deck.pptx")
        Task {
            do {
                try FileManager.default.copyItem(at: URL(fileURLWithPath: path), to: deck)
                _ = try await AutomaticPipeline.makeAccessible(deck)
            } catch {
                try? Data("\(error)".utf8).write(to: folder.appendingPathComponent("error.txt"))
            }
        }
    }
    #else
    static let isActive = false
    static let fileToOpen: URL? = nil
    static let exportFolder: URL? = nil
    static func runShortcut() {}
    static func useOwnSettings() {}
    #endif
}
