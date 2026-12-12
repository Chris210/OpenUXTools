// SPDX-License-Identifier: GPL-3.0-or-later
// Pro mode, steps 1 and 2: Import and Review issues.

import SwiftUI

struct ProScreens: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        switch model.step {
        case .importFile: ImportView()
        case .review: ReviewView()
        case .chooseFixes: ChooseFixesView()
        case .preview: PreviewView()
        case .export: ExportView()
        }
    }
}

// MARK: - Step 1: Import

struct ImportView: View {
    @Environment(AppModel.self) private var model

    private var wcagOn: Int { model.catalogue?.checks.filter { $0.standard == .wcag && model.isOn($0.id) }.count ?? 0 }
    private var ndOn: Int { model.catalogue?.checks.filter { $0.standard == .neurodivergent && model.isOn($0.id) }.count ?? 0 }
    private var ndTotal: Int { model.catalogue?.checks.filter { $0.standard == .neurodivergent }.count ?? 11 }
    private var wcagTotal: Int { model.catalogue?.checks.filter { $0.standard == .wcag }.count ?? 12 }

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space5) {
            PageHeading(
                stepLabel: String(localized: "Step 1 of 5"),
                title: String(localized: "Make a presentation accessible"),
                intro: String(localized: "Add a slide deck. Accessible Slides checks its accessibility and suggests neurodivergent-friendly changes. Nothing changes until you preview and export.")
            )
            DropZone(error: model.errorMessage, compact: true, onChoose: model.chooseFile, onDrop: model.open)
            // The profile is a pop-up menu with one line of counts under it.
            VStack(alignment: .leading, spacing: OUX.space2) {
                HStack(spacing: OUX.space3) {
                    Image(systemName: "slider.horizontal.3")
                        .foregroundStyle(OUX.textMuted)
                        .accessibilityHidden(true)
                    ProfilePicker()
                        .controlSize(.large)
                }
                Text(wcagOn == wcagTotal
                     ? String(localized: "All \(wcagTotal) accessibility checks and \(ndOn) of \(ndTotal) neurodivergent changes are on. You can change this before anything is applied.")
                     : String(localized: "\(wcagOn) of \(wcagTotal) accessibility checks and \(ndOn) of \(ndTotal) neurodivergent changes are on. You can change this before anything is applied."))
                    .ouxFont(.small)
                    .foregroundStyle(OUX.textMuted)
                    .readableWidth()
            }
            .padding(.horizontal, OUX.space4)
            .padding(.vertical, OUX.space3)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(OUX.surfaceSunken)
            .clipShape(RoundedRectangle(cornerRadius: OUX.radiusMedium))
            if !model.recents.isEmpty {
                VStack(alignment: .leading, spacing: OUX.space3) {
                    GroupHeading(title: String(localized: "Recent"))
                    Card {
                        ForEach(model.recents) { recent in
                            Button {
                                model.open(URL(fileURLWithPath: recent.path))
                            } label: {
                                HStack {
                                    Image(systemName: "doc.richtext").accessibilityHidden(true)
                                    VStack(alignment: .leading, spacing: 0) {
                                        Text(recent.name).ouxFont(.body, weight: .semibold)
                                        Text(recent.note).ouxFont(.small).foregroundStyle(OUX.textMuted)
                                    }
                                    Spacer()
                                    Image(systemName: "chevron.forward").foregroundStyle(OUX.textMuted).accessibilityHidden(true)
                                }
                                .padding(.horizontal, OUX.space4)
                                .frame(minHeight: 56)
                                .contentShape(Rectangle())
                            }
                            .buttonStyle(.plain)
                            if recent != model.recents.last { Divider() }
                        }
                    }
                }
            }
        }
    }
}

// MARK: - Step 2: Review issues

struct IssueGroup: Identifiable {
    let check: CheckDefinition
    let items: [Item]
    var id: String { check.id }
    var slides: [Int] { items.map(\.slide) }
    var severity: Severity { items.first?.severity ?? .suggestion }
    /// Neurodivergent-friendly changes are suggestions, whatever the engine says.
    var level: Severity { check.standard == .neurodivergent ? .suggestion : severity }
}

struct ReviewView: View {
    @Environment(AppModel.self) private var model
    @State private var filter = "all"

    private var groups: [IssueGroup] {
        guard let catalogue = model.catalogue, let analysis = model.analysis else { return [] }
        return catalogue.checks.compactMap { check in
            let items = analysis.items.filter { $0.checkId == check.id }
            return items.isEmpty ? nil : IssueGroup(check: check, items: items)
        }
    }

    private var filtered: [IssueGroup] {
        switch filter {
        case "wcag": groups.filter { $0.check.standard == .wcag }
        case "nd": groups.filter { $0.check.standard == .neurodivergent }
        default: groups
        }
    }

    var body: some View {
        if let analysis = model.analysis, let catalogue = model.catalogue {
            VStack(alignment: .leading, spacing: OUX.space5) {
                PageHeading(
                    stepLabel: String(localized: "Step 2 of 5"),
                    title: String(localized: "Review issues"),
                    intro: verdict(analysis)
                )
                if !groups.isEmpty { summary }
                HStack(spacing: OUX.space3) {
                    Text("Show").ouxFont(.body, weight: .semibold).accessibilityHidden(true)
                    Picker("Show", selection: $filter) {
                        Text("All (\(groups.count))").tag("all")
                        Text("Accessibility (\(groups.filter { $0.check.standard == .wcag }.count))").tag("wcag")
                        Text("Neurodivergent (\(groups.filter { $0.check.standard == .neurodivergent }.count))").tag("nd")
                    }
                    .pickerStyle(.segmented)
                    .labelsHidden()
                    .fixedSize()
                }
                if groups.isEmpty {
                    Callout(symbol: "checkmark.circle", title: String(localized: "No issues found"), text: String(localized: "Automatic checks found nothing to change. They cannot prove the deck is fully accessible, so still check it with a screen reader."))
                }
                ForEach(catalogue.groups, id: \.name) { group in
                    let rows = filtered.filter { $0.check.group == group.name }
                    if !rows.isEmpty {
                        VStack(alignment: .leading, spacing: OUX.space3) {
                            // WCAG principle notes stay on the Help and sources page.
                            GroupHeading(title: group.name.regionalSpelling, note: group.standard == .neurodivergent ? group.note : "")
                            Card {
                                ForEach(rows) { row in
                                    IssueRow(group: row)
                                    if row.id != rows.last?.id { Divider() }
                                }
                            }
                        }
                    }
                }
                StepActions(nextTitle: String(localized: "Choose Fixes"), back: { model.closeFile() }, next: { model.go(to: .chooseFixes) })
            }
        }
    }

    private func count(_ severity: Severity) -> Int { groups.filter { $0.level == severity }.count }
    private func count(_ behaviour: Behaviour) -> Int { groups.filter { $0.check.behaviour == behaviour }.count }

    /// One plain sentence: does the deck pass, and how much of it is affected.
    /// Counts are kinds of issue and slides, never one passed off as the other.
    private func verdict(_ analysis: AnalysisResult) -> String {
        let slides = analysis.summary.slidesWithIssues
        let total = analysis.slideCount
        if groups.isEmpty {
            return String(localized: "No issues found on any of the \(total) slides. Nothing has been changed.")
        }
        if count(.fail) > 0 {
            return String(localized: "This deck is not yet fully accessible. Slides with issues: \(slides) of \(total). Nothing has been changed yet.")
        }
        return String(localized: "No automatic check fails, but some items need checking. Slides with issues: \(slides) of \(total). Nothing has been changed yet.")
    }

    /// How serious each kind of issue is (the only thing shown in colour),
    /// kept apart from who fixes it.
    private var summary: some View {
        ViewThatFits(in: .horizontal) {
            HStack(alignment: .top, spacing: OUX.space4) { severityCard; fixerCard }
            VStack(alignment: .leading, spacing: OUX.space4) { severityCard; fixerCard }
        }
    }

    private var severityCard: some View {
        summaryCard(title: String(localized: "How serious"), rows: [Severity.fail, .review, .suggestion].map { level in
            (count(level), level.label, level.symbol, level.colour)
        })
    }

    private var fixerCard: some View {
        summaryCard(title: String(localized: "Who fixes it"), rows: [Behaviour.auto, .review, .flag].map { behaviour in
            (count(behaviour), behaviour.fixerLabel, behaviour.fixerSymbol, OUX.text)
        })
    }

    private func summaryCard(title: String, rows: [(Int, String, String, Color)]) -> some View {
        VStack(alignment: .leading, spacing: OUX.space3) {
            Text(title).ouxFont(.body, weight: .bold).accessibilityAddTraits(.isHeader)
            ForEach(rows.indices, id: \.self) { index in
                let row = rows[index]
                HStack(spacing: OUX.space3) {
                    Image(systemName: row.2).foregroundStyle(row.3).frame(width: 20).accessibilityHidden(true)
                    Text(row.1).ouxFont(.body)
                    Spacer(minLength: OUX.space4)
                    Text("\(row.0)").ouxFont(.bodyLarge, weight: .bold)
                }
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(String(localized: "\(row.1): \(row.0)"))
            }
            Text("Counts are kinds of issue. One kind can appear on many slides.")
                .ouxFont(.small).foregroundStyle(OUX.textMuted)
        }
        .padding(OUX.space5)
        .frame(minWidth: 280, maxWidth: .infinity, alignment: .leading)
        .background(OUX.surface)
        .clipShape(RoundedRectangle(cornerRadius: OUX.radiusMedium))
        .overlay(RoundedRectangle(cornerRadius: OUX.radiusMedium).strokeBorder(OUX.borderSubtle))
    }
}

extension Severity {
    /// One severity scale: red, orange, grey.
    var label: String {
        switch self {
        case .fail: String(localized: "Accessibility failure")
        case .review: String(localized: "Needs checking")
        case .suggestion: String(localized: "Suggestion")
        }
    }
    var colour: Color {
        switch self {
        case .fail: OUX.danger
        case .review: OUX.warning
        case .suggestion: OUX.textMuted
        }
    }
    var symbol: String {
        switch self {
        case .fail: "xmark.circle"
        case .review: "eye"
        case .suggestion: "lightbulb"
        }
    }
}

extension Behaviour {
    var fixerLabel: String {
        switch self {
        case .auto: String(localized: "The app fixes it")
        case .review: String(localized: "The app suggests, you check")
        case .flag: String(localized: "You fix it")
        }
    }
    var fixerSymbol: String {
        switch self {
        case .auto: "wand.and.stars"
        case .review: "person.crop.circle.badge.checkmark"
        case .flag: "hand.raised"
        }
    }
}

private struct IssueRow: View {
    let group: IssueGroup

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: OUX.space4) {
            Label(group.level.label, systemImage: group.level.symbol)
                .labelStyle(.iconOnly)
                .foregroundStyle(group.level.colour)
                .frame(width: 20)
            VStack(alignment: .leading, spacing: OUX.space1) {
                Text(group.check.displayTitle).ouxFont(.bodyLarge, weight: .semibold)
                Text("\(group.check.reference). \((group.items.first?.detail ?? "").regionalSpelling)")
                    .ouxFont(.body)
                    .foregroundStyle(OUX.textMuted)
                    .readableWidth()
                HStack(spacing: OUX.space3) {
                    Text(group.level.label).ouxFont(.small, weight: .bold).foregroundStyle(group.level.colour)
                    Label(group.check.behaviour.fixerLabel, systemImage: group.check.behaviour.fixerSymbol)
                        .ouxFont(.small)
                        .foregroundStyle(OUX.textMuted)
                }
            }
            Spacer(minLength: OUX.space4)
            Text(slideList(group.slides)).ouxFont(.small).foregroundStyle(OUX.textMuted)
        }
        .padding(.horizontal, OUX.space5)
        .padding(.vertical, OUX.space4)
        .accessibilityElement(children: .combine)
    }
}
