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
                intro: String(localized: "Add a slide deck. Accessible Slides checks it against WCAG 2.2 AA and suggests neurodivergent-friendly changes. Nothing changes until you preview and export.")
            )
            DropZone(error: model.errorMessage, onChoose: model.chooseFile, onDrop: model.open)
            Callout(
                symbol: "slider.horizontal.3",
                title: String(localized: "Fix profile: \(model.profile.label)"),
                text: wcagOn == wcagTotal
                    ? String(localized: "All \(wcagTotal) WCAG 2.2 AA checks and \(ndOn) of \(ndTotal) neurodivergent changes are on. You can change this before anything is applied.")
                    : String(localized: "\(wcagOn) of \(wcagTotal) WCAG 2.2 AA checks and \(ndOn) of \(ndTotal) neurodivergent changes are on. You can change this before anything is applied.")
            )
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
                    intro: String(localized: "\(model.fileURL?.lastPathComponent ?? String(localized: "This file")) has \(analysis.slideCount) slides. We found \(groups.count) issues on \(analysis.summary.slidesWithIssues) of them. Nothing has been changed yet.")
                )
                summaryCards(analysis.summary)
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
                    Callout(symbol: "checkmark.circle", title: String(localized: "No issues found"), text: String(localized: "Automatic checks found nothing to change. They cannot prove the deck meets WCAG 2.2 AA, so still check it with a screen reader."))
                }
                ForEach(catalogue.groups, id: \.name) { group in
                    let rows = filtered.filter { $0.check.group == group.name }
                    if !rows.isEmpty {
                        VStack(alignment: .leading, spacing: OUX.space3) {
                            GroupHeading(title: group.name, note: group.note)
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

    private func summaryCards(_ summary: Summary) -> some View {
        let cards: [(Int, String, Color)] = [
            (summary.wcagFail, String(localized: "Accessibility criteria fail"), OUX.danger),
            (summary.wcagReview, String(localized: "Accessibility items need review"), OUX.warning),
            (summary.neurodivergent, String(localized: "Neurodivergent suggestions"), OUX.accentText),
            (summary.autoFixable, String(localized: "Can be fixed automatically"), OUX.success),
        ]
        return ViewThatFits(in: .horizontal) {
            HStack(spacing: OUX.space4) { ForEach(cards.indices, id: \.self) { summaryCard(cards[$0]) } }
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 220), spacing: OUX.space4)], spacing: OUX.space4) {
                ForEach(cards.indices, id: \.self) { summaryCard(cards[$0]) }
            }
        }
    }

    private func summaryCard(_ card: (Int, String, Color)) -> some View {
        HStack(spacing: 0) {
            Rectangle().fill(card.2).frame(width: 4)
            VStack(alignment: .leading, spacing: OUX.space1) {
                Text("\(card.0)").ouxFont(.title)
                Text(card.1).ouxFont(.small).foregroundStyle(OUX.textMuted)
            }
            .padding(OUX.space4)
            Spacer(minLength: 0)
        }
        .frame(minWidth: 200)
        .background(OUX.surface)
        .clipShape(RoundedRectangle(cornerRadius: OUX.radiusMedium))
        .overlay(RoundedRectangle(cornerRadius: OUX.radiusMedium).strokeBorder(OUX.borderSubtle))
        .accessibilityElement(children: .combine)
    }
}

private struct IssueRow: View {
    let group: IssueGroup

    private var badge: BadgeKind {
        if group.check.standard == .neurodivergent { return .suggestion }
        return group.severity == .fail ? .fails : .review
    }

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: OUX.space4) {
            Badge(kind: badge)
            VStack(alignment: .leading, spacing: OUX.space1) {
                Text(group.check.title).ouxFont(.bodyLarge, weight: .semibold)
                Text("\(group.check.reference). \(group.items.first?.detail ?? "")")
                    .ouxFont(.body)
                    .foregroundStyle(OUX.textMuted)
                    .readableWidth()
            }
            Spacer(minLength: OUX.space4)
            Text(slideList(group.slides)).ouxFont(.small).foregroundStyle(OUX.textMuted)
        }
        .padding(.horizontal, OUX.space5)
        .padding(.vertical, OUX.space4)
        .accessibilityElement(children: .combine)
    }
}
