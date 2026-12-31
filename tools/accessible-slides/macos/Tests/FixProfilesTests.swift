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
let blue = catalogue.presets.first { $0.id == "adhd-university" }!.settings.backgroundColour
check(blue != nil && BuiltInProfile.neurodivergentOnly.limits?.backgroundColour == blue, "Neurodivergent only brings the ADHD preset's blue")
check(BuiltInProfile.neurodivergentOnly.isOn(catalogue.check("background-colour")!), "and makes the change that uses it")
check(BuiltInProfile.both.limits == nil && BuiltInProfile.accessibleOnly.limits == nil, "the other built-in profiles bring no colour")
for preset in catalogue.reviewPresets {
    let own = switches(values { preset.isOn($0, at: .aa) }, settings.applying(preset.settings))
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

// The font picked in setup stays with the profile picked next.
for preset in catalogue.presets {
    let choice = ProfileChoice(presetID: preset.id)
    let limits = settings.applying(preset.settings)
    var own = values { choice.isOn($0, in: catalogue) }
    own["dyslexia-font"]?.toggle()
    check(switches(own, limits).choice(saved: []) == choice, "\(preset.id) stays itself with another font choice")
    for level in WCAGLevel.allCases {
        let moved = switches(own, limits).moved(to: level, choice: choice)
        check(moved.enabled["dyslexia-font"] == own["dyslexia-font"] && switches(moved.enabled, limits, in: moved.catalogue).choice(saved: []) == choice, "and keeps both at \(level.rawValue)")
    }
    let mine = SavedProfile(name: "Mine", enabled: own, limits: preset.settings)
    check(switches(own, limits).choice(saved: [mine]) == .saved(mine.id), "but a profile saved with that font is recognised first")
    var old = own
    old["slide-titles"] = nil
    check(switches(old, limits).completed()["slide-titles"] == own["slide-titles"], "and an update that adds a check follows it")
}

// The one-time move of the reading level switch.
var stored = values(BuiltInProfile.accessibleOnly.isOn)
let reading = catalogue.check("reading-level")!
stored[reading.id] = !BuiltInProfile.accessibleOnly.isOn(reading)
check(switches(switches(stored).withReadingLevelFromProfile()).choice(saved: []) == .builtIn(.accessibleOnly), "the reading level switch follows the profile in use")
check(switches([:]).withReadingLevelFromProfile().isEmpty, "and is left alone when nothing is saved")

// "Who is this for?": the answer is stored as a preset's id.
for preset in catalogue.presets {
    check(ProfileChoice(presetID: preset.id).presetID == preset.id, "\(preset.id) is the same answer when it is read back")
    // The preset that Anyone and Accessibility only are built into the app as makes the same changes.
    let choice = ProfileChoice(presetID: preset.id)
    check(catalogue.checks.allSatisfy { choice.isOn($0, in: catalogue) == preset.isOn($0, at: .aa) }, "\(preset.id) makes the changes the engine gives it")
}
check(ProfileChoice.custom.presetID == nil && ProfileChoice.saved(UUID()).presetID == nil, "a person's own profile is not a preset")

// The one-time gift of a preset's background colour to a person who already used it.
for preset in catalogue.reviewPresets {
    var before = values { preset.isOn($0, at: .aa) }
    before["background-colour"] = nil
    var old = preset.settings
    old.backgroundColour = nil
    let given = switches(before, settings.applying(old)).limitsMissingColour()
    check(given == (preset.settings.backgroundColour == nil ? nil : preset.settings), "\(preset.id) is given its colour if it has one")
    guard let given else { continue }
    check(switches(before, settings.applying(given)).limitsMissingColour() == nil, "and only once")
    before["larger-text"]?.toggle()
    check(switches(before, settings.applying(old)).limitsMissingColour() == nil, "but Custom is left alone")
    let review = ReviewLimits(before: settings, limits: given)
    check(review.own(settings.applying(given)) == settings, "and the colour does not become the person's own setting")
}
check(switches([:]).limitsMissingColour() == nil, "nothing is given when nothing is saved")

// What a person is asked to check, the same in both modes.
let dyslexia = catalogue.presets.first { $0.id == "dyslexia-university" }!
let chosen = values { dyslexia.isOn($0, at: .aa) }
check(Set(switches(chosen).listed(answer: dyslexia.id)) == dyslexia.lists, "a preset lists what belongs to its need")
let extra = catalogue.checks.first { !dyslexia.isOn($0, at: .aa) }!
var more = chosen
more[extra.id] = true
check(Set(switches(more).listed(answer: dyslexia.id)) == dyslexia.lists.union([extra.id]), "and a change switched on by hand")
check(Set(switches(odd).listed(answer: nil)) == Set(catalogue.checks.map(\.id).filter { odd[$0] == true }), "a person's own profile lists every change that is on")

// What choosing a profile sets.
let named = SavedProfile(name: "Mine", enabled: ["text-contrast": false], limits: Preset.Limits(minimumPointSize: 30))
for choice in [ProfileChoice.builtIn(.both), .builtIn(.accessibleOnly), .builtIn(.neurodivergentOnly)] + catalogue.reviewPresets.map({ .preset($0.id) }) {
    let set = choice.values(in: catalogue, saved: [], custom: nil)!
    let now = switches(set.enabled, set.limits.map { settings.applying($0) } ?? settings).choice(saved: [])
    guard case .preset(let id) = choice, case .preset(let found) = now else { check(now == choice, "\(choice) sets its own switches"); continue }
    // Two presets can only be told apart by what they do.
    let a = catalogue.presets.first { $0.id == id }!, b = catalogue.presets.first { $0.id == found }!
    check(a.settings == b.settings && a.on == b.on, "\(id) sets its own switches")
}
let mine = ProfileChoice.saved(named.id).values(in: catalogue, saved: [named], custom: nil)
check(mine?.enabled["text-contrast"] == false && mine?.enabled.count == catalogue.checks.count && mine?.limits == named.limits, "a saved profile sets every switch and its limits")
check(ProfileChoice.saved(UUID()).values(in: catalogue, saved: [named], custom: named) == nil, "a removed profile sets nothing")
check(ProfileChoice.custom.values(in: catalogue, saved: [], custom: nil) == nil && ProfileChoice.custom.values(in: catalogue, saved: [], custom: named) != nil, "Custom needs something to bring back")

// Several profiles at once.
func copy(_ choice: ProfileChoice, own: EngineSettings = settings) -> CopyProfile {
    let set = choice.values(in: catalogue, saved: [named], custom: nil)!
    return CopyProfile(choices: [choice], name: "", catalogue: catalogue, enabled: set.enabled, settings: set.limits.map { own.applying($0) } ?? own,
                       limits: set.limits, answer: choice.presetID)
}
let each = ["dyslexia-university", "adhd-university", "low-vision"].map { copy(ProfileChoice(presetID: $0)) }
let all = CopyProfile(all: each, name: "", own: settings)
check(all.choices == each.flatMap(\.choices), "a copy for several profiles names them all")
check(catalogue.checks.allSatisfy { item in all.enabled[item.id] == each.contains { $0.enabled[item.id] == true } }, "it makes every change that any of them makes, and no other")
check(all.settings.minimumPointSize == each.map(\.settings.minimumPointSize).max(), "with the largest text")
check(all.settings.longSentenceWords == each.filter { $0.enabled["long-sentences"] == true }.map(\.settings.longSentenceWords).min(), "and the shortest sentences")
check(all.background != nil && all.background == each[0].background, "and the first one's background colour")
check(Set(all.listed) == each.reduce(into: Set<String>()) { $0.formUnion($1.listed) }, "a person is asked about everything that any of them asks about")
check(Set(CopyProfile(all: [each[0], copy(.saved(named.id))], name: "", own: settings).listed).isSuperset(of: each[0].listed), "a saved profile hides nothing from the list")
var ownLarge = settings
ownLarge.minimumPointSize = 60
check(CopyProfile(all: [copy(.builtIn(.both), own: ownLarge), each[0]], name: "", own: ownLarge).settings.minimumPointSize == 60, "a person's own larger text is kept")

// A change made by hand to the profiles together, then a copy for one of them.
check(!all.isChanged(in: all.enabled, all.settings), "profiles together are unchanged at first")
var byHand = all.enabled, larger = all.settings
byHand["text-contrast"] = false
larger.minimumPointSize += 4
var longer = all.settings
longer.longSentenceWords += 4
// A larger text size is a person's own minimum, as it is with one profile.
check(all.isChanged(in: byHand, all.settings) && all.isChanged(in: all.enabled, longer) && !all.isChanged(in: all.enabled, larger), "a switch or a limit counts as a change")
let after = each.map { $0.adjusted(from: all, to: byHand, larger) }
check(after.allSatisfy { $0.enabled["text-contrast"] == false }, "a change switched off is off in every copy")
for (one, now) in zip(each, after) {
    check(one.enabled.allSatisfy { id, on in id == "text-contrast" || now.enabled[id] == on }, "and nothing else in \(one.answer ?? "it") changes")
    let brought = one.settings.minimumPointSize == all.settings.minimumPointSize
    check(now.settings.minimumPointSize == (brought ? larger : one.settings).minimumPointSize, "a new limit reaches the profiles that had the old one")
}
