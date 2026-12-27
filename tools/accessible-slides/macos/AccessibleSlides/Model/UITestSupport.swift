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

    /// The deck to open at launch, as if it had been dropped on the window.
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
    #else
    static let isActive = false
    static let fileToOpen: URL? = nil
    static let exportFolder: URL? = nil
    #endif
}
