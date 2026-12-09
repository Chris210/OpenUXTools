// SPDX-License-Identifier: GPL-3.0-or-later
// Pro mode, step 3: Choose fixes. Two tabs (WCAG 2.2 AA and
// Neurodivergent-friendly), a switch per change, and a profile summary.

import AppKit
import SwiftUI
import UniformTypeIdentifiers

struct ChooseFixesView: View {
    @Environment(AppModel.self) private var model
    @State private var tab: Standard = .wcag

    var body: some View {
        if let catalogue = model.catalogue {
            let checks = catalogue.checks.filter { $0.standard == tab }
            VStack(alignment: .leading, spacing: OUX.space5) {
                PageHeading(
                    stepLabel: String(localized: "Step 3 of 5"),
                    title: String(localized: "Choose fixes"),
                    intro: String(localized: "Turn each change on or off. Changes marked “Needs your review” wait for your decision in Preview. Nothing is applied until you export.")
                )
                Picker("Standard", selection: $tab) {
                    Text("Accessibility (\(catalogue.checks.filter { $0.standard == .wcag }.count))").tag(Standard.wcag)
                    Text("Neurodivergent-friendly (\(catalogue.checks.filter { $0.standard == .neurodivergent }.count))").tag(Standard.neurodivergent)
                }
                .pickerStyle(.segmented)
                .labelsHidden()
                .fixedSize()

                ViewThatFits(in: .horizontal) {
                    HStack(alignment: .top, spacing: OUX.space6) {
                        settingsList(catalogue: catalogue).frame(minWidth: 460)
                        Aside(checks: checks, standard: tab).frame(width: 320)
                    }
                    VStack(alignment: .leading, spacing: OUX.space6) {
                        settingsList(catalogue: catalogue)
                        Aside(checks: checks, standard: tab)
                    }
                }
                StepActions(nextTitle: String(localized: "Preview Changes"), back: { model.back() }, next: { model.go(to: .preview) })
            }
        }
    }

    private func settingsList(catalogue: Catalogue) -> some View {
        VStack(alignment: .leading, spacing: OUX.space6) {
            ForEach(catalogue.groups.filter { $0.standard == tab }, id: \.name) { group in
                VStack(alignment: .leading, spacing: OUX.space3) {
                    GroupHeading(title: group.name, note: group.standard == .neurodivergent ? group.note : "")
                    Card {
                        let rows = catalogue.checks.filter { $0.group == group.name }
                        ForEach(rows) { check in
                            SettingRow(check: check)
                            if check.id != rows.last?.id { Divider() }
                        }
                    }
                }
            }
        }
    }
}

private struct SettingRow: View {
    @Environment(AppModel.self) private var model
    let check: CheckDefinition

    var body: some View {
        HStack(alignment: .center, spacing: OUX.space5) {
            VStack(alignment: .leading, spacing: OUX.space1) {
                Text(check.title).ouxFont(.bodyLarge, weight: .semibold)
                Text(description).ouxFont(.body).foregroundStyle(OUX.textMuted).readableWidth()
                HStack(spacing: OUX.space3) {
                    Text(check.reference).ouxFont(.body, weight: .bold).foregroundStyle(OUX.textMuted)
                    Badge(kind: BadgeKind(check.behaviour))
                }
                .padding(.top, OUX.space1)
                if model.isOn(check.id) { extraControl }
            }
            Spacer(minLength: 0)
            Toggle(check.title, isOn: model.binding(for: check.id))
                .toggleStyle(.switch)
                .labelsHidden()
                .accessibilityLabel(check.title)
                .accessibilityHint(check.description)
        }
        .padding(.horizontal, OUX.space5)
        .padding(.vertical, OUX.space4)
    }

    private var description: String {
        switch check.id {
        case "larger-text": "Raises body text to at least \(model.settings.minimumPointSize) pt. Slides that may now overflow are listed in the report."
        case "busy-slides": "Flags slides with more than \(model.settings.busySlideWords) words so you can decide where to split them."
        default: check.description
        }
    }

    @ViewBuilder private var extraControl: some View {
        @Bindable var model = model
        switch check.id {
        case "dyslexia-font":
            Picker("Font", selection: $model.settings.font) {
                ForEach(["Atkinson Hyperlegible Next", "Arial", "Verdana"], id: \.self) { Text($0).tag($0) }
            }
            .fixedSize()
            .padding(.top, OUX.space2)
        case "larger-text":
            Stepper("Minimum size: \(model.settings.minimumPointSize) pt", value: $model.settings.minimumPointSize, in: 18...40, step: 2)
                .ouxFont(.body)
                .padding(.top, OUX.space2)
        case "busy-slides":
            Stepper("Flag slides over \(model.settings.busySlideWords) words", value: $model.settings.busySlideWords, in: 20...150, step: 5)
                .ouxFont(.body)
                .padding(.top, OUX.space2)
        default:
            EmptyView()
        }
    }
}

private struct Aside: View {
    @Environment(AppModel.self) private var model
    let checks: [CheckDefinition]
    let standard: Standard
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var showSources = false

    var body: some View {
        let on = checks.filter { model.isOn($0.id) }
        VStack(alignment: .leading, spacing: OUX.space5) {
            Card {
                VStack(alignment: .leading, spacing: OUX.space3) {
                    Text("Profile").ouxFont(.heading).accessibilityAddTraits(.isHeader)
                    Picker("Fix profile", selection: Binding(get: { model.profile }, set: { model.apply(profile: $0) })) {
                        ForEach(AppModel.Profile.allCases) { profile in
                            Text(profile.label).tag(profile).disabled(profile == .custom)
                        }
                    }
                    HStack {
                        Button("Load Profile…", action: loadProfile)
                        Button("Save Profile…", action: saveProfile)
                    }
                    .controlSize(.large)
                }
                .padding(OUX.space5)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            Card {
                VStack(alignment: .leading, spacing: OUX.space3) {
                    Text("Summary").ouxFont(.heading).accessibilityAddTraits(.isHeader)
                    row(standard == .wcag ? String(localized: "WCAG checks on") : String(localized: "Changes on"), String(localized: "\(on.count) of \(checks.count)"))
                    row(String(localized: "Fix automatically"), String(localized: "\(on.filter { $0.behaviour == .auto }.count)"))
                    row(String(localized: "Need your review"), String(localized: "\(on.filter { $0.behaviour == .review }.count)"))
                    row(String(localized: "Flag only"), String(localized: "\(on.filter { $0.behaviour == .flag }.count)"))
                    Callout(text: standard == .wcag
                        ? String(localized: "WCAG 2.2 AA needs every applicable criterion. If you turn a check off, the export report says so.")
                        : String(localized: "These changes go beyond WCAG. They follow published guidance, and each one can be turned off."))
                }
                .padding(OUX.space5)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            Card {
                DisclosureGroup(isExpanded: sourcesBinding) {
                    VStack(alignment: .leading, spacing: OUX.space3) {
                        ForEach(sources) { source in
                            Text(source.reference)
                                .ouxFont(.small)
                                .multilineTextAlignment(.leading)
                                .frame(maxWidth: .infinity, alignment: .leading)
                        }
                        if standard == .wcag {
                            Text("Applied to slide decks using W3C’s WCAG2ICT guidance on non-web documents.")
                                .ouxFont(.small).foregroundStyle(OUX.textMuted)
                        }
                    }
                    .padding(.top, OUX.space3)
                    .frame(maxWidth: .infinity, alignment: .leading)
                } label: {
                    // The whole heading toggles, not just the chevron, so the target is large.
                    // Keyboard focus stays on the native disclosure triangle (one tab stop).
                    Button(action: toggleSources) {
                        Text("Sources").ouxFont(.heading)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .focusable(false)
                    .accessibilityAddTraits(.isHeader)
                }
                .padding(OUX.space5)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    /// Opens and closes the sources, without animation when Reduce Motion is on.
    private var sourcesBinding: Binding<Bool> {
        Binding(
            get: { showSources },
            set: { value in
                withAnimation(reduceMotion ? nil : .easeInOut(duration: 0.2)) { showSources = value }
            }
        )
    }

    private func toggleSources() {
        withAnimation(reduceMotion ? nil : .easeInOut(duration: 0.2)) { showSources.toggle() }
    }

    private var sources: [Source] {
        let ids = standard == .wcag ? ["wcag22", "wcag2ict"] : ["bda", "coga"]
        return (model.catalogue?.sources ?? []).filter { ids.contains($0.id) }
    }

    private func row(_ label: String, _ value: String) -> some View {
        HStack {
            Text(label).ouxFont(.body)
            Spacer()
            Text(value).ouxFont(.body, weight: .bold)
        }
        .accessibilityElement(children: .combine)
    }

    private func saveProfile() {
        let panel = NSSavePanel()
        panel.allowedContentTypes = [.json]
        panel.nameFieldStringValue = "accessible-slides-profile.json"
        guard panel.runModal() == .OK, let url = panel.url else { return }
        let profile: [String: Any] = ["enabled": model.enabled, "settings": ["font": model.settings.font, "minimumPointSize": model.settings.minimumPointSize, "busySlideWords": model.settings.busySlideWords, "language": model.settings.language]]
        if let data = try? JSONSerialization.data(withJSONObject: profile, options: [.prettyPrinted, .sortedKeys]) {
            try? data.write(to: url)
        }
    }

    private func loadProfile() {
        let panel = NSOpenPanel()
        panel.allowedContentTypes = [.json]
        guard panel.runModal() == .OK, let url = panel.url,
              let data = try? Data(contentsOf: url),
              let object = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
        else { return }
        if let enabled = object["enabled"] as? [String: Bool] {
            for (key, value) in enabled where model.catalogue?.check(key) != nil { model.enabled[key] = value }
        }
        if let settings = object["settings"] as? [String: Any],
           let json = try? JSONSerialization.data(withJSONObject: settings),
           let decoded = try? JSONDecoder().decode(EngineSettings.self, from: json) {
            model.settings = decoded
        }
    }
}
