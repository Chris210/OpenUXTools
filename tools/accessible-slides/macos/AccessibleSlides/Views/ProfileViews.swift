// SPDX-License-Identifier: GPL-3.0-or-later
// "Who is this for?": one question that decides which changes are made, asked
// before a deck is added. Below it, the menu that saves and loads fix
// profiles, and the Settings list where saved profiles are renamed, edited
// and removed. Saved profiles stay on this Mac.

import AppKit
import SwiftUI
import UniformTypeIdentifiers

/// The question, the follow-up for the needs that have one, and what the
/// answer does. Both modes and Shortcuts share the answer. Review Each Change
/// also offers the person's own profiles, and shows Custom once a switch or a
/// limit is changed by hand.
struct AudienceControl: View {
    @Environment(AppModel.self) private var model
    /// Automatic keeps its own changes to the switches (Settings › Automatic).
    var automatic = false
    @AppStorage(AutomaticChoices.presetKey) private var presetID = Preset.recommended
    /// Remembered across needs that have no follow-up, such as Low vision.
    @State private var audience = ""
    /// Bumped when a switch changes in Settings, which may be another window.
    @State private var version = 0

    private var presets: [Preset] { model.catalogue?.presets ?? [] }
    private var answer: ProfileChoice { automatic ? ProfileChoice(presetID: presetID) : model.profileChoice }
    private var preset: Preset? {
        presets.first { $0.id == answer.presetID } ?? (automatic ? presets.first : nil)
    }

    var body: some View {
        // An empty line's height, so the questions stand apart from the details.
        VStack(alignment: .leading, spacing: OUX.space5) {
            WrapRow(spacing: OUX.space4) {
                who
                if let preset, !preset.audience.isEmpty { place(preset) }
            }
            if let preset { PresetNotes(preset: preset, changed: automatic ? changed : 0) }
        }
        .ouxFont(.body)
        // Whatever ends the preset, such as changing a switch by hand.
        .onChange(of: preset?.audience, initial: true) { _, now in
            if let now, !now.isEmpty { audience = now }
        }
        .onReceive(NotificationCenter.default.publisher(for: UserDefaults.didChangeNotification).receive(on: RunLoop.main)) { _ in version += 1 }
    }

    private var changed: Int {
        _ = version
        return model.catalogue.map(AutomaticChoices.changedCount) ?? 0
    }

    /// One line for each need, so the place in use is kept when the need
    /// changes, and is not part of the choice shown.
    private var choice: Binding<ProfileChoice> {
        Binding(get: {
            guard let need = preset?.need, let first = presets.first(where: { $0.need == need && $0.first }) else { return answer }
            return ProfileChoice(presetID: first.id)
        }, set: { new in
            guard let need = presets.first(where: { $0.id == new.presetID })?.need,
                  let preset = model.catalogue?.preset(need: need, audience: audience) else { return model.choose(new) }
            model.choose(ProfileChoice(presetID: preset.id))
        })
    }

    private var who: some View {
        TitledMenu(title: "Who is this for?") {
            Picker("Who is this for?", selection: choice) {
                ForEach(presets.filter(\.first)) { preset in
                    Text(verbatim: preset.need.fromCatalogue).menuText().tag(ProfileChoice(presetID: preset.id))
                }
                if !automatic {
                    Text("Neurodivergent only").menuText().tag(ProfileChoice.builtIn(.neurodivergentOnly))
                    if !model.savedProfiles.isEmpty {
                        Section("My profiles") {
                            ForEach(model.savedProfiles) { profile in
                                Text(profile.name).menuText().tag(ProfileChoice.saved(profile.id))
                            }
                        }
                    }
                    if model.hasCustomProfile || model.profileChoice == .custom {
                        Divider()
                        Text("Custom").menuText().tag(ProfileChoice.custom)
                    }
                }
            }
        }
    }

    private func place(_ preset: Preset) -> some View {
        TitledMenu(title: "Where will they use it?") {
            Picker("Where will they use it?", selection: Binding(get: { preset.id }, set: { model.choose(ProfileChoice(presetID: $0)) })) {
                ForEach(presets.filter { $0.need == preset.need }) { Text(verbatim: $0.audience.fromCatalogue).menuText().tag($0.id) }
            }
        }
    }
}

/// The answer on one line at the top of Choose fixes, with a way to change it.
struct AudienceLine: View {
    @Environment(AppModel.self) private var model
    @Environment(\.ouxTextScale) private var scale
    @State private var isChanging = false

    var body: some View {
        WrapRow {
            Label {
                Text("For: \(model.profileLabel)").ouxFont(.body, weight: .semibold)
            } icon: {
                Image(systemName: "person.2").foregroundStyle(OUX.textMuted).accessibilityHidden(true)
            }
            Button { isChanging = true } label: { Text("Change…").controlText() }
                .accessibilityLabel(Text(verbatim: "\(String(localized: "Change…")), \(String(localized: "Who is this for?"))"))
                .popover(isPresented: $isChanging, arrowEdge: .bottom) {
                    AudienceControl()
                        .padding(OUX.space5)
                        .frame(width: 460 * min(scale, 1.5), alignment: .leading)
                        .followsAppTextSize()
                }
            ProfileMenu()
        }
        .controlSize(.large)
    }
}

/// Saves the current switches as a named profile, or as a file so colleagues
/// can share it, and loads one from a file.
private struct ProfileMenu: View {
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
            Text("The profile is added to the “Who is this for?” menu. You can rename, edit or remove it in Settings.")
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
