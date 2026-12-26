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
                AutomaticPresetControl()
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(OUX.space4)
            }
            DropZone(error: model.errorMessage, onChoose: model.chooseFile, onDrop: model.open)
            PDFConversionOffer()
            Callout(text: unchecked == "comments"
                    ? String(localized: "Automatic leaves suggested alt text and slide titles as comments on their slides until you check them. To check each change yourself, choose Review Each Change at the top right.")
                    : String(localized: "Automatic writes suggested alt text and slide titles into the copy. Before you save, it shows how many are not yet checked, so you can check them first. To check each change yourself, choose Review Each Change at the top right."))
        }
    }
}

/// The menus of presets and what the chosen one does. Used before a file is
/// added and in Settings › Automatic, so the two always agree.
struct AutomaticPresetControl: View {
    @Environment(AppModel.self) private var model
    @AppStorage(AutomaticChoices.presetKey) private var presetID = Preset.recommended
    /// Remembered across needs that have no audience, such as Low vision.
    @State private var audience = ""
    /// Bumped when a switch changes in Settings, which may be another window.
    @State private var version = 0

    var body: some View {
        if let catalogue = model.catalogue, let preset = catalogue.presets.first(where: { $0.id == presetID }) ?? catalogue.presets.first {
            VStack(alignment: .leading, spacing: OUX.space2) {
                TitledMenu(title: "Preset") {
                    Picker("Preset", selection: Binding(get: { preset.need }, set: { need in
                        if !preset.audience.isEmpty { audience = preset.audience }
                        presetID = catalogue.preset(need: need, audience: audience)?.id ?? presetID
                    })) {
                        ForEach(catalogue.presets.filter(\.first)) { Text(verbatim: $0.need.fromCatalogue).menuText().tag($0.need) }
                    }
                }
                if !preset.audience.isEmpty {
                    TitledMenu(title: "Audience") {
                        Picker("Audience", selection: $presetID) {
                            ForEach(catalogue.presets.filter { $0.need == preset.need }) { Text(verbatim: $0.audience.fromCatalogue).menuText().tag($0.id) }
                        }
                    }
                }
                PresetNotes(preset: preset, changed: changed(in: catalogue))
            }
            .ouxFont(.body)
            .onReceive(NotificationCenter.default.publisher(for: UserDefaults.didChangeNotification).receive(on: RunLoop.main)) { _ in version += 1 }
        }
    }

    private func changed(in catalogue: Catalogue) -> Int {
        _ = version
        return AutomaticChoices.changedCount(in: catalogue)
    }
}

/// What a preset does. Used in Automatic and in Review Each Change.
/// Each text keeps its full height: a short window would otherwise cut a
/// description to one line.
struct PresetNotes: View {
    @Environment(AppModel.self) private var model
    let preset: Preset
    /// How many switches the person has set differently in Settings › Automatic.
    var changed = 0

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space2) {
            Text(verbatim: preset.description.fromCatalogue)
            // At AAA the reading level is always nine years, so the note would be wrong.
            if !preset.note.isEmpty, model.catalogue?.level != .aaa {
                Text(verbatim: preset.note.fromCatalogue)
            }
            Group {
                if changed > 0 {
                    Text("Changes you made yourself in the app’s settings still apply: \(changed).")
                }
                Text("A preset is a starting point. What helps differs from person to person, so ask your audience where you can.")
            }
            .ouxFont(.small)
            .foregroundStyle(OUX.textMuted)
        }
        .ouxFont(.body)
        .fixedSize(horizontal: false, vertical: true)
        .readableWidth()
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
        String(localized: "Applying fixes and preparing your copy"),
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

    private func slides(_ checks: [String]) -> Int {
        Set((model.preview?.items ?? []).filter { checks.contains($0.checkId) && $0.slide > 0 && ($0.status == .fixed || $0.status == .needsReview) }.map(\.slide)).count
    }

    @State private var fixing = false
    /// Read so that the warning changes with Settings › Automatic.
    @AppStorage(AutomaticChoices.uncheckedKey) private var unchecked = "write"
    private var autoAltCount: Int { model.altText.values.filter { !$0.reviewed && !$0.text.isEmpty }.count }
    private var autoTitleCount: Int { model.titles.values.filter { !$0.reviewed }.count }
    /// Images that still have no alt text, because no suggestion could be made on this Mac.
    private var missingAltCount: Int {
        (model.analysis?.images ?? []).filter { image in
            guard image.needsAltText else { return false }
            guard let decision = model.altText[image.key] else { return true }
            return !decision.decorative && decision.text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        }.count
    }

    /// Alt text and titles the app wrote that no one has checked.
    private var suggestionCount: Int { autoAltCount + autoTitleCount }
    /// What is still to do before the copy can be trusted: missing alt text
    /// and unchecked suggestions.
    private var uncheckedCount: Int { missingAltCount + suggestionCount }

    /// Items the app listed for the person to check, other than alt text and
    /// titles (those are counted above).
    private var otherReviewCount: Int {
        (model.preview?.items ?? []).filter {
            ($0.status == .needsReview || $0.status == .flag) && $0.checkId != "alt-text" && $0.checkId != "slide-titles"
        }.count
    }

    /// The result, in one sentence.
    private var result: String {
        let counts = model.preview?.counts
        return String(localized: "\(counts?.changesApplied ?? 0) changes on \(counts?.slidesChanged ?? 0) slides. Your original file has not changed.")
    }

    /// The one warning: what is still to do, each count said once, and what
    /// saving now does. Whole sentences, so each language words its own.
    private var warning: String {
        var sentences: [String] = []
        if missingAltCount > 0 { sentences.append(String(localized: "Images with no alt text: \(missingAltCount).")) }
        if suggestionCount > 0 { sentences.append(String(localized: "Suggested alt text and titles not yet checked: \(suggestionCount).")) }
        if otherReviewCount > 0 { sentences.append(String(localized: "Other items to check: \(otherReviewCount).")) }
        if suggestionCount > 0 {
            // Says what Settings › Automatic chose to do with them.
            sentences.append(unchecked == "comments"
                ? String(localized: "If you save now, unchecked suggestions are left as comments on their slides, not written into the file.")
                : String(localized: "If you save now, unchecked suggestions are saved in the file as they are, with nothing to mark them."))
        } else {
            sentences.append(String(localized: "Automatic fixes cannot prove that a presentation is fully accessible. Check the file with a screen reader before you share it."))
        }
        return sentences.joined(separator: " ")
    }

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space5) {
            // One result.
            PageHeading(
                title: String(localized: "Your accessible copy is ready"),
                intro: result
            )
            ConvertedFromPDFNote()
            Card {
                // Numbers sit in their own left-aligned column, so they line
                // up and stay close to their labels.
                Grid(alignment: .leading, horizontalSpacing: OUX.space6, verticalSpacing: OUX.space3) {
                    row(String(localized: "Text, contrast and layout fixed"), String(localized: "\(slides(["text-contrast", "larger-text", "line-spacing", "left-aligned", "dyslexia-font", "bold-emphasis", "no-capitals"])) slides"))
                    row(String(localized: "Animations and auto-advance removed"), String(localized: "\(slides(["reduce-motion", "timing"])) slides"))
                }
                .padding(OUX.space5)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            // One warning, drawn as a warning.
            Callout(symbol: "exclamationmark.triangle", title: String(localized: "Before you share"), text: warning)
            if uncheckedCount > 0 {
                // Saving without checking stays possible, but it is not the
                // highlighted way on.
                Button { Task { await model.export(chooseFormat: true) } } label: { Text("Save Without Checking…").controlText() }
                    .controlSize(.large)
                    .disabled(model.isBusy || model.isExporting)
                    // For the UI tests (PR 37), which press it on a deck with suggestions.
                    .accessibilityIdentifier("save-without-checking")
            }
            ExportError()
            // One next step: check the suggestions while any are unchecked,
            // then save. Start Again and the next step sit in the same pinned
            // bar as Back and Continue in Review Each Change.
            StepActions(
                backTitle: String(localized: "Start Again"),
                nextTitle: uncheckedCount > 0
                    ? (missingAltCount > 0 ? String(localized: "Add Alt Text…") : String(localized: "Check Suggestions…"))
                    : String(localized: "Save Accessible Copy…"),
                nextDisabled: model.isBusy && !model.isExporting,
                isWorking: model.isExporting,
                workingTitle: String(localized: "Saving…"),
                back: { model.askToStartAgain() }
            ) {
                if uncheckedCount > 0 { fixing = true } else { Task { await model.export(chooseFormat: true) } }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .sheet(isPresented: $fixing) {
            ChecksSheet(
                images: (model.analysis?.images ?? []).filter { $0.needsAltText && model.altText[$0.key]?.reviewed != true },
                titleSlides: model.titles.keys.filter { model.titles[$0]?.reviewed == false },
                alt: model.altText,
                titles: model.titles
            )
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
