// SPDX-License-Identifier: GPL-3.0-or-later
// Automatic mode prepares a copy for saving and flags unchecked text for later review.

import AppKit
import SwiftUI

struct AutomaticScreens: View {
    @Environment(AppModel.self) private var model

    /// Which screen is showing, so only a move to a different one animates.
    private var screen: Int { model.batch != nil ? 1 : model.fileURL != nil ? 2 : 0 }

    var body: some View {
        ZStack(alignment: .topLeading) {
            Group {
                if let batch = model.batch {
                    BatchCopiesView(batch: batch)
                } else if model.fileURL != nil {
                    AutomaticReadyView()
                } else {
                    AutomaticUploadView()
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
    @AppStorage(SettingsView.tabKey) private var settingsTab = "automatic"
    @Environment(\.openSettings) private var openSettings

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space5) {
            PageHeading(
                title: String(localized: "Make your presentation accessible"),
                intro: String(localized: "Add a presentation. EverySlide fixes a copy of it, and your original stays as it is.")
            )
            // Said, not asked: the choice is made in setup or Settings
            // (Chris, 31 December 2026).
            Card {
                AudienceLine(title: String(localized: "Copies are made for")) {
                    settingsTab = "automatic"
                    openSettings()
                } extra: {}
                    .padding(OUX.space4)
            }
            DropZone(error: model.errorMessage,
                     oneDetail: String(localized: "EverySlide makes a fixed copy automatically."),
                     severalDetail: String(localized: "EverySlide makes a fixed copy of each one automatically."),
                     onChooseOne: model.chooseOneFile, onChooseSeveral: model.chooseFile, onDrop: model.open)
            PDFConversionOffer()
            RecentFiles()
        }
    }
}

/// What a preset does.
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

/// One finished copy, opened from the list with Preview.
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
            // The copy is saved already, so exporting is only for a changed one.
            if model.hasChangedCopy {
                StepActions(
                    backTitle: String(localized: "Back to Copies"),
                    // An ellipsis only when a dialogue follows (HIG).
                    nextTitle: asksWhere ? String(localized: "Export Accessible Copy…") : String(localized: "Export Accessible Copy"),
                    nextDisabled: model.isBusy && !model.isExporting,
                    isWorking: model.isExporting,
                    workingTitle: String(localized: "Exporting…"),
                    back: model.isExporting ? nil : model.backToCopies,
                    next: { Task { await model.export() } }
                )
            } else {
                StepActions(nextTitle: String(localized: "Back to Copies"), next: model.backToCopies)
            }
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
