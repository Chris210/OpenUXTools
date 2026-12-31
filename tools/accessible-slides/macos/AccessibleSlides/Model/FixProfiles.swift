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
        // Removing hidden text is also in the engine's "accessibility" preset (presets.ts): left alone, contrast fixes could reveal it.
        // PowerPoint's own checker calls a default section name an error.
        case .accessibleOnly: check.standard == .wcag || ["hidden-text", "section-names", "speaking-prompts"].contains(check.id)
        case .neurodivergentOnly: (check.standard == .neurodivergent || !check.helps.isEmpty) && check.defaultOn
        }
    }

    /// The settings it brings. The blue is a starting point: another colour
    /// chosen by hand does not turn the profile into Custom.
    var limits: Preset.Limits? { self == .neurodivergentOnly ? Preset.Limits(backgroundColour: "adhd") : nil }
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

    /// The answer to "Who is this for?" with this preset's id. The first and
    /// last answers are profiles built into the app.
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

    /// Whether a profile that comes with the app makes this change.
    func isOn(_ check: CheckDefinition, in catalogue: Catalogue) -> Bool {
        switch self {
        case .builtIn(let builtIn): builtIn.isOn(check)
        case .preset(let id): catalogue.presets.first { $0.id == id }?.isOn(check, at: catalogue.level) ?? check.defaultOn
        case .saved, .custom: check.defaultOn
        }
    }

    /// The switches this profile sets, and the limits it brings. Nil when it
    /// has gone, such as a saved profile that was removed. `custom` is the
    /// last set of switches that matched no profile.
    func values(in catalogue: Catalogue, saved: [SavedProfile], custom: SavedProfile?) -> (enabled: [String: Bool], limits: Preset.Limits?)? {
        func all(_ isOn: (CheckDefinition) -> Bool) -> [String: Bool] {
            Dictionary(uniqueKeysWithValues: catalogue.checks.map { ($0.id, isOn($0)) })
        }
        switch self {
        case .builtIn(let builtIn):
            return (all(builtIn.isOn), builtIn.limits)
        case .preset(let id):
            guard let preset = catalogue.presets.first(where: { $0.id == id }) else { return nil }
            return (all { preset.isOn($0, at: catalogue.level) }, preset.settings)
        case .saved, .custom:
            let own = if case .saved(let id) = self { saved.first { $0.id == id } } else { custom }
            guard let own else { return nil }
            return (all { own.enabled[$0.id] ?? $0.defaultOn }, own.limits)
        }
    }
}

/// The switches and settings as they are now, seen as a profile.
struct ProfileSwitches {
    /// The font is a person's own choice, asked for apart from the profile in
    /// setup, so on its own it does not make a profile Custom.
    private static let ownChoice = "dyslexia-font"

    let catalogue: Catalogue
    /// By check id. A check that is not here follows its default.
    let enabled: [String: Bool]
    let settings: EngineSettings

    func isOn(_ check: CheckDefinition) -> Bool { enabled[check.id] ?? check.defaultOn }

    /// Which profile the switches match. Changing any switch but the font by
    /// hand moves this to Custom.
    func choice(saved: [SavedProfile]) -> ProfileChoice {
        if let exact = builtInChoice(among: catalogue.checks) { return exact }
        if let match = saved.first(where: { profile in
            hasLimits(profile.limits) && catalogue.checks.allSatisfy { (profile.enabled[$0.id] ?? $0.defaultOn) == isOn($0) }
        }) { return .saved(match.id) }
        return builtInChoice(among: catalogue.checks.filter { $0.id != Self.ownChoice }) ?? .custom
    }

    private func builtInChoice(among checks: [CheckDefinition]) -> ProfileChoice? {
        for builtIn in BuiltInProfile.allCases where checks.allSatisfy({ builtIn.isOn($0) == isOn($0) }) {
            return .builtIn(builtIn)
        }
        // Audiences share their switches and differ only in their limits.
        return catalogue.reviewPresets.first { preset in
            hasLimits(preset.settings) && checks.allSatisfy { preset.isOn($0, at: catalogue.level) == isOn($0) }
        }.map { .preset($0.id) }
    }

    /// The checks to ask a person about, the same in both modes: those of the
    /// need they chose, and any they switched on themselves. The rest are
    /// still made, and are listed apart. `answer` is the preset the switches
    /// came from; without one, it is every change that is on.
    func listed(answer: String?) -> [String] {
        let on = catalogue.checks.filter(isOn)
        guard let preset = catalogue.presets.first(where: { $0.id == answer }) else { return on.map(\.id).sorted() }
        let own = on.filter { !ProfileChoice(presetID: preset.id).isOn($0, in: catalogue) }
        return preset.lists.union(own.map(\.id)).sorted()
    }

    private func hasLimits(_ limits: Preset.Limits?) -> Bool {
        limits.map { settings.applying($0) == settings } ?? true
    }

    /// The switches at another WCAG level. A profile stays the same profile;
    /// a switch nobody chose follows the new level's default. The font change
    /// is the same at every level, so its switch stays as it is.
    func moved(to level: WCAGLevel, choice: ProfileChoice) -> (catalogue: Catalogue, enabled: [String: Bool]) {
        var new = catalogue
        new.level = level
        var values = enabled
        for check in new.checks where check.id != Self.ownChoice {
            if case .builtIn(let builtIn) = choice {
                values[check.id] = builtIn.isOn(check)
            } else if case .preset(let id) = choice, let preset = new.presets.first(where: { $0.id == id }) {
                values[check.id] = preset.isOn(check, at: level)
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
        let known = catalogue.checks.filter { enabled[$0.id] != nil && $0.id != Self.ownChoice }
        let profile = BuiltInProfile.allCases.first { profile in known.allSatisfy { enabled[$0.id] == profile.isOn($0) } }
        let preset = catalogue.reviewPresets.first { preset in
            hasLimits(preset.settings) && known.allSatisfy { enabled[$0.id] == preset.isOn($0, at: catalogue.level) }
        }
        // AAA has every check, so the switches of the other levels are kept too.
        var values = enabled
        for check in catalogue.checks + catalogue.checks(at: .aaa) where values[check.id] == nil {
            values[check.id] = enabled.isEmpty ? check.defaultOn
                : profile?.isOn(check) ?? preset?.isOn(check, at: catalogue.level) ?? check.defaultOn
        }
        return values
    }

    /// Presets brought no background colour until 30 December 2026. The limits
    /// of the preset in use, when only its colour is missing, so an update adds
    /// the colour and does not turn the profile into Custom.
    func limitsMissingColour() -> Preset.Limits? {
        guard !enabled.isEmpty, settings.backgroundColour == EngineSettings.defaults.backgroundColour else { return nil }
        return catalogue.reviewPresets.first { preset in
            var old = preset.settings
            old.backgroundColour = nil
            return preset.settings.backgroundColour != nil && hasLimits(old)
                && catalogue.checks.allSatisfy { enabled[$0.id] == nil || enabled[$0.id] == preset.isOn($0, at: catalogue.level) }
        }?.settings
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
