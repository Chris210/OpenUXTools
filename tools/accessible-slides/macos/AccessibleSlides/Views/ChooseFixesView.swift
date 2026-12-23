// SPDX-License-Identifier: GPL-3.0-or-later
// Pro mode, step 2: Choose fixes. Two tabs (WCAG 2.2 AA and
// Neurodivergent-friendly), a switch per change, the fix profile at the
// top and a summary.

import AppKit
import SwiftUI
import UniformTypeIdentifiers

struct ChooseFixesView: View {
    @Environment(AppModel.self) private var model
    @State private var tab: Standard = .wcag
    @State private var query = ""

    var body: some View {
        if let catalogue = model.catalogue {
            let checks = catalogue.checks.filter { $0.standard == tab }
            VStack(alignment: .leading, spacing: OUX.space5) {
                PageHeading(
                    stepLabel: String(localized: "Step 2 of 4"),
                    title: String(localized: "Choose fixes"),
                    intro: String(localized: "Turn each change on or off. Changes marked “Needs your review” wait for your decision in Preview. Nothing is applied until you export.")
                )
                ConvertedFromPDFNote()
                IssueSummaryView()
                ProfileBox()
                HStack(spacing: OUX.space3) {
                    PillPicker(
                        label: String(localized: "Standard"),
                        selection: $tab,
                        options: [
                            .init(value: .wcag, title: String(localized: "Accessibility (\(catalogue.checks.filter { $0.standard == .wcag }.count))")),
                            .init(value: .neurodivergent, title: String(localized: "Neurodivergent-friendly (\(catalogue.checks.filter { $0.standard == .neurodivergent }.count))")),
                        ]
                    )
                    Spacer(minLength: OUX.space3)
                    // Search expand: finds a fix by name, description or reference.
                    ExpandingSearchField(text: $query, prompt: String(localized: "Find a fix"))
                }
                if !query.isEmpty, !checks.contains(where: { $0.matches(query) }) {
                    noMatches(catalogue: catalogue)
                }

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
                let rows = catalogue.checks.filter { $0.group == group.name && $0.matches(query) }
                if !rows.isEmpty {
                    VStack(alignment: .leading, spacing: OUX.space3) {
                        GroupHeading(title: group.name.regionalSpelling, note: group.standard == .neurodivergent ? group.note : "")
                        Card {
                            ForEach(rows) { check in
                                SettingRow(check: check)
                                if check.id != rows.last?.id { CardDivider() }
                            }
                        }
                    }
                }
            }
        }
    }

    /// Nothing on this tab matches the search. If the other tab has matches,
    /// a button goes there.
    @ViewBuilder
    private func noMatches(catalogue: Catalogue) -> some View {
        let other: Standard = tab == .wcag ? .neurodivergent : .wcag
        let elsewhere = catalogue.checks.contains { $0.standard == other && $0.matches(query) }
        HStack(spacing: OUX.space3) {
            Text("No fixes on this tab match “\(query)”.").ouxFont(.body).foregroundStyle(OUX.textMuted)
            if elsewhere {
                Button(other == .wcag
                       ? String(localized: "Show Matches on the Accessibility Tab")
                       : String(localized: "Show Matches on the Neurodivergent-friendly Tab")) {
                    tab = other
                }
            }
        }
    }
}

extension CheckDefinition {
    /// True when every search word appears in the fix's name, description,
    /// reference or group, ignoring case and accents. An empty search
    /// matches every fix.
    func matches(_ query: String) -> Bool {
        let words = query.split(whereSeparator: \.isWhitespace)
        guard !words.isEmpty else { return true }
        let text = [displayTitle, displayDescription, reference, group.regionalSpelling].joined(separator: " ")
        return words.allSatisfy { text.range(of: $0, options: [.caseInsensitive, .diacriticInsensitive]) != nil }
    }
}

private struct SettingRow: View {
    @Environment(AppModel.self) private var model
    let check: CheckDefinition

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space1) {
            HStack(alignment: .center, spacing: OUX.space5) {
                VStack(alignment: .leading, spacing: OUX.space1) {
                    Text(check.displayTitle).ouxFont(.bodyLarge, weight: .semibold)
                    Text(description).ouxFont(.body).foregroundStyle(OUX.textMuted).readableWidth()
                }
                Spacer(minLength: 0)
                Toggle(check.displayTitle, isOn: model.binding(for: check.id))
                    .toggleStyle(.squashSwitch(labelHidden: true))
                    .accessibilityLabel(check.displayTitle)
                    .accessibilityHint(check.displayDescription)
            }
            // The reference on the left, the flag on the right edge of the box.
            HStack(alignment: .center, spacing: OUX.space3) {
                Text(check.reference).ouxFont(.body, weight: .bold).foregroundStyle(OUX.textMuted)
                Spacer(minLength: OUX.space3)
                Badge(kind: BadgeKind(check.behaviour)).fixedSize()
            }
            .padding(.top, OUX.space1)
            if !check.helps.isEmpty { HelpsTags(helps: check.helps).padding(.top, OUX.space1) }
            // The background colour is its own choice, so it stays visible
            // when Soft background is off.
            if model.isOn(check.id) || check.id == "soft-background" { extraControl }
        }
        .padding(.horizontal, OUX.space5)
        .padding(.vertical, OUX.space4)
    }

    private var description: String {
        switch check.id {
        case "larger-text": String(localized: "Raises body text to at least \(model.settings.minimumPointSize) pt. Slides that may now overflow are listed in the report.")
        case "busy-slides": String(localized: "Flags slides with more than \(model.settings.busySlideWords) words or more than \(model.settings.busySlideObjects) objects (text boxes, pictures, charts, tables) so you can decide where to split them.")
        case "soft-background":
            // The slide background colour is chosen here, beside the change
            // that softens white backgrounds (one place for backgrounds).
            BackgroundColourControl()
                .padding(.top, OUX.space2)
        case "long-sentences": String(localized: "Lists sentences of more than \(model.settings.longSentenceWords) words so you can split them. Wording is never changed automatically.")
        default: check.displayDescription
        }
    }

    @ViewBuilder private var extraControl: some View {
        @Bindable var model = model
        switch check.id {
        case "dyslexia-font":
            Picker("Font", selection: $model.settings.font) {
                ForEach(model.fontChoices, id: \.self) { Text($0).tag($0) }
            }
            .fixedSize()
            .padding(.top, OUX.space2)
        case "larger-text":
            VStack(alignment: .leading, spacing: OUX.space2) {
                Stepper("Minimum size: \(model.settings.minimumPointSize) pt", value: $model.settings.minimumPointSize, in: 18...40, step: 2)
                    .ouxFont(.body)
                // Said where the numbers are set (moved from Settings).
                Text("The 24 pt minimum, the 40-word and 6-object busy slide thresholds and the 20-word sentence threshold are defaults chosen for this tool, not published thresholds.")
                    .ouxFont(.small)
                    .foregroundStyle(OUX.textMuted)
                    .readableWidth()
            }
            .padding(.top, OUX.space2)
        case "busy-slides":
            VStack(alignment: .leading, spacing: OUX.space2) {
                Stepper("Flag slides over \(model.settings.busySlideWords) words", value: $model.settings.busySlideWords, in: 20...150, step: 5)
                Stepper("Flag slides over \(model.settings.busySlideObjects) objects", value: $model.settings.busySlideObjects, in: 3...20, step: 1)
            }
            .ouxFont(.body)
            .padding(.top, OUX.space2)
        case "long-sentences":
            Stepper("Flag sentences over \(model.settings.longSentenceWords) words", value: $model.settings.longSentenceWords, in: 12...40, step: 1)
                .ouxFont(.body)
                .padding(.top, OUX.space2)
        default:
            EmptyView()
        }
    }
}

/// "Helps: Autistic, Dyslexic, ADHD": who a change mainly helps, from the
/// published guidance in the README. Plain text tags, read as one sentence by
/// VoiceOver. A grouping by need, not a diagnosis: every change can help anyone.
private struct HelpsTags: View {
    let helps: [Helps]

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: OUX.space2) {
            Text("Helps:").ouxFont(.small, weight: .bold).foregroundStyle(OUX.textMuted)
            ForEach(helps, id: \.self) { tag in
                Text(tag.label)
                    .ouxFont(.small)
                    .foregroundStyle(OUX.text)
                    .padding(.horizontal, OUX.space2)
                    .padding(.vertical, 2)
                    .overlay(RoundedRectangle(cornerRadius: OUX.radiusSmall).strokeBorder(OUX.border))
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(String(localized: "Helps: \(ListFormatter.localizedString(byJoining: helps.map(\.label)))"))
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
                    Text("Summary").ouxFont(.heading).accessibilityAddTraits(.isHeader)
                    row(standard == .wcag ? String(localized: "Accessibility checks on") : String(localized: "Changes on"), String(localized: "\(on.count) of \(checks.count)"))
                    row(String(localized: "Fix automatically"), String(localized: "\(on.filter { $0.behaviour == .auto }.count)"))
                    row(String(localized: "Need your review"), String(localized: "\(on.filter { $0.behaviour == .review }.count)"))
                    row(String(localized: "Flag only"), String(localized: "\(on.filter { $0.behaviour == .flag }.count)"))
                    Callout(text: standard == .wcag
                        ? String(localized: "Full accessibility needs every applicable check. If you turn a check off, the export report says so.")
                        : String(localized: "These changes go beyond accessibility requirements. They follow published guidance, and each one can be turned off."))
                }
                .padding(OUX.space5)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            Card {
                VStack(alignment: .leading, spacing: 0) {
                    DisclosureHeader(title: String(localized: "Sources"), count: sources.count, isExpanded: showSources, action: toggleSources)
                    if showSources {
                        Divider().padding(.vertical, OUX.space3)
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
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .transition(.opacity)
                    }
                }
                .padding(OUX.space5)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    /// Opens and closes the sources, without animation when Reduce Motion is on.
    private func toggleSources() {
        withAnimation(reduceMotion ? nil : .easeInOut(duration: 0.2)) { showSources.toggle() }
    }

    private var sources: [Source] {
        let ids = standard == .wcag ? ["wcag22", "wcag2ict"] : ["bda", "home-office", "coga", "dsm5", "otermans2026", "rello2017"]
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
}

/// The fix profile, at the top of Choose fixes, where it is applied.
/// Changing any switch makes the menu show Custom (or a saved profile
/// that matches exactly).
private struct ProfileBox: View {
    @Environment(AppModel.self) private var model

    private var catalogue: [CheckDefinition] { model.catalogue?.checks ?? [] }
    private var wcagTotal: Int { catalogue.filter { $0.standard == .wcag }.count }
    private var wcagOn: Int { catalogue.filter { $0.standard == .wcag && model.isOn($0.id) }.count }
    private var ndTotal: Int { catalogue.filter { $0.standard == .neurodivergent }.count }
    private var ndOn: Int { catalogue.filter { $0.standard == .neurodivergent && model.isOn($0.id) }.count }

    var body: some View {
        Card {
            VStack(alignment: .leading, spacing: OUX.space3) {
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: OUX.space3) {
                        picker
                        Spacer(minLength: OUX.space4)
                        buttons
                    }
                    VStack(alignment: .leading, spacing: OUX.space3) {
                        picker
                        buttons
                    }
                }
                Text(wcagOn == wcagTotal
                     ? String(localized: "All \(wcagTotal) accessibility checks and \(ndOn) of \(ndTotal) neurodivergent changes are on. You can change this before anything is applied.")
                     : String(localized: "\(wcagOn) of \(wcagTotal) accessibility checks and \(ndOn) of \(ndTotal) neurodivergent changes are on. You can change this before anything is applied."))
                    .ouxFont(.small)
                    .foregroundStyle(OUX.textMuted)
                    .readableWidth()
            }
            .padding(OUX.space5)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private var picker: some View {
        HStack(spacing: OUX.space3) {
            Image(systemName: "slider.horizontal.3")
                .foregroundStyle(OUX.textMuted)
                .accessibilityHidden(true)
            ProfilePicker()
                .controlSize(.large)
        }
    }

    // Files, so colleagues can share a profile.
    private var buttons: some View {
        HStack(spacing: OUX.space2) {
            SaveProfileButton()
            Button("Load from File…", action: loadProfile)
            Button("Save to File…", action: saveProfile)
        }
        .controlSize(.large)
        .fixedSize()
    }

    private func saveProfile() {
        let panel = NSSavePanel()
        panel.allowedContentTypes = [.json]
        panel.nameFieldStringValue = "accessible-slides-profile.json"
        guard panel.runModal() == .OK, let url = panel.url else { return }
        let profile: [String: Any] = ["enabled": model.enabled, "settings": ["font": model.settings.font, "minimumPointSize": model.settings.minimumPointSize, "busySlideWords": model.settings.busySlideWords, "busySlideObjects": model.settings.busySlideObjects, "longSentenceWords": model.settings.longSentenceWords]]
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
