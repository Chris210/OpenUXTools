// SPDX-License-Identifier: GPL-3.0-or-later
// Fix profiles: which changes each one makes, and which profile a set of
// switches is. AppModel keeps the switches; the rules are here.
//
// Foundation only, so it can be tested without a Mac (macos/Tests).

import Foundation

/// The profiles built into the app. rawValue is stored, so it stays English.
enum BuiltInProfile: String, CaseIterable, Identifiable {
    case both, accessibleOnly, neurodivergentOnly
    var id: String { rawValue }
    /// Every accessibility check is on unless the profile leaves them out.
    /// Neurodivergent changes follow their recommended defaults.
    func isOn(_ check: CheckDefinition) -> Bool {
        switch self {
        case .both: check.standard == .wcag || check.defaultOn
        case .accessibleOnly: check.standard == .wcag
        case .neurodivergentOnly: (check.standard == .neurodivergent || !check.helps.isEmpty) && check.defaultOn
        }
    }
}

/// A profile the person saved by name. Kept in this Mac's user defaults only.
struct SavedProfile: Codable, Identifiable, Hashable {
    var id = UUID()
    var name: String
    var enabled: [String: Bool]
    /// The limits of the preset it was saved from, if any.
    var limits: Preset.Limits?
}

enum ProfileChoice: Hashable {
    case builtIn(BuiltInProfile)
    /// The id of one of the catalogue's `reviewPresets`.
    case preset(String)
    case saved(UUID)
    case custom

    /// The answer to "Who is this for?" with this preset's id. Review Each
    /// Change has its own profiles for the first and last answers, which make
    /// every accessibility change.
    init(presetID: String) {
        switch presetID {
        case Preset.recommended: self = .builtIn(.both)
        case Preset.accessibility: self = .builtIn(.accessibleOnly)
        default: self = .preset(presetID)
        }
    }

    /// The preset with the same answer, if there is one.
    var presetID: String? {
        switch self {
        case .builtIn(.both): Preset.recommended
        case .builtIn(.accessibleOnly): Preset.accessibility
        case .preset(let id): id
        case .builtIn(.neurodivergentOnly), .saved, .custom: nil
        }
    }
}

/// The switches and settings as they are now, seen as a profile.
struct ProfileSwitches {
    let catalogue: Catalogue
    /// By check id. A check that is not here follows its default.
    let enabled: [String: Bool]
    let settings: EngineSettings

    func isOn(_ check: CheckDefinition) -> Bool { enabled[check.id] ?? check.defaultOn }

    /// Which profile the switches match. Changing a switch by hand moves
    /// this to Custom.
    func choice(saved: [SavedProfile]) -> ProfileChoice {
        for builtIn in BuiltInProfile.allCases where catalogue.checks.allSatisfy({ builtIn.isOn($0) == isOn($0) }) {
            return .builtIn(builtIn)
        }
        // Audiences share their switches and differ only in their limits.
        if let preset = catalogue.reviewPresets.first(where: { preset in
            hasLimits(preset.settings) && catalogue.checks.allSatisfy { preset.isOnInReview($0, at: catalogue.level) == isOn($0) }
        }) { return .preset(preset.id) }
        if let match = saved.first(where: { profile in
            hasLimits(profile.limits) && catalogue.checks.allSatisfy { (profile.enabled[$0.id] ?? $0.defaultOn) == isOn($0) }
        }) { return .saved(match.id) }
        return .custom
    }

    private func hasLimits(_ limits: Preset.Limits?) -> Bool {
        limits.map { settings.applying($0) == settings } ?? true
    }

    /// The switches at another WCAG level. A profile stays the same profile;
    /// a switch nobody chose follows the new level's default.
    func moved(to level: WCAGLevel, choice: ProfileChoice) -> (catalogue: Catalogue, enabled: [String: Bool]) {
        var new = catalogue
        new.level = level
        var values = enabled
        for check in new.checks {
            if case .builtIn(let builtIn) = choice {
                values[check.id] = builtIn.isOn(check)
            } else if case .preset(let id) = choice, let preset = new.presets.first(where: { $0.id == id }) {
                values[check.id] = preset.isOnInReview(check, at: level)
            } else if let before = catalogue.check(check.id), before.defaultOn != check.defaultOn, isOn(before) == before.defaultOn {
                values[check.id] = check.defaultOn
            }
        }
        return (new, values)
    }

    /// The saved switches (`enabled`) with every check the catalogue has.
    /// Checks added since they were saved follow the profile in use, so an
    /// update does not turn it into Custom.
    func completed() -> [String: Bool] {
        let profile = BuiltInProfile.allCases.first { profile in
            catalogue.checks.allSatisfy { enabled[$0.id] == nil || enabled[$0.id] == profile.isOn($0) }
        }
        let preset = catalogue.reviewPresets.first { preset in
            hasLimits(preset.settings)
                && catalogue.checks.allSatisfy { enabled[$0.id] == nil || enabled[$0.id] == preset.isOnInReview($0, at: catalogue.level) }
        }
        // AAA has every check, so the switches of the other levels are kept too.
        var values = enabled
        for check in catalogue.checks + catalogue.checks(at: .aaa) where values[check.id] == nil {
            values[check.id] = enabled.isEmpty ? check.defaultOn
                : profile?.isOn(check) ?? preset?.isOnInReview(check, at: catalogue.level) ?? check.defaultOn
        }
        return values
    }

    /// Reading level was made only at AAA until it joined A and AA as good
    /// practice. The switch saved for AAA must not turn a built-in profile
    /// into Custom, so once, at A or AA, it follows the profile in use.
    func withReadingLevelFromProfile() -> [String: Bool] {
        guard !enabled.isEmpty, let check = catalogue.check("reading-level"),
              let profile = BuiltInProfile.allCases.first(where: { profile in
                  catalogue.checks.allSatisfy { $0.id == check.id || enabled[$0.id] == nil || enabled[$0.id] == profile.isOn($0) }
              }) else { return enabled }
        var values = enabled
        values[check.id] = profile.isOn(check)
        return values
    }
}
