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

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space5) {
            PageHeading(
                title: String(localized: "Make your presentation accessible"),
                intro: String(localized: "Add a slide deck. The app makes every accessibility and neurodivergent-friendly change it can, then prepares a copy for you to save.")
            )
            DropZone(error: model.errorMessage, onChoose: model.chooseFile, onDrop: model.open)
            PDFConversionOffer()
            Callout(text: String(localized: "Automatic marks generated alt text and slide titles for review in the saved copy. Some issues can only be listed for you to fix. To check each change yourself, choose Review Each Change at the top right."))
        }
    }
}

private struct AutomaticWorkingView: View {
    @Environment(AppModel.self) private var model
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
            // A determinate bar with text, never motion alone.
            ProgressView(value: Double(step - 1), total: Double(stages.count)) {
                Text("Stage \(step) of \(stages.count): \(detail)").ouxFont(.body, weight: .semibold)
                    .contentTransition(.numericText(value: Double(step)))
            }
            .frame(maxWidth: .infinity)
            // The bar fills smoothly to each new stage.
            .animation(OUXMotion.glide, value: step)
            Card {
                ForEach(stages.indices, id: \.self) { index in
                    let number = index + 1
                    HStack {
                        VStack(alignment: .leading, spacing: OUX.space1) {
                            Text(number == step ? detail : stages[index]).ouxFont(.body)
                            if number == step, let progress = model.slideProgress {
                                Text(progress).ouxFont(.small, weight: .semibold)
                                    .monospacedDigit().foregroundStyle(OUX.accentText)
                            }
                        }
                        Spacer()
                        Badge(kind: number < step ? .done : number == step ? .inProgress : .waiting)
                    }
                    .padding(OUX.space4)
                    if index < stages.count - 1 { CardDivider() }
                }
            }
            .frame(maxWidth: .infinity)
        }
    }
}

private struct AutomaticReadyView: View {
    @Environment(AppModel.self) private var model

    private func slides(_ checks: [String]) -> Int {
        Set((model.preview?.items ?? []).filter { checks.contains($0.checkId) && $0.slide > 0 && ($0.status == .fixed || $0.status == .needsReview) }.map(\.slide)).count
    }

    @State private var fixing = false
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

    var body: some View {
        @Bindable var model = model
        let counts = model.preview?.counts
        VStack(alignment: .leading, spacing: OUX.space5) {
            PageHeading(
                title: String(localized: "Your accessible copy is ready"),
                intro: String(localized: "Your original file has not changed.")
            )
            ConvertedFromPDFNote()
            Picker("Save as", selection: $model.exportFormat) {
                ForEach(ExportFormat.allCases.filter { $0.isAvailable }) { format in
                    Text(format.label).tag(format)
                }
            }
            .disabled(model.isBusy)
            CopyNameField()
            // The summary, the warning and the buttons share one column,
            // so their edges line up.
            VStack(alignment: .leading, spacing: OUX.space5) {
            Card {
                VStack(alignment: .leading, spacing: OUX.space3) {
                    Text("\(counts?.changesApplied ?? 0) changes on \(counts?.slidesChanged ?? 0) slides").ouxFont(.heading)
                    // Numbers sit in their own left-aligned column, so they
                    // line up and stay close to their labels.
                    Grid(alignment: .leading, horizontalSpacing: OUX.space6, verticalSpacing: OUX.space3) {
                        row(String(localized: "Text, contrast and layout fixed"), String(localized: "\(slides(["text-contrast", "larger-text", "line-spacing", "left-aligned", "dyslexia-font", "bold-emphasis", "no-capitals"])) slides"))
                        row(String(localized: "Alt text not yet checked"), String(localized: "\(autoAltCount) images"))
                        row(String(localized: "Slide titles not yet checked"), String(localized: "\(autoTitleCount) slides"))
                        row(String(localized: "Animations and auto-advance removed"), String(localized: "\(slides(["reduce-motion", "timing"])) slides"))
                        row(String(localized: "Still need your review"), String(localized: "\(counts?.needsReview ?? 0) items"))
                    }
                }
                .padding(OUX.space5)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            if model.exportFormat == .key {
                Callout(text: String(localized: "Allow Every Slide to control Keynote when prompted. Check the layout and reading order after conversion."))
            } else if model.exportFormat == .pptx, let note = model.automaticFormatNote {
                Callout(text: note)
            }
            if missingAltCount + autoAltCount + autoTitleCount > 0 {
                VStack(alignment: .leading, spacing: OUX.space3) {
                    if missingAltCount > 0 {
                        Label(missingAltCount == 1 ? String(localized: "1 image needs alt text.") : String(localized: "\(missingAltCount) images need alt text."), systemImage: "photo")
                            .ouxFont(.body, weight: .semibold)
                    }
                    Button(missingAltCount > 0 ? "Add Alt Text" : "Check Alt Text and Titles") { fixing = true }
                        .controlSize(.large)
                        .disabled(model.isBusy)
                }
                .padding(OUX.space4)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(OUX.surfaceSunken, in: RoundedRectangle(cornerRadius: OUX.radiusMedium))
                .sheet(isPresented: $fixing) {
                    AutomaticFixSheet(alt: model.altText, titles: model.titles)
                }
            }
            Callout(symbol: "exclamationmark.triangle", title: String(localized: "Before you share"),
                    text: autoAltCount + autoTitleCount > 0
                        ? String(localized: "Automatic fixes cannot prove that a presentation is fully accessible. Alt text and titles you have not checked are marked for review in the file. Check them here or in the saved copy before sharing.")
                        : String(localized: "Automatic fixes cannot prove that a presentation is fully accessible. Check the file with a screen reader before you share it."))
            // Start Again and Save sit in the same pinned bar as Back and
            // Continue in Review Each Change: floating Liquid Glass buttons
            // on macOS 26 and later, the end of the page before that.
            // Button to progress: Save shows "Saving…" while the copy is made.
            StepActions(
                backTitle: String(localized: "Start Again"),
                nextTitle: String(localized: "Save Accessible Copy"),
                nextDisabled: model.isBusy && !model.isExporting,
                isWorking: model.isExporting,
                workingTitle: String(localized: "Saving…"),
                back: { model.closeFile() }
            ) {
                Task { await model.export() }
            }
            }
            .frame(maxWidth: .infinity)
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
                Button("Cancel") { dismiss() }.keyboardShortcut(.cancelAction)
                Spacer()
                Button("Apply and Return to Export") {
                    for image in images {
                        guard var value = alt[image.key] else { continue }
                        value.text = value.text.trimmingCharacters(in: .whitespacesAndNewlines)
                        if value.decorative { value.text = "" }
                        if value.decorative || !value.text.isEmpty {
                            model.altText[image.key] = value
                        }
                    }
                    for (key, value) in titles where !value.text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                        model.titles[key] = value
                    }
                    dismiss()
                    Task { await model.buildPreview() }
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
