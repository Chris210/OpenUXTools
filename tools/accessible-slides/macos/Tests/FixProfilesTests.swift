// SPDX-License-Identifier: GPL-3.0-or-later
// Tests for FixProfiles.swift, with the engine's real list of changes.
// Run with macos/Tests/run.sh.

import Foundation

func check(_ passed: Bool, _ what: String) {
    print(passed ? "ok: \(what)" : "FAILED: \(what)")
    if !passed { exit(1) }
}
let samples = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
let catalogue = try JSONDecoder().decode(Catalogue.self, from: Data(contentsOf: samples.appendingPathComponent("catalogue.json")))
let settings = EngineSettings.defaults

func switches(_ enabled: [String: Bool], _ settings: EngineSettings = settings, in catalogue: Catalogue = catalogue) -> ProfileSwitches {
    ProfileSwitches(catalogue: catalogue, enabled: enabled, settings: settings)
}
func values(_ isOn: (CheckDefinition) -> Bool) -> [String: Bool] {
    Dictionary(uniqueKeysWithValues: catalogue.checks.map { ($0.id, isOn($0)) })
}

for profile in BuiltInProfile.allCases {
    check(switches(values(profile.isOn)).choice(saved: []) == .builtIn(profile), "\(profile) is recognised")
}
for preset in catalogue.reviewPresets {
    let own = switches(values { preset.isOnInReview($0, at: .aa) }, settings.applying(preset.settings))
    guard case .preset(let id) = own.choice(saved: []), let found = catalogue.presets.first(where: { $0.id == id }) else {
        check(false, "\(preset.id) is recognised as a preset"); continue
    }
    // Two presets can only be told apart by what they do.
    check(found.on == preset.on && settings.applying(found.settings) == settings.applying(preset.settings), "\(preset.id) is recognised")
}

var odd = values(BuiltInProfile.both.isOn)
let changed = catalogue.checks.filter { $0.standard == .wcag }.prefix(2)
for item in changed { odd[item.id] = false }
check(switches(odd).choice(saved: []) == .custom, "a switch changed by hand makes Custom")
let saved = SavedProfile(name: "Mine", enabled: odd)
check(switches(odd).choice(saved: [saved]) == .saved(saved.id), "a saved profile is recognised")
let limited = SavedProfile(name: "Large", enabled: odd, limits: Preset.Limits(minimumPointSize: 32))
check(switches(odd).choice(saved: [limited]) == .custom, "but not when its limits are missing")

// An update that adds a check.
for profile in BuiltInProfile.allCases {
    for newer in catalogue.checks {
        var old = values(profile.isOn)
        old[newer.id] = nil
        let completed = switches(old).completed()
        guard switches(completed).choice(saved: []) != .custom else { check(false, "adding \(newer.id) keeps \(profile)"); break }
    }
    check(true, "a check added by an update keeps \(profile)")
}
check(switches([:]).completed().allSatisfy { id, on in (catalogue.check(id) ?? catalogue.checks(at: .aaa).first { $0.id == id })?.defaultOn == on }, "with nothing saved, every check has its default")

// Another WCAG level.
for level in WCAGLevel.allCases {
    for profile in BuiltInProfile.allCases {
        let moved = switches(values(profile.isOn)).moved(to: level, choice: .builtIn(profile))
        check(moved.catalogue.level == level && switches(moved.enabled, in: moved.catalogue).choice(saved: []) == .builtIn(profile), "\(profile) stays itself at \(level.rawValue)")
    }
}
let atAAA = switches(odd).moved(to: .aaa, choice: .custom).enabled
check(changed.allSatisfy { atAAA[$0.id] == false }, "a switch turned off by hand stays off at another level")

// The one-time move of the reading level switch.
var stored = values(BuiltInProfile.accessibleOnly.isOn)
let reading = catalogue.check("reading-level")!
stored[reading.id] = !BuiltInProfile.accessibleOnly.isOn(reading)
check(switches(switches(stored).withReadingLevelFromProfile()).choice(saved: []) == .builtIn(.accessibleOnly), "the reading level switch follows the profile in use")
check(switches([:]).withReadingLevelFromProfile().isEmpty, "and is left alone when nothing is saved")

// "Who is this for?": both modes share one answer, stored as a preset's id.
for preset in catalogue.presets {
    check(ProfileChoice(presetID: preset.id).presetID == preset.id, "\(preset.id) is the same answer in both modes")
}
check(ProfileChoice(presetID: Preset.recommended) == .builtIn(.both), "Anyone makes every accessibility change in Review Each Change")
check(ProfileChoice.custom.presetID == nil && ProfileChoice.saved(UUID()).presetID == nil, "a person's own profile is not shared with Automatic")
