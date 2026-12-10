// SPDX-License-Identifier: GPL-3.0-or-later
// Automatic mode: upload, working, ready. Every change is applied with no
// decisions. Alt text and titles written automatically are still listed as
// unreviewed in the report.

import AppKit
import SwiftUI

struct AutomaticScreens: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        switch model.automaticStage {
        case .upload: AutomaticUploadView()
        case let .working(step, detail): AutomaticWorkingView(step: step, detail: detail)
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
                intro: String(localized: "Add a slide deck. Every accessibility and neurodivergent-friendly fix is applied for you, then your accessible copy is ready to save. No decisions needed.")
            )
            DropZone(error: model.errorMessage, onChoose: model.chooseFile, onDrop: model.open)
            Callout(text: String(localized: "Automatic Mode makes all changes without asking. To check each change yourself, switch to Pro Mode at the top right. The app remembers your choice next time you open it."))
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
                        Badge(kind: number < step ? .done : number == step ? .suggestion : .off)
                            .accessibilityLabel(number < step ? "Done" : number == step ? "In progress" : "Waiting")
                    }
                    .padding(OUX.space4)
                    if index < stages.count - 1 { Divider() }
                }
            }
            .frame(maxWidth: .infinity)
            Callout(text: String(localized: "Everything runs on this device. When it is finished, this screen shows your accessible copy."))
        }
    }
}

private struct AutomaticReadyView: View {
    @Environment(AppModel.self) private var model

    private func slides(_ checks: [String]) -> Int {
        Set((model.preview?.items ?? []).filter { checks.contains($0.checkId) && $0.slide > 0 && ($0.status == .fixed || $0.status == .needsReview) }.map(\.slide)).count
    }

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
                    row(String(localized: "Text, contrast and layout fixed"), String(localized: "\(slides(["text-contrast", "larger-text", "line-spacing", "left-aligned", "dyslexia-font", "bold-emphasis", "no-capitals"])) slides"))
                    row(String(localized: "Alt text written automatically"), String(localized: "\(autoAltCount) images"))
                    row(String(localized: "Slide titles added"), String(localized: "\(autoTitleCount) slides"))
                    row(String(localized: "Animations and auto-advance removed"), String(localized: "\(slides(["reduce-motion", "timing"])) slides"))
                    row(String(localized: "Still need your review"), String(localized: "\(counts?.needsReview ?? 0) items"))
                }
                .padding(OUX.space5)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            if let note = model.automaticFormatNote {
                Callout(text: note)
            }
            if missingAltCount > 0 {
                Callout(symbol: "photo", text: String(localized: "\(missingAltCount) images still have no alt text, because no description could be suggested for them on this Mac. Add alt text in Pro Mode, or in PowerPoint or Keynote, before you share the file."))
            }
            Callout(symbol: "exclamationmark.triangle", title: String(localized: "Before you share"),
                    text: String(localized: "Automatic fixes cannot prove that a presentation meets WCAG 2.2 AA. The \(autoAltCount) alt texts and \(autoTitleCount) slide titles were written without your review, so check them before you share the file. Pro Mode lets you approve each change."))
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
        HStack {
            Text(label).ouxFont(.body)
            Spacer()
            Text(value).ouxFont(.body, weight: .bold)
        }
        .accessibilityElement(children: .combine)
    }
}
