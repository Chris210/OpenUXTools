// SPDX-License-Identifier: GPL-3.0-or-later
// EverySlide 1.0.7 and earlier ran in the App Sandbox, so macOS kept their
// settings inside the app's container. From 1.0.8 the app is not sandboxed,
// because LibreOffice cannot convert files when it is started from a
// sandboxed app: it inherits the sandbox and quits, and macOS drops its
// command-line options when a sandboxed app opens it as a separate app.
// This copies the old settings (Settings choices, recent files, saved fix
// profiles) across once, so nobody loses them when they update. Nothing is
// sent anywhere and the old copy is left as it was.

import Foundation

enum SandboxMigration {
    private static let doneKey = "importedSandboxedSettings"

    /// Copies settings from the old sandbox container into the app's normal
    /// settings, once. Settings that already exist are kept as they are.
    @discardableResult
    static func importSandboxedSettings() -> Bool {
        let defaults = UserDefaults.standard
        // Still sandboxed (for example a build with the sandbox switched back
        // on): the container is already where settings live.
        guard ProcessInfo.processInfo.environment["APP_SANDBOX_CONTAINER_ID"] == nil,
              !defaults.bool(forKey: doneKey), !UITestSupport.isActive,
              let bundleID = Bundle.main.bundleIdentifier else { return false }
        let old = FileManager.default.homeDirectoryForCurrentUser
            .appendingPathComponent("Library/Containers/\(bundleID)/Data/Library/Preferences/\(bundleID).plist")
        defer { defaults.set(true, forKey: doneKey) }
        guard let data = try? Data(contentsOf: old),
              let values = try? PropertyListSerialization.propertyList(from: data, format: nil) as? [String: Any]
        else { return false }
        var copied = false
        for (key, value) in values where defaults.object(forKey: key) == nil {
            // Sparkle and AppKit keep their own state; copy only the app's.
            if key.hasPrefix("NS") || key.hasPrefix("Apple") || key.hasPrefix("com.apple.") { continue }
            defaults.set(value, forKey: key)
            copied = true
        }
        return copied
    }
}
