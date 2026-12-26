// SPDX-License-Identifier: GPL-3.0-or-later
// Fix profiles: a pop-up menu of built-in profiles, presets and saved
// profiles, with the preset's audience beside it, a way to save
// the current switches under a name, and the Settings list where saved
// profiles are renamed, edited and removed. Saved profiles stay on this Mac.

import SwiftUI

/// Pop-up menu of profiles, and one of audiences for the presets that have
/// them. Choosing one sets the switches and the preset's limits; changing any
/// of those by hand shows Custom.
struct ProfilePicker: View {
    @Environment(AppModel.self) private var model
    /// Remembered across profiles that have no audience.
    @State private var audience = ""

    private var presets: [Preset] { model.catalogue?.reviewPresets ?? [] }

    var body: some View {
        WrapRow(spacing: OUX.space4) {
            profiles
            if let preset = model.reviewPreset, !preset.audience.isEmpty {
                TitledMenu(title: "Audience") {
                    Picker("Audience", selection: Binding(get: { preset.id }, set: { model.choose(.preset($0)) })) {
                        ForEach(presets.filter { $0.need == preset.need }) { Text(verbatim: $0.audience.fromCatalogue).menuText().tag($0.id) }
                    }
                }
            }
        }
        // Whatever ends the preset, such as changing a switch by hand.
        .onChange(of: model.reviewPreset?.audience, initial: true) { _, now in
            if let now, !now.isEmpty { audience = now }
        }
    }

    /// The menu has one line for each need, so the audience in use is kept
    /// when the need changes, and is not part of the choice shown.
    private var choice: Binding<AppModel.ProfileChoice> {
        Binding(get: {
            guard let need = model.reviewPreset?.need, let first = presets.first(where: { $0.need == need && $0.first }) else { return model.profileChoice }
            return .preset(first.id)
        }, set: { new in
            guard case .preset(let id) = new, let need = presets.first(where: { $0.id == id })?.need,
                  let preset = model.catalogue?.preset(need: need, audience: audience) else { return model.choose(new) }
            model.choose(.preset(preset.id))
        })
    }

    private var profiles: some View {
        TitledMenu(title: "Fix profile") {
            Picker("Fix profile", selection: choice) {
                ForEach(AppModel.BuiltInProfile.allCases) { profile in
                    Text(profile.label).menuText().tag(AppModel.ProfileChoice.builtIn(profile))
                }
                Divider()
                ForEach(presets.filter(\.first)) { preset in
                    Text(verbatim: preset.need.fromCatalogue).menuText().tag(AppModel.ProfileChoice.preset(preset.id))
                }
                if !model.savedProfiles.isEmpty {
                    Divider()
                    ForEach(model.savedProfiles) { profile in
                        Text(profile.name).menuText().tag(AppModel.ProfileChoice.saved(profile.id))
                    }
                }
                Divider()
                Text("Custom").menuText().tag(AppModel.ProfileChoice.custom)
                    .disabled(!model.hasCustomProfile && model.profileChoice != .custom)
            }
        }
    }
}

/// Saves the current switches as a named profile.
struct SaveProfileButton: View {
    @Environment(AppModel.self) private var model
    @State private var isNaming = false
    @State private var name = ""

    var body: some View {
        Button {
            name = ""
            isNaming = true
        } label: {
            Text("Save as Profile…").controlText()
        }
        .alert("Save as Profile", isPresented: $isNaming) {
            TextField("Profile name", text: $name)
            Button("Save") { model.saveCurrentProfile(named: name) }
                .disabled(name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("The profile is added to the Fix profile menu. You can rename, edit or remove it in Settings.")
        }
    }
}

/// Removing a profile cannot be undone, so the button works only when
/// pressed and held (hold to confirm). With the keyboard or VoiceOver it
/// asks first in a dialogue instead (HIG, Alerts).
private struct RemoveProfileButton: View {
    @Environment(AppModel.self) private var model
    let profile: AppModel.SavedProfile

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
