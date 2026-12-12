// SPDX-License-Identifier: GPL-3.0-or-later
// Automatic mode: upload, working, a quick check of written alt text and
// titles, ready. Every change the app can make is made; alt text and titles
// it wrote are checked by the person or stay marked for review in the file.

import AppKit
import SwiftUI

struct AutomaticScreens: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        switch model.automaticStage {
        case .upload: AutomaticUploadView()
        case let .working(step, detail): AutomaticWorkingView(step: step, detail: detail)
        case .check: AutomaticCheckView()
        case .ready: AutomaticReadyView()
        }
    }
}

private struct AutomaticUploadView: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space5) {
            PageHeading(
                title: String(localized: "Make a presentation accessible"),
                intro: String(localized: "Add a slide deck. The app makes every accessibility and neurodivergent-friendly change it can, then asks you to check any alt text and titles it wrote.")
            )
            DropZone(error: model.errorMessage, onChoose: model.chooseFile, onDrop: model.open)
            Callout(text: String(localized: "Automatic makes all changes without asking, except that you check the alt text and titles it wrote. Some issues can only be listed for you to fix. To check each change yourself, choose Review Each Change at the top right."))
        }
    }
}

private struct AutomaticWorkingView: View {
    @Environment(AppModel.self) private var model
    let step: Int
    let detail: String

    private let stages = [
        String(localized: "Checking slides"),
        String(localized: "Fixing contrast, fonts, spacing and layout"),
        String(localized: "Writing alt text"),
        String(localized: "Preparing your accessible copy"),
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
            }
            .frame(maxWidth: .infinity)
            Card {
                ForEach(stages.indices, id: \.self) { index in
                    let number = index + 1
                    HStack {
                        Text(number == step ? detail : stages[index]).ouxFont(.body)
                        Spacer()
                        Badge(kind: number < step ? .done : number == step ? .inProgress : .waiting)
                    }
                    .padding(OUX.space4)
                    if index < stages.count - 1 { Divider() }
                }
            }
            .frame(maxWidth: .infinity)
        }
    }
}

/// One screen between processing and saving: the alt text and titles the app
/// wrote, which screen readers read out as fact. The person checks them now,
/// or saves and leaves them marked for review.
private struct AutomaticCheckView: View {
    @Environment(AppModel.self) private var model
    @State private var reviewing = false
    // Captured once, so rows do not vanish while they are being edited.
    @State private var altKeys: [String] = []
    @State private var titleSlides: [Int] = []
    @State private var guessCount = 0

    private func image(_ key: String) -> ImageInfo? { model.analysis?.images.first { $0.key == key } }

    var body: some View {
        @Bindable var model = model
        VStack(alignment: .leading, spacing: OUX.space5) {
            PageHeading(
                title: String(localized: "Check what the app wrote"),
                intro: String(localized: "Alt text written: \(altKeys.count). Slide titles written: \(titleSlides.count). Screen readers read these out as if they were true, so check them before you save.")
            )
            if guessCount > 0 {
                Callout(symbol: "exclamationmark.triangle",
                        text: String(localized: "Some descriptions are only guesses at what a picture contains, such as “may show indoor, furniture”. Guesses: \(guessCount). They are left out of the file unless you check them here."))
            }
            if reviewing {
                if !altKeys.isEmpty {
                    VStack(alignment: .leading, spacing: OUX.space3) {
                        GroupHeading(title: String(localized: "Alt text"))
                        Card {
                            ForEach(altKeys, id: \.self) { key in
                                altRow(key)
                                if key != altKeys.last { Divider() }
                            }
                        }
                    }
                }
                if !titleSlides.isEmpty {
                    VStack(alignment: .leading, spacing: OUX.space3) {
                        GroupHeading(title: String(localized: "Slide titles"))
                        Card {
                            ForEach(titleSlides, id: \.self) { slide in
                                titleRow(slide)
                                if slide != titleSlides.last { Divider() }
                            }
                        }
                    }
                }
            }
            HStack(spacing: OUX.space3) {
                Spacer()
                Button("Save and Mark for Later") { Task { await model.finishCheck(confirmed: false) } }
                    .controlSize(.large)
                    .help("Saves the copy. Text you have not checked stays marked for review in the file, and guesses are left out.")
                if reviewing {
                    Button("Confirm and Continue") { Task { await model.finishCheck(confirmed: true) } }
                        .buttonStyle(.borderedProminent)
                        .controlSize(.large)
                        .keyboardShortcut(.defaultAction)
                } else {
                    Button("Review Now") { reviewing = true }
                        .buttonStyle(.borderedProminent)
                        .controlSize(.large)
                        .keyboardShortcut(.defaultAction)
                }
            }
            .disabled(model.isBusy)
        }
        .onAppear {
            altKeys = model.uncheckedAltKeys
            titleSlides = model.uncheckedTitleSlides
            guessCount = model.guessedAltKeys.count
        }
    }

    private func altRow(_ key: String) -> some View {
        let slide = image(key)?.slide ?? 0
        let text = Binding(get: { model.altText[key]?.text ?? "" }, set: { model.altText[key]?.text = $0 })
        let decorative = Binding(get: { model.altText[key]?.decorative ?? false }, set: { model.altText[key]?.decorative = $0 })
        return HStack(alignment: .top, spacing: OUX.space4) {
            Group {
                if let picture = model.thumbnails[key] {
                    Image(nsImage: picture).resizable().scaledToFit()
                } else {
                    Image(systemName: "photo").foregroundStyle(OUX.textMuted)
                }
            }
            .frame(width: 96, height: 72)
            .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: OUX.space2) {
                Text("Slide \(slide)").ouxFont(.small, weight: .bold).foregroundStyle(OUX.textMuted)
                TextField("Alt text for the image on slide \(slide)", text: text, axis: .vertical)
                    .ouxFont(.body)
                    .textFieldStyle(.roundedBorder)
                    .disabled(decorative.wrappedValue)
                Toggle("Decorative (screen readers skip it)", isOn: decorative)
                    .ouxFont(.small)
            }
        }
        .padding(OUX.space4)
    }

    private func titleRow(_ slide: Int) -> some View {
        let text = Binding(get: { model.titles[String(slide)]?.text ?? "" }, set: { model.titles[String(slide)]?.text = $0 })
        return HStack(spacing: OUX.space4) {
            Text("Slide \(slide)").ouxFont(.small, weight: .bold).foregroundStyle(OUX.textMuted)
                .frame(width: 96, alignment: .leading)
            TextField("Title for slide \(slide)", text: text)
                .ouxFont(.body)
                .textFieldStyle(.roundedBorder)
        }
        .padding(OUX.space4)
    }
}

private struct AutomaticReadyView: View {
    @Environment(AppModel.self) private var model

    private func slides(_ checks: [String]) -> Int {
        Set((model.preview?.items ?? []).filter { checks.contains($0.checkId) && $0.slide > 0 && ($0.status == .fixed || $0.status == .needsReview) }.map(\.slide)).count
    }

    private var autoAltCount: Int { model.altText.values.filter { !$0.reviewed && !$0.text.isEmpty }.count }
    private var autoTitleCount: Int { model.titles.values.filter { !$0.reviewed }.count }

    var body: some View {
        let counts = model.preview?.counts
        VStack(alignment: .leading, spacing: OUX.space5) {
            PageHeading(
                title: String(localized: "Your accessible copy is ready"),
                intro: String(localized: "\(model.outputName). Your original file has not changed.")
            )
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
            if let note = model.automaticFormatNote {
                Callout(text: note)
            }
            Callout(symbol: "exclamationmark.triangle", title: String(localized: "Before you share"),
                    text: autoAltCount + autoTitleCount > 0
                        ? String(localized: "Automatic fixes cannot prove that a presentation is fully accessible. Alt text and titles you have not checked are marked for review in the file. Open it in PowerPoint or Keynote to check them before you share it.")
                        : String(localized: "Automatic fixes cannot prove that a presentation is fully accessible. Check the file with a screen reader before you share it."))
            HStack(spacing: OUX.space3) {
                Spacer()
                Button("Start Again") { model.closeFile() }
                    .controlSize(.large)
                Button("Save Accessible Copy") { Task { await model.export() } }
                    .buttonStyle(.borderedProminent)
                    .controlSize(.large)
                    .keyboardShortcut(.defaultAction)
                    .disabled(model.isBusy)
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
