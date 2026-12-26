// SPDX-License-Identifier: GPL-3.0-or-later
// What Automatic mode does, as chosen in Settings › Automatic.

import Foundation

/// Settings › Automatic (Chris, 23 December 2026). The defaults are the app's
/// own choices; each can be changed. Used by the window's Automatic mode and,
/// for the list of changes, by the Make Slides Accessible action.
enum AutomaticChoices {
    /// The id of the chosen preset. Nothing is stored until one is chosen.
    static let presetKey = "automaticPreset"
    /// Changes switched away from the preset, by check id. They are kept when
    /// another preset is chosen, because the person made them on purpose.
    static let changesKey = "automaticChanges"
    /// "write" (default) or "comments".
    static let uncheckedKey = "automaticUncheckedSuggestions"

    /// The chosen preset, or the first one when none is chosen.
    static func preset(in catalogue: Catalogue) -> Preset? {
        let id = UserDefaults.standard.string(forKey: presetKey)
        return catalogue.presets.first { $0.id == id } ?? catalogue.presets.first
    }

    private static func presetMakes(_ id: String, in catalogue: Catalogue) -> Bool {
        preset(in: catalogue)?.on[catalogue.level.rawValue]?.contains(id) ?? false
    }

    /// True when Automatic makes this change.
    static func isOn(_ check: CheckDefinition, in catalogue: Catalogue) -> Bool {
        overrides[check.id] ?? presetMakes(check.id, in: catalogue)
    }

    static func set(_ check: CheckDefinition, on: Bool, in catalogue: Catalogue) {
        var changes = overrides
        changes[check.id] = on == presetMakes(check.id, in: catalogue) ? nil : on
        UserDefaults.standard.set(changes, forKey: changesKey)
    }

    /// How many switches the person has set differently from the preset.
    static func changedCount(in catalogue: Catalogue) -> Int {
        catalogue.checks.filter { isOn($0, in: catalogue) != presetMakes($0.id, in: catalogue) }.count
    }

    /// Every change, on or off, as the engine needs it.
    static func enabled(in catalogue: Catalogue) -> [String: Bool] {
        var enabled: [String: Bool] = [:]
        for check in catalogue.checks { enabled[check.id] = isOn(check, in: catalogue) }
        // These have no switch of their own, so only the preset can turn them off.
        for id in Catalogue.settingsOnly { enabled[id] = presetMakes(id, in: catalogue) }
        return enabled
    }

    /// The person's settings with the preset's limits. The text size is a
    /// minimum, so a larger one in Settings wins.
    static func settings(_ settings: EngineSettings, in catalogue: Catalogue) -> EngineSettings {
        guard let limits = preset(in: catalogue)?.settings else { return settings }
        var settings = settings
        settings.minimumPointSize = max(settings.minimumPointSize, limits.minimumPointSize ?? 0)
        settings.longSentenceWords = limits.longSentenceWords ?? settings.longSentenceWords
        settings.readingLimit = limits.readingLimit ?? settings.readingLimit
        return settings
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
        UserDefaults.standard.removeObject(forKey: presetKey)
        UserDefaults.standard.removeObject(forKey: changesKey)
        UserDefaults.standard.removeObject(forKey: uncheckedKey)
    }
}
