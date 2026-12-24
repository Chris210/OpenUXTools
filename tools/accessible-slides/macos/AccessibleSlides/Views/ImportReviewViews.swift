// SPDX-License-Identifier: GPL-3.0-or-later
// Pro mode, Import and issue summary.

import AppKit
import SwiftUI

struct ProScreens: View {
    @Environment(AppModel.self) private var model
    @Environment(\.layoutDirection) private var layoutDirection
    /// The step on screen. It follows `model.step` inside an animation, so
    /// each new step arrives from the side it comes from (see `page`).
    @State private var shown: ProStep?
    @State private var forward = true

    var body: some View {
        let step = shown ?? model.step
        ZStack(alignment: .topLeading) {
            Group {
                switch step {
                case .importFile: ImportView()
                case .chooseFixes: ChooseFixesView()
                case .preview: PreviewView()
                case .export: ExportView()
                }
            }
            .id(step)
            .transition(.page(forward: forward, layoutDirection: layoutDirection))
        }
        .onChange(of: model.step) { old, new in
            forward = new > old
            withAnimation(OUXMotion.page) { shown = new }
            // The Continue button stays where it is while the page changes
            // around it, so VoiceOver is told which step this is (WCAG 2.2
            // SC 4.1.3). Opening a file already says what was found, and
            // closing one goes back to the start.
            if old != .importFile, new != .importFile {
                model.announce(String(localized: "Step \(new.rawValue + 1), \(new.title)"))
            }
        }
    }
}

// MARK: - Step 1: Import

struct ImportView: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space5) {
            PageHeading(
                stepLabel: String(localized: "Step 1 of 4"),
                title: String(localized: "Make your presentation accessible"),
                intro: String(localized: "Add a slide deck. EverySlide checks its accessibility and suggests neurodivergent-friendly changes. Nothing changes until you preview and export.")
            )
            DropZone(error: model.errorMessage, compact: true, onChoose: model.chooseFile, onDrop: model.open)
            PDFConversionOffer()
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
                            .buttonStyle(HoverRowStyle())
                            // Secondary actions on Control-click, as in Finder.
                            .contextMenu {
                                Button("Open") { model.open(URL(fileURLWithPath: recent.path)) }
                                Button("Show in Finder") {
                                    NSWorkspace.shared.activateFileViewerSelecting([URL(fileURLWithPath: recent.path)])
                                }
                            }
                            if recent != model.recents.last { CardDivider() }
                        }
                    }
                }
            }
        }
    }
}

// MARK: - Issue summary

struct IssueGroup: Identifiable {
    let check: CheckDefinition
    let items: [Item]
    var id: String { check.id }
    var slides: [Int] { items.map(\.slide) }
    var severity: Severity { items.first?.severity ?? .suggestion }
    /// Neurodivergent-friendly changes are suggestions, whatever the engine says.
    var level: Severity { check.standard == .neurodivergent ? .suggestion : severity }
}

struct IssueSummaryView: View {
    @Environment(AppModel.self) private var model
    @State private var showingDetails = false

    private var groups: [IssueGroup] {
        guard let catalogue = model.catalogue, let analysis = model.analysis else { return [] }
        return catalogue.checks.compactMap { check in
            let items = analysis.items.filter { $0.checkId == check.id }
            return items.isEmpty ? nil : IssueGroup(check: check, items: items)
        }
    }

    var body: some View {
        if let analysis = model.analysis {
            let findings = groups
            Card {
                VStack(alignment: .leading, spacing: OUX.space3) {
                    Text("Issues summary").ouxFont(.bodyLarge, weight: .bold).accessibilityAddTraits(.isHeader)
                    if findings.isEmpty {
                        Text("No issues found by automatic checks. A manual review is still recommended.").ouxFont(.body)
                    } else {
                        Text("Checks flagged \(analysis.summary.slidesWithIssues) of \(analysis.slideCount) slides. Counts below are by issue type.").ouxFont(.body)
                        ViewThatFits(in: .horizontal) {
                            HStack(spacing: OUX.space5) { totals(findings) }.fixedSize(horizontal: true, vertical: false)
                            VStack(alignment: .leading, spacing: OUX.space2) { totals(findings) }
                        }
                    }
                    Button { showingDetails = true } label: { Text("View Full Issues Summary").controlText() }
                        .controlSize(.large)
                }
                .padding(OUX.space4)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .sheet(isPresented: $showingDetails) {
                VStack(spacing: 0) {
                    ScrollView {
                        ReviewView(groups: findings)
                            .padding(OUX.space5)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    }
                    Divider()
                    HStack {
                        Spacer()
                        Button { showingDetails = false } label: { Text("Done").controlText() }
                            .keyboardShortcut(.cancelAction)
                            .controlSize(.large)
                    }.padding(OUX.space4)
                }
                .frame(minWidth: 600, idealWidth: 760, minHeight: 360, idealHeight: 580)
            }
        }
    }

    private func totals(_ findings: [IssueGroup]) -> some View {
        ForEach([Severity.fail, .review, .suggestion], id: \.self) { level in
            HStack(spacing: OUX.space2) {
                Image(systemName: level.symbol).foregroundStyle(level.colour).accessibilityHidden(true)
                Text("\(findings.filter { $0.level == level }.count)").ouxFont(.bodyLarge, weight: .bold)
                Text(level.pluralLabel).ouxFont(.body)
            }.accessibilityElement(children: .combine)
        }
    }
}

private struct ReviewView: View {
    @Environment(AppModel.self) private var model
    @State private var filter = "all"
    @State private var query = ""
    let groups: [IssueGroup]

    private var filtered: [IssueGroup] {
        let shown: [IssueGroup] = switch filter {
        case "wcag": groups.filter { $0.check.standard == .wcag }
        case "nd": groups.filter { $0.check.standard == .neurodivergent }
        default: groups
        }
        return shown.filter { $0.check.matches(query) }
    }

    var body: some View {
        if let analysis = model.analysis, let catalogue = model.catalogue {
            VStack(alignment: .leading, spacing: OUX.space5) {
                PageHeading(
                    title: String(localized: "Full issues summary"),
                    intro: verdict(analysis)
                )
                if !groups.isEmpty { summary }
                WrapRow(packing: .spread) {
                    HStack(spacing: OUX.space3) {
                        Text("Show").ouxFont(.body, weight: .semibold).accessibilityHidden(true)
                        PillPicker(
                            label: String(localized: "Show"),
                            selection: $filter,
                            options: [
                                .init(value: "all", title: String(localized: "All (\(groups.count))")),
                                .init(value: "wcag", title: String(localized: "Accessibility (\(groups.filter { $0.check.standard == .wcag }.count))")),
                                .init(value: "nd", title: String(localized: "Neurodivergent (\(groups.filter { $0.check.standard == .neurodivergent }.count))")),
                            ]
                        )
                    }
                    ExpandingSearchField(text: $query, prompt: String(localized: "Find an issue"))
                }
                if groups.isEmpty {
                    Callout(symbol: "checkmark.circle", title: String(localized: "No issues found"), text: String(localized: "Automatic checks found nothing to change. They cannot prove the deck is fully accessible, so still check it with a screen reader."))
                } else if filtered.isEmpty && !query.isEmpty {
                    Text("No issues match “\(query)”.").ouxFont(.body).foregroundStyle(OUX.textMuted)
                }
                ForEach(catalogue.groups, id: \.name) { group in
                    let rows = filtered.filter { $0.check.group == group.name }
                    if !rows.isEmpty {
                        VStack(alignment: .leading, spacing: OUX.space3) {
                            // WCAG principle notes stay on the Help and sources page.
                            GroupHeading(title: group.name.fromCatalogue, note: group.standard == .neurodivergent ? group.note.fromCatalogue : "")
                            Card {
                                ForEach(rows) { row in
                                    IssueRow(group: row)
                                    if row.id != rows.last?.id { CardDivider() }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    private func count(_ severity: Severity) -> Int { groups.filter { $0.level == severity }.count }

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

    /// How serious each kind of issue is (the only thing shown in colour).
    private var summary: some View {
        severityCard.frame(maxWidth: 560, alignment: .leading)
    }

    private var severityCard: some View {
        summaryCard(title: String(localized: "How serious"), rows: [Severity.fail, .review, .suggestion].map { level in
            (count(level), level.pluralLabel, level.symbol, level.colour)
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
        }
        .padding(OUX.space5)
        .frame(minWidth: 280, maxWidth: .infinity, alignment: .leading)
        .background(OUX.surface)
        .clipShape(RoundedRectangle(cornerRadius: OUX.radiusMedium))
        .overlay(RoundedRectangle(cornerRadius: OUX.radiusMedium).strokeBorder(OUX.edge))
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
    /// The plural form, for the "How serious" table on Review issues.
    var pluralLabel: String {
        switch self {
        case .fail: String(localized: "Accessibility failures")
        case .review: String(localized: "Items to check")
        case .suggestion: String(localized: "Suggestions")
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
    @Environment(\.ouxTextScale) private var scale
    let group: IssueGroup

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: OUX.space4) {
            // Hidden from VoiceOver: the same words follow under the title.
            Image(systemName: group.level.symbol)
                .foregroundStyle(group.level.colour)
                .frame(width: 20)
                .accessibilityHidden(true)
            TextWithControls(scale: scale) {
                VStack(alignment: .leading, spacing: OUX.space1) {
                    Text(group.check.displayTitle).ouxFont(.bodyLarge, weight: .semibold)
                    Text("\(group.check.reference.fromCatalogue). \((group.items.first?.detail ?? "").regionalSpelling)")
                        .ouxFont(.body)
                        .foregroundStyle(OUX.textMuted)
                        .readableWidth()
                    WrapRow(spacing: OUX.space3, lineSpacing: OUX.space1) {
                        Text(group.level.label).ouxFont(.small, weight: .bold).foregroundStyle(group.level.colour)
                        Label(group.check.behaviour.fixerLabel, systemImage: group.check.behaviour.fixerSymbol)
                            .ouxFont(.small)
                            .foregroundStyle(OUX.textMuted)
                    }
                }
                Text(slideList(group.slides)).ouxFont(.small).foregroundStyle(OUX.textMuted)
            }
        }
        .padding(.horizontal, OUX.space5)
        .padding(.vertical, OUX.space4)
        .accessibilityElement(children: .combine)
    }
}
