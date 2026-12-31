// SPDX-License-Identifier: GPL-3.0-or-later
// The profiles: ticked in setup, in Settings and, for one presentation, in
// Review Each Change. Elsewhere they are named, with a way to change them.
// Below them, the menu that saves and loads fix profiles, and the Settings
// list where saved profiles are renamed, edited and removed. Saved profiles
// stay on this Mac.

import AppKit
import SwiftUI
import UniformTypeIdentifiers

/// Who slides are for, in setup and Settings. Both modes and Shortcuts share
/// the answer. It shows Custom once a switch other than the font, or a limit,
/// is changed by hand, unless several profiles are ticked.
struct AudienceControl: View {
    @Environment(AppModel.self) private var model

    /// Anyone already covers everybody, and Custom is a set of its own, so here
    /// each is ticked alone. With nothing ticked, it is Anyone again.
    private var ticked: Binding<Set<ProfileChoice>> {
        Binding(get: { Set(model.profileChoices) }, set: { new in
            let alone: Set<ProfileChoice> = [.builtIn(.both), .custom]
            let added = new.subtracting(model.profileChoices)
            let next = added.isDisjoint(with: alone) ? new.subtracting(alone) : added
            model.choose(next.isEmpty ? [.builtIn(.both)] : next)
        })
    }

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space5) {
            ProfileTicks(ticked: ticked)
            PlaceMenu(ticked: ticked)
            ProfileNotes(ticked: ticked.wrappedValue, isForBothModes: true)
            Text("A preset is a starting point. What helps differs from person to person, so ask your audience where you can.")
                .ouxFont(.small)
                .foregroundStyle(OUX.textMuted)
                .fixedSize(horizontal: false, vertical: true)
        }
        .ouxFont(.body)
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// A tick for each profile, with the background colour it brings.
struct ProfileTicks: View {
    @Environment(AppModel.self) private var model
    @Binding var ticked: Set<ProfileChoice>

    var body: some View {
        let all = model.copyProfiles(with: ticked)
        VStack(alignment: .leading, spacing: OUX.space3) {
            ForEach(all) { profile in
                Toggle(isOn: tick(profile.choices[0], in: $ticked)) {
                    HStack(spacing: OUX.space2) {
                        Text(verbatim: profile.name)
                        if let rgb = profile.background.flatMap(SlideBackground.init(rawValue:))?.rgb {
                            Circle().fill(Color(red: rgb.r, green: rgb.g, blue: rgb.b)).strokeBorder(OUX.border)
                                .frame(width: 16, height: 16)
                                .accessibilityHidden(true)
                        }
                    }
                }
                .toggleStyle(.squashCheckbox)
                // The first is Anyone.
                .accessibilityIdentifier("profile-\(all.firstIndex { $0.id == profile.id } ?? 0)")
            }
            if all.contains(where: { $0.background != nil }) {
                Text("A circle shows the background colour that the profile gives every slide.")
                    .ouxFont(.small).foregroundStyle(OUX.textMuted)
            }
        }
    }
}

func tick<Value: Hashable & Sendable>(_ value: Value, in set: Binding<Set<Value>>, inverted: Bool = false) -> Binding<Bool> {
    Binding(get: { set.wrappedValue.contains(value) != inverted },
            set: { if $0 != inverted { set.wrappedValue.insert(value) } else { set.wrappedValue.remove(value) } })
}

/// Where the slides will be used, when a ticked profile has a version for each place.
struct PlaceMenu: View {
    @Environment(AppModel.self) private var model
    @Binding var ticked: Set<ProfileChoice>

    var body: some View {
        let presets = model.catalogue?.presets ?? []
        if let now = presets.first(where: { !$0.audience.isEmpty && ticked.contains(ProfileChoice(presetID: $0.id)) }) {
            TitledMenu(title: "Where will they use it?") {
                Picker("Where will they use it?", selection: Binding(get: { now.audience }, set: { place in
                    ticked = model.moving(ticked, to: place)
                })) {
                    ForEach(presets.filter { $0.need == now.need }) { Text(verbatim: $0.audience.fromCatalogue).menuText().tag($0.audience) }
                }
            }
        }
    }
}

/// What the ticked profiles do: the description of one, or how several are combined.
struct ProfileNotes: View {
    @Environment(AppModel.self) private var model
    let ticked: Set<ProfileChoice>
    /// In setup and Settings, where Automatic, which makes no copy for them all, is meant too.
    var isForBothModes = false

    var body: some View {
        if ticked.count > 1 {
            let colours = model.copyProfiles(with: ticked).filter { ticked.isSuperset(of: $0.choices) && $0.background != nil }
            VStack(alignment: .leading, spacing: OUX.space2) {
                if isForBothModes { Text("Automatic makes a copy for each profile. Review Each Change can also make one for them all, and Shortcuts always does.") }
                Text("One copy for all the profiles has every change that any of them needs, with the largest text and the strictest limits.")
                if let first = colours.first, Set(colours.map(\.background)).count > 1 {
                    Text("The profiles have different background colours, and a slide can have only one. The combined copy uses the colour for \(first.name.replacing(" ", with: "\u{A0}")).")
                }
            }
            .ouxFont(.body)
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .leading)
        } else if let id = ticked.first?.presetID, let preset = model.catalogue?.presets.first(where: { $0.id == id }) {
            PresetNotes(preset: preset)
        }
    }
}

/// Names the profiles in use, with a way to change them: in Settings for
/// Automatic, on the step before for Review Each Change.
struct AudienceLine<Extra: View>: View {
    @Environment(AppModel.self) private var model
    @Environment(\.ouxTextScale) private var scale
    let title: String
    let change: () -> Void
    @ViewBuilder var extra: Extra

    var body: some View {
        TextWithControls(scale: scale, centred: true) {
            HStack(spacing: OUX.space3) {
                Image(systemName: "person.2").ouxFont(.heading).foregroundStyle(OUX.accentText).accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 0) {
                    Text(verbatim: title).ouxFont(.small).foregroundStyle(OUX.textMuted)
                    Text(verbatim: model.profileLabel).ouxFont(.bodyLarge, weight: .bold)
                    if model.hasOwnChanges { Text("With your own changes").ouxFont(.small).foregroundStyle(OUX.textMuted) }
                }
                .fixedSize(horizontal: false, vertical: true)
                .multilineTextAlignment(.leading)
            }
            .accessibilityElement(children: .combine)
            .accessibilityIdentifier("audience-line")
            HStack(spacing: OUX.space3) {
                Button(action: change) { Text("Change…").controlText() }
                    .accessibilityLabel(Text(verbatim: "\(String(localized: "Change…")), \(title)"))
                    .accessibilityIdentifier("audience-change")
                extra
            }
        }
        .controlSize(.large)
    }
}

/// Saves the current switches as a named profile, or as a file so colleagues
/// can share it, and loads one from a file.
struct ProfileMenu: View {
    @Environment(AppModel.self) private var model
    @State private var isNaming = false
    @State private var name = ""

    var body: some View {
        Menu {
            Button("Save as Profile…") {
                name = ""
                isNaming = true
            }
            Divider()
            Button("Load from File…", action: loadProfile)
            Button("Save to File…", action: saveProfile)
        } label: {
            Text("Profile").menuText()
        }
        .menuTextSize()
        .fixedSize()
        .alert("Save as Profile", isPresented: $isNaming) {
            TextField("Profile name", text: $name)
            Button("Save") { model.saveCurrentProfile(named: name) }
                .disabled(name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("The profile is added to the list of profiles. You can rename, edit or remove it in Settings.")
        }
    }

    private func saveProfile() {
        let panel = NSSavePanel()
        panel.allowedContentTypes = [.json]
        panel.nameFieldStringValue = "accessible-slides-profile.json"
        guard panel.runModal() == .OK, let url = panel.url else { return }
        do {
            try ProfileFile.data(enabled: model.enabled, settings: model.settings).write(to: url, options: .atomic)
        } catch {
            NSAlert(error: error).runModal()
        }
    }

    private func loadProfile() {
        let panel = NSOpenPanel()
        panel.allowedContentTypes = [.json]
        guard panel.runModal() == .OK, let url = panel.url else { return }
        do {
            try model.loadProfile(from: Data(contentsOf: url))
        } catch {
            NSAlert(error: error).runModal()
        }
    }
}

/// Removing a profile cannot be undone, so the button works only when
/// pressed and held (hold to confirm). With the keyboard or VoiceOver it
/// asks first in a dialogue instead (HIG, Alerts).
private struct RemoveProfileButton: View {
    @Environment(AppModel.self) private var model
    let profile: SavedProfile

    var body: some View {
        HoldToConfirmButton(
            title: String(localized: "Remove Profile"),
            confirmTitle: String(localized: "Remove “\(profile.name)”?")
        ) {
            model.deleteProfile(profile.id)
        }
    }
}

/// Settings section: rename, edit or remove saved profiles.
struct SavedProfilesSection: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        Section("Saved fix profiles") {
            if model.savedProfiles.isEmpty {
                Text("No saved profiles yet. To save one, set the switches on the Choose fixes step, then choose Save as Profile…")
                    .noteStyle()
            }
            ForEach(model.savedProfiles) { saved in
                let profile = model.savedProfile(saved)
                DisclosureGroup {
                    TextField("Name", text: profile.name)
                    if let catalogue = model.catalogue {
                        ForEach(catalogue.checks, id: \.id) { check in
                            Toggle(check.displayTitle, isOn: Binding(
                                get: { profile.wrappedValue.enabled[check.id] ?? check.defaultOn },
                                set: { profile.wrappedValue.enabled[check.id] = $0 }
                            ))
                        }
                    }
                    RemoveProfileButton(profile: saved)
                } label: {
                    Text(saved.name)
                }
            }
        }
    }
}
