// SPDX-License-Identifier: GPL-3.0-or-later
// Automatic mode prepares a copy for saving and flags unchecked text for later review.

import AppKit
import SwiftUI

struct AutomaticScreens: View {
    @Environment(AppModel.self) private var model

    /// Which screen is showing, ignoring progress within the working screen,
    /// so only a move to a different screen animates.
    private var screen: Int {
        switch model.automaticStage {
        case .upload: 0
        case .working: 1
        case .ready: 2
        }
    }

    var body: some View {
        ZStack(alignment: .topLeading) {
            Group {
                switch model.automaticStage {
                case .upload: AutomaticUploadView()
                case let .working(step, detail): AutomaticWorkingView(step: step, detail: detail)
                case .ready: AutomaticReadyView()
                }
            }
            .id(screen)
            // Each screen arrives as the next page does in Review Each Change.
            .transition(.page(forward: true, layoutDirection: layoutDirection))
        }
        .animation(OUXMotion.page, value: screen)
    }

    @Environment(\.layoutDirection) private var layoutDirection
}

private struct AutomaticUploadView: View {
    @Environment(AppModel.self) private var model
    /// Read so that the words below change with Settings › Automatic.
    @AppStorage(AutomaticChoices.uncheckedKey) private var unchecked = "write"

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space5) {
            PageHeading(
                title: String(localized: "Make your presentation accessible"),
                intro: String(localized: "Add a presentation. The app fixes a copy of it, and your original stays as it is.")
            )
            // Before the file, because Automatic starts as soon as it has one.
            Card {
                AudienceControl(asksWhere: false)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(OUX.space4)
            }
            DropZone(error: model.errorMessage, onChoose: model.chooseFile, onDrop: model.open)
            PDFConversionOffer()
            RecentFiles()
            Callout(text: unchecked == "comments"
                    ? String(localized: "Automatic leaves suggested alt text and slide titles as comments on their slides until you check them. To check each change yourself, choose Review Each Change at the top right.")
                    : String(localized: "Automatic writes suggested alt text and slide titles into the copy. Before you save, it shows how many are not yet checked, so you can check them first. To check each change yourself, choose Review Each Change at the top right."))
        }
    }
}

/// What a preset does. Used in Automatic and in Review Each Change.
/// Each text keeps its full height: a short window would otherwise cut a
/// description to one line.
struct PresetNotes: View {
    @Environment(AppModel.self) private var model
    let preset: Preset

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space2) {
            bullet(preset.description.fromCatalogue)
            // At AAA the reading level is always nine years, so the note would be wrong.
            if !preset.note.isEmpty, model.catalogue?.level != .aaa {
                bullet(preset.note.fromCatalogue)
            }
            Text("A preset is a starting point. What helps differs from person to person, so ask your audience where you can.")
                .ouxFont(.small)
                .foregroundStyle(OUX.textMuted)
        }
        .ouxFont(.body)
        .fixedSize(horizontal: false, vertical: true)
        // Chris's choice (27 December 2026): the words fill the box.
        .frame(maxWidth: .infinity, alignment: .leading)
        .multilineTextAlignment(.leading)
    }

    private func bullet(_ words: String) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: OUX.space2) {
            Text(verbatim: "•").accessibilityHidden(true)
            Text(verbatim: words)
        }
    }
}

private struct AutomaticWorkingView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.ouxTextScale) private var scale
    let step: Int
    let detail: String

    private let stages = [
        String(localized: "Checking slides"),
        String(localized: "Preparing slide titles"),
        String(localized: "Writing alt text"),
        String(localized: "Making your copy"),
    ]

    private var automaticIntro: String {
        let name = model.fileURL?.lastPathComponent ?? String(localized: "Your file")
        if let count = model.analysis?.slideCount {
            return String(localized: "\(name) · \(count) slides. Your original file is not changed.")
        }
        return String(localized: "\(name). Your original file is not changed.")
    }

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space5) {
            PageHeading(
                title: String(localized: "Making your presentation accessible"),
                intro: automaticIntro
            )
            // Progress is shown once, as the list of stages: each says in
            // words whether it is done, in progress or waiting (the bar that
            // repeated it has gone).
            Card {
                ForEach(stages.indices, id: \.self) { index in
                    let number = index + 1
                    TextWithControls(scale: scale, centred: true) {
                        VStack(alignment: .leading, spacing: OUX.space1) {
                            Text(number == step ? detail : stages[index]).ouxFont(.body)
                            if number == step, let progress = model.slideProgress {
                                Text(progress).ouxFont(.small, weight: .semibold)
                                    .monospacedDigit().foregroundStyle(OUX.accentText)
                            }
                        }
                        Badge(kind: number < step ? .done : number == step ? .inProgress : .waiting)
                    }
                    .padding(OUX.space4)
                    if index < stages.count - 1 { CardDivider() }
                }
            }
            .frame(maxWidth: .infinity)
            .accessibilityElement(children: .contain)
            .accessibilityLabel(Text("Stage \(step) of \(stages.count): \(detail)"))
            // Each stage is said as it starts, as nothing else moves the
            // VoiceOver cursor while the deck is worked on (SC 4.1.3).
            .onChange(of: step, initial: true) {
                model.announce(String(localized: "Stage \(step) of \(stages.count): \(detail)"))
            }
        }
    }
}

private struct AutomaticReadyView: View {
    @Environment(AppModel.self) private var model
    @AppStorage(AutomaticChoices.asksWhereKey) private var asksWhere = true

    private func slides(_ checks: [String]) -> Int {
        Set((model.preview?.items ?? []).filter { checks.contains($0.checkId) && $0.slide > 0 && ($0.status == .fixed || $0.status == .needsReview) }.map(\.slide)).count
    }

    /// The result, in one sentence.
    private var result: String {
        let counts = model.preview?.counts
        return String(localized: "\(counts?.changesApplied ?? 0) changes on \(counts?.slidesChanged ?? 0) slides. Your original file has not changed.")
    }

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space5) {
            // One result.
            PageHeading(
                title: model.copyHeading,
                intro: result
            )
            if !model.excluded.isEmpty {
                Text("Changes you undid are left out of this copy: \(model.excluded.count).").ouxFont(.body)
            }
            ConvertedFromPDFNote()
            ShareSummary()
            ExportError()
            // Shorter than in Preview, so the warning and these stay in view together.
            PreviewSlides(maxSlideHeight: 280, isStep: false)
            GrowthNote()
            card
            if let note = model.automaticFormatNote {
                Text(note).ouxFont(.small).foregroundStyle(OUX.textMuted)
                    .fixedSize(horizontal: false, vertical: true)
            }
            // One next step, whatever is left on the list. Start Again is in
            // the sidebar, as in Review Each Change.
            StepActions(
                // An ellipsis only when a dialogue follows (HIG).
                nextTitle: asksWhere ? String(localized: "Export Accessible Copy…") : String(localized: "Export Accessible Copy"),
                nextDisabled: model.isBusy && !model.isExporting,
                isWorking: model.isExporting,
                workingTitle: String(localized: "Exporting…"),
                next: { Task { await model.export() } }
            )
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var card: some View {
        Card {
            // Numbers sit in their own left-aligned column, so they line
            // up and stay close to their labels.
            Grid(alignment: .leading, horizontalSpacing: OUX.space6, verticalSpacing: OUX.space3) {
                row(String(localized: "Text, contrast and layout fixed"), String(localized: "\(slides(["text-contrast", "larger-text", "line-spacing", "left-aligned", "dyslexia-font", "bold-emphasis", "no-capitals"])) slides"))
                row(String(localized: "Animations and auto-advance removed"), String(localized: "\(slides(["reduce-motion", "timing"])) slides"))
            }
            .padding(OUX.space4)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private func row(_ label: String, _ value: String) -> some View {
        // VoiceOver reads each row as one item. The accessibility modifiers sit on
        // the cells, not the row: a modified GridRow stops being a row.
        GridRow {
            Text(label).ouxFont(.body)
                .accessibilityLabel(Text(verbatim: "\(label), \(value)"))
            Text(value).ouxFont(.body, weight: .bold)
                .accessibilityHidden(true)
        }
    }
}
