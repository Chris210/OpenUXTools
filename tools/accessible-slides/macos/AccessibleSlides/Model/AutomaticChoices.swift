// SPDX-License-Identifier: GPL-3.0-or-later
// What Automatic mode does, as chosen in Settings › Automatic.

import Foundation

/// Settings › Automatic (Chris, 23 December 2026). The defaults are the app's
/// own choices; each can be changed. Used by the window's Automatic mode and,
/// for the list of changes, by the Make Slides Accessible action.
enum AutomaticChoices {
    /// Changes switched away from their default, by check id.
    static let changesKey = "automaticChanges"
    /// "write" (default) or "comments".
    static let uncheckedKey = "automaticUncheckedSuggestions"

    /// True when Automatic makes this change. Off by default only for the
    /// changes the catalogue keeps out of Automatic (adding a slide,
    /// softening brand colours).
    static func isOn(_ check: CheckDefinition) -> Bool {
        overrides[check.id] ?? check.automatic
    }

    static func set(_ check: CheckDefinition, on: Bool) {
        var changes = overrides
        changes[check.id] = on == check.automatic ? nil : on
        UserDefaults.standard.set(changes, forKey: changesKey)
    }

    private static var overrides: [String: Bool] {
        UserDefaults.standard.dictionary(forKey: changesKey) as? [String: Bool] ?? [:]
    }

    /// In the window, unchecked alt text and titles are written into the
    /// file by default. With this on, they are left as comments on their
    /// slides instead, as the Make Slides Accessible action always does.
    static var leavesSuggestionsAsComments: Bool {
        UserDefaults.standard.string(forKey: uncheckedKey) == "comments"
    }

    static func restoreDefaults() {
        UserDefaults.standard.removeObject(forKey: changesKey)
        UserDefaults.standard.removeObject(forKey: uncheckedKey)
    }
}
