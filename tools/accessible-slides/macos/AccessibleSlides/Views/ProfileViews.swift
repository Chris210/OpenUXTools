// SPDX-License-Identifier: GPL-3.0-or-later
// Fix profiles: a pop-up menu of built-in and saved profiles, a way to save
// the current switches under a name, and the Settings list where saved
// profiles are renamed, edited and removed. Saved profiles stay on this Mac.

import SwiftUI

/// Pop-up menu of profiles. Choosing one sets the switches; changing a switch
/// by hand shows Custom.
struct ProfilePicker: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        TitledMenu(title: "Fix profile") {
            Picker("Fix profile", selection: Binding(get: { model.profileChoice }, set: { model.choose($0) })) {
                ForEach(AppModel.BuiltInProfile.allCases) { profile in
                    Text(profile.label).controlText().tag(AppModel.ProfileChoice.builtIn(profile))
                }
                if !model.savedProfiles.isEmpty {
                    Divider()
                    ForEach(model.savedProfiles) { profile in
                        Text(profile.name).controlText().tag(AppModel.ProfileChoice.saved(profile.id))
                    }
                }
                Divider()
                Text("Custom").controlText().tag(AppModel.ProfileChoice.custom)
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
