// SPDX-License-Identifier: GPL-3.0-or-later
// Automatic mode prepares a copy for saving and flags unchecked text for later review.

import AppKit
import SwiftUI

extension View {
    /// Starts words outside a box on the same line as the words inside it
    /// (Chris, 27 December 2026).
    fileprivate func alignedWithBoxText() -> some View { padding(.leading, OUX.space4) }
}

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
            .alignedWithBoxText()
            // Before the file, because Automatic starts as soon as it has one.
            Card {
                AudienceControl(automatic: true)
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
            bullet(preset.description.fromCatalogue)
            // At AAA the reading level is always nine years, so the note would be wrong.
            if !preset.note.isEmpty, model.catalogue?.level != .aaa {
                bullet(preset.note.fromCatalogue)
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
            .alignedWithBoxText()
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
    @State private var checkingOthers = false
    /// Ticked by hand: the app can't tell.
    @State private var triedScreenReader = false
    /// Read so that the note changes with Settings › Automatic.
    @AppStorage(AutomaticChoices.uncheckedKey) private var unchecked = "write"
    private var review: ReviewList { model.review }
    /// Alt text and titles this screen can still ask for.
    private var uncheckedCount: Int { review.images.count + review.titles.count }

    /// The result, in one sentence.
    private var result: String {
        let counts = model.preview?.counts
        return String(localized: "\(counts?.changesApplied ?? 0) changes on \(counts?.slidesChanged ?? 0) slides. Your original file has not changed.")
    }

    /// What was left when this screen opened, so a line is ticked off when it
    /// is done instead of going away.
    @State private var listed: Set<Line> = []

    private enum Line: Hashable, CaseIterable { case missing, suggestions, others }

    private func left(_ kind: Line) -> Int {
        switch kind {
        case .missing: review.missingAltText
        case .suggestions: review.suggestions
        case .others: review.otherCount
        }
    }

    private func words(_ kind: Line) -> String {
        switch kind {
        case .missing: String(localized: "Images with no alt text: \(left(.missing)).")
        case .suggestions: String(localized: "Suggested alt text and titles not yet checked: \(left(.suggestions)).")
        case .others: String(localized: "Other items to check: \(left(.others)).")
        }
    }

    private func noteWhatIsLeft() { listed.formUnion(Line.allCases.filter { left($0) > 0 }) }

    /// The one thing to know under the list. While suggestions are unchecked,
    /// it says what Settings › Automatic chose to do with them.
    private var note: String {
        if review.suggestions == 0 { return String(localized: "Automatic fixes cannot prove that a presentation is fully accessible.") }
        return unchecked == "comments"
            ? String(localized: "If you save now, unchecked suggestions are left as comments on their slides, not written into the file.")
            : String(localized: "If you save now, unchecked suggestions are saved in the file as they are, with nothing to mark them.")
    }

    /// What to do before sharing the copy: one short line for each thing.
    private var checklist: some View {
        VStack(alignment: .leading, spacing: OUX.space3) {
            GroupHeading(title: String(localized: "Before you share")).alignedWithBoxText()
            Card {
                VStack(alignment: .leading, spacing: 0) {
                    if review.altTextIsOff {
                        ChecklistLine(kind: .note, words: String(localized: "Alternative text is turned off in Settings › Automatic, so images with no alt text were left as they are."))
                    }
                    ForEach(Line.allCases.filter { listed.contains($0) || left($0) > 0 }, id: \.self) { kind in
                        ChecklistLine(
                            kind: .opens,
                            words: words(kind),
                            detail: kind == .others && left(kind) > 0 ? slideList(review.others.map { max($0.slide, 1) }) : "",
                            isDone: left(kind) == 0
                        ) {
                            if kind == .others { checkingOthers = true } else { fixing = true }
                        }
                        .disabled(model.isBusy)
                        .accessibilityIdentifier("checklist-\(kind)")
                    }
                    ChecklistLine(kind: .ticks, words: String(localized: "Check the file with a screen reader before you share it."), isDone: triedScreenReader) {
                        triedScreenReader.toggle()
                    }
                    .accessibilityIdentifier("checklist-screen-reader")
                }
                // With the line's own edge, the circles start where the other words do.
                .padding(OUX.space2)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            Text(note)
                .ouxFont(.small).foregroundStyle(OUX.textMuted)
                .fixedSize(horizontal: false, vertical: true)
                .alignedWithBoxText()
        }
        .onAppear(perform: noteWhatIsLeft)
        .onChange(of: review.total) { noteWhatIsLeft() }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space5) {
            // One result.
            PageHeading(
                title: model.copyHeading,
                intro: result
            )
            .alignedWithBoxText()
            ConvertedFromPDFNote()
            checklist
            if uncheckedCount > 0 {
                // Saving without checking stays possible, but it is not the
                // highlighted way on.
                Button { Task { await model.export(chooseFormat: true) } } label: { Text("Save Without Checking…").controlText() }
                    .controlSize(.large)
                    .disabled(model.isBusy || model.isExporting)
                    // For the UI tests (PR 37), which press it on a deck with suggestions.
                    .accessibilityIdentifier("save-without-checking")
                    .alignedWithBoxText()
            }
            ExportError()
            // Shorter than in Preview, so the warning and these stay in view together.
            PreviewSlides(maxSlideHeight: 280, isStep: false)
            GrowthNote()
            card
            // One next step: check the suggestions while any are unchecked,
            // then save. Start Again and the next step sit in the same pinned
            // bar as Back and Continue in Review Each Change.
            StepActions(
                backTitle: String(localized: "Start Again"),
                nextTitle: uncheckedCount > 0
                    ? (review.missingAltText > 0 ? String(localized: "Add Alt Text…") : String(localized: "Check Suggestions…"))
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
                images: review.images,
                titleSlides: review.titles.map(String.init),
                alt: model.altText,
                titles: model.titles
            )
        }
        .sheet(isPresented: $checkingOthers) { OtherChecksSheet(items: review.others) }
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

/// One thing to do before sharing. The whole line is the button, so the
/// circle, the words and the space beside them all work.
private struct ChecklistLine: View {
    enum Kind { case note, opens, ticks }
    let kind: Kind
    let words: String
    var detail = ""
    var isDone = false
    var action: () -> Void = {}
    @State private var hovering = false
    @Environment(\.isEnabled) private var isEnabled

    /// A line that opens a list has nothing left to open once it is done.
    private var isButton: Bool { kind == .ticks || (kind == .opens && !isDone) }

    var body: some View {
        if isButton {
            Button(action: action) { content.contentShape(shape) }
                .buttonStyle(.plain)
                .background(hovering && isEnabled ? AnyShapeStyle(OUX.stepHighlight) : AnyShapeStyle(.clear), in: shape)
                .onHover { hovering = $0 }
                .accessibilityValue(isDone ? Text("Done") : Text("To do"))
                .accessibilityAddTraits(kind == .ticks ? .isToggle : [])
        } else {
            content.accessibilityElement(children: .combine)
        }
    }

    private var shape: RoundedRectangle { RoundedRectangle(cornerRadius: OUX.radiusMedium) }

    /// A circle to do, a tick when done: the shape and the words say which,
    /// not the colour alone (WCAG 1.4.1).
    private var content: some View {
        HStack(alignment: .firstTextBaseline, spacing: OUX.space3) {
            Image(systemName: kind == .note ? "info.circle" : isDone ? "checkmark.circle.fill" : "circle")
                .foregroundStyle(isDone ? OUX.success : OUX.accentText)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 0) {
                Text(verbatim: words).ouxFont(.body)
                if isDone {
                    Text("Done").ouxFont(.small).foregroundStyle(OUX.success).accessibilityHidden(isButton)
                } else if !detail.isEmpty {
                    Text(verbatim: detail).ouxFont(.small).foregroundStyle(OUX.textMuted)
                }
            }
            .multilineTextAlignment(.leading)
            .fixedSize(horizontal: false, vertical: true)
            Spacer(minLength: 0)
            if kind == .opens, isButton {
                Image(systemName: "chevron.forward").foregroundStyle(OUX.textMuted).accessibilityHidden(true)
            }
        }
        .padding(OUX.space2)
        .frame(maxWidth: .infinity, minHeight: OUX.targetMinimum, alignment: .leading)
    }
}
