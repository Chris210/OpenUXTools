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
                intro: String(localized: "Add a slide deck. The app makes every accessibility and neurodivergent-friendly change it can, then prepares a copy for you to save.")
            )
            DropZone(error: model.errorMessage, onChoose: model.chooseFile, onDrop: model.open)
            PDFConversionOffer()
            Callout(text: unchecked == "comments"
                    ? String(localized: "Automatic leaves suggested alt text and slide titles as comments on their slides until you check them. To check each change yourself, choose Review Each Change at the top right.")
                    : String(localized: "Automatic writes suggested alt text and slide titles into the copy. Before you save, it shows how many are not yet checked, so you can check them first. To check each change yourself, choose Review Each Change at the top right."))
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
                back: { model.closeFile() }
            ) {
                if uncheckedCount > 0 { fixing = true } else { Task { await model.export(chooseFormat: true) } }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .sheet(isPresented: $fixing) {
            AutomaticFixSheet(alt: model.altText, titles: model.titles)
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

// Stage edits locally so Cancel leaves both the preview and export unchanged.
private struct AutomaticFixSheet: View {
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @State var alt: [String: AltTextDecision]
    @State var titles: [String: TitleDecision]

    private func missing(_ image: ImageInfo) -> Bool {
        guard let value = model.altText[image.key] else { return true }
        return !value.decorative && value.text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }

    var body: some View {
        let images = (model.analysis?.images ?? []).filter { $0.needsAltText && model.altText[$0.key]?.reviewed != true }
        VStack(alignment: .leading, spacing: OUX.space3) {
            Text("Alt text and slide titles").ouxFont(.heading).accessibilityAddTraits(.isHeader)
            Text("Add missing descriptions or check the suggestions. You can leave items for later.").ouxFont(.body)
            ScrollView {
                LazyVStack(alignment: .leading, spacing: OUX.space4) {
                    ForEach(images.filter(missing) + images.filter { !missing($0) }) { image in
                        imageRow(image)
                        Divider()
                    }
                    ForEach(model.titles.keys.filter { model.titles[$0]?.reviewed == false }.sorted { (Int($0) ?? 0) < (Int($1) ?? 0) }, id: \.self) { key in
                        let title = Binding(get: { titles[key]?.text ?? "" }, set: { text in
                            titles[key] = TitleDecision(text: text, reviewed: false)
                        })
                        Text("Slide \(key) title").ouxFont(.body, weight: .semibold)
                        TextField("Title for slide \(key)", text: title).textFieldStyle(.roundedBorder)
                        Toggle("Mark title as checked", isOn: Binding(get: { titles[key]?.reviewed == true }, set: { titles[key]?.reviewed = $0 }))
                            .toggleStyle(.squashCheckbox)
                            .disabled(title.wrappedValue.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                        Divider()
                    }
                }.padding(OUX.space2)
            }
            HStack {
                Button { dismiss() } label: { Text("Cancel").controlText() }.keyboardShortcut(.cancelAction)
                Spacer()
                Button {
                    for image in images {
                        guard var value = alt[image.key] else { continue }
                        value.text = value.text.trimmingCharacters(in: .whitespacesAndNewlines)
                        if value.decorative { value.text = "" }
                        // Emptied on purpose: the suggestion was wrong, so it
                        // must not be saved. The image counts as missing alt text.
                        model.altText[image.key] = value.decorative || !value.text.isEmpty ? value : nil
                    }
                    for (key, value) in titles {
                        if value.text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                            // Every slide needs a title, so the app's own one returns.
                            let own = model.analysis?.titles.first { String($0.slide) == key }?.suggestion ?? ""
                            model.titles[key] = TitleDecision(text: own, reviewed: false)
                        } else {
                            model.titles[key] = value
                        }
                    }
                    dismiss()
                    Task { await model.buildPreview() }
                } label: {
                    Text("Apply and Return to Export").controlText()
                }
                .buttonStyle(.borderedProminent)
            }.controlSize(.large)
        }
        .padding(OUX.space5)
        .frame(minWidth: 560, idealWidth: 720, minHeight: 360, idealHeight: 540)
    }

    private func imageRow(_ image: ImageInfo) -> some View {
        let key = image.key
        let value = Binding(get: { alt[key] ?? AltTextDecision(text: "", decorative: false, reviewed: false) },
                            set: { alt[key] = $0 })
        return HStack(alignment: .top, spacing: OUX.space4) {
            if let thumbnail = model.thumbnails[key] {
                Image(nsImage: thumbnail).resizable().scaledToFit().frame(width: 130, height: 100).accessibilityHidden(true)
            }
            VStack(alignment: .leading, spacing: OUX.space2) {
                Text("Slide \(image.slide) · \(image.name)").ouxFont(.body, weight: .semibold)
                TextField("Alt text for slide \(image.slide), \(image.name)", text: Binding(get: { value.wrappedValue.text }, set: { text in
                    value.wrappedValue = AltTextDecision(text: text, decorative: false, reviewed: false)
                }), axis: .vertical)
                .lineLimit(2...5).textFieldStyle(.roundedBorder).disabled(value.wrappedValue.decorative)
                Toggle("Decorative image (screen readers skip it)", isOn: Binding(get: { value.wrappedValue.decorative }, set: { flag in
                    value.wrappedValue = AltTextDecision(text: value.wrappedValue.text, decorative: flag, reviewed: flag)
                }))
                .toggleStyle(.squashCheckbox)
                if !value.wrappedValue.decorative && !value.wrappedValue.text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                    Toggle("Mark alt text as checked", isOn: value.reviewed)
                        .toggleStyle(.squashCheckbox)
                }
            }
        }
    }
}
