// SPDX-License-Identifier: GPL-3.0-or-later
// The choices in Settings › Automatic, and the last answer to "Who is this
// for?". The switches themselves are AppModel's, shared by both modes and the
// Make Slides Accessible action (Chris, 27 December 2026).

import Foundation

enum AutomaticChoices {
    /// "write" (default) or "comments".
    static let uncheckedKey = "automaticUncheckedSuggestions"

    /// The last answer to "Where will they use it?".
    static let audienceKey = "audience"
    /// The profiles chosen in setup or Settings, as JSON.
    static let profilesKey = "chosenProfiles"
    static let asksWhereKey = "automaticAsksWhereToSave"

    /// On unless switched off. Automatic then saves beside the original.
    static var asksWhereToSave: Bool { UserDefaults.standard.object(forKey: asksWhereKey) as? Bool ?? true }

    /// In the window, unchecked alt text and titles are written into the
    /// file by default. With this on, they are left as comments on their
    /// slides instead, as the Make Slides Accessible action always does.
    static var leavesSuggestionsAsComments: Bool {
        UserDefaults.standard.string(forKey: uncheckedKey) == "comments"
    }
}

/// The preset the switches came from. It is kept when a switch is then changed
/// by hand, so the app still knows which items belong to the profile. Several
/// have commas between them. Nil for a person's own profile.
enum ProfileAnswer {
    static let key = "automaticPreset"
    /// Set once the preset in use has been given its background colour (see `limitsMissingColour`).
    static let hasColourKey = "presetHasBackgroundColour"
    static var last: String? {
        get { UserDefaults.standard.string(forKey: key) }
        set { UserDefaults.standard.set(newValue, forKey: key) }
    }
}

/// Until 1.1.0 Automatic had switches of its own. For a person who last used
/// Automatic, they become the shared ones, once.
enum OldAutomaticChoices {
    private static let doneKey = "sharesProfileBetweenModes"
    private static let changesKey = "automaticChanges"

    static var isDone: Bool { UserDefaults.standard.bool(forKey: doneKey) }

    static func saved(in catalogue: Catalogue) -> (enabled: [String: Bool], limits: Preset.Limits?)? {
        let defaults = UserDefaults.standard
        guard !isDone, defaults.string(forKey: "mode") != Mode.pro.rawValue,
              ProfileAnswer.last != nil || defaults.object(forKey: changesKey) != nil else { return nil }
        let id = ProfileAnswer.last ?? Preset.recommended
        guard let preset = catalogue.presets.first(where: { $0.id == id }) else { return nil }
        let changes = defaults.dictionary(forKey: changesKey) as? [String: Bool] ?? [:]
        let values = catalogue.checks.map { ($0.id, changes[$0.id] ?? ProfileChoice(presetID: id).isOn($0, in: catalogue)) }
        return (Dictionary(uniqueKeysWithValues: values), preset.settings)
    }

    static func forget() {
        UserDefaults.standard.set(true, forKey: doneKey)
        UserDefaults.standard.removeObject(forKey: changesKey)
    }
}
