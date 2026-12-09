// SPDX-License-Identifier: GPL-3.0-or-later
// Settings window (⌘,) and the Help and Sources window.

import SwiftUI

struct SettingsView: View {
    @Environment(AppModel.self) private var model
    @AppStorage("textScale") private var textScale = 1.0

    private let languages = [("en-GB", "English (UK)"), ("en-US", "English (US)"), ("cy-GB", "Welsh"), ("ga-IE", "Irish"), ("fr-FR", "French"), ("de-DE", "German"), ("es-ES", "Spanish"), ("zh-CN", "Chinese (Simplified)")]

    var body: some View {
        @Bindable var model = model
        Form {
            Section("Text in this app") {
                Slider(value: $textScale, in: 1...2, step: 0.25) {
                    Text("Text size")
                } minimumValueLabel: {
                    Text("100%")
                } maximumValueLabel: {
                    Text("200%")
                }
                .accessibilityValue("\(Int(textScale * 100)) percent")
            }
            Section("Changes to presentations") {
                Picker("Dyslexia-friendly font", selection: $model.settings.font) {
                    ForEach(["Atkinson Hyperlegible Next", "Arial", "Verdana"], id: \.self) { Text($0).tag($0) }
                }
                Stepper("Minimum body text: \(model.settings.minimumPointSize) pt", value: $model.settings.minimumPointSize, in: 18...40, step: 2)
                Stepper("Busy slide threshold: \(model.settings.busySlideWords) words", value: $model.settings.busySlideWords, in: 20...150, step: 5)
                Picker("Presentation language", selection: $model.settings.language) {
                    ForEach(languages, id: \.0) { Text($0.1).tag($0.0) }
                }
                Text("The 24 pt minimum and 40-word threshold are defaults chosen for this tool, not published thresholds.")
                    .font(.callout)
                    .foregroundStyle(.secondary)
            }
            Section {
                Button("Restore Defaults") {
                    model.settings = .defaults
                    textScale = 1
                }
            }
        }
        .formStyle(.grouped)
        .frame(width: 520)
        .padding(.vertical)
    }
}

struct HelpView: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: OUX.space5) {
                Text("Help and sources").ouxFont(.title).accessibilityAddTraits(.isHeader)
                VStack(alignment: .leading, spacing: OUX.space2) {
                    Text("About").ouxFont(.heading).accessibilityAddTraits(.isHeader)
                    Text("Version \(AppInfo.version) (beta), build \(AppInfo.build)").ouxFont(.body)
                    Text("\(AppInfo.authorRole): \(AppInfo.author)").ouxFont(.body)
                    Link(destination: AppInfo.orcid) {
                        Text("ORCID: \(AppInfo.orcid.absoluteString)").ouxFont(.body)
                    }
                    .accessibilityHint("Opens in your web browser.")
                }
                section("What this app does", "Accessible Slides checks a PowerPoint deck against WCAG 2.2 AA and applies changes that help dyslexic, autistic and other neurodivergent people. It saves a new copy next to the original and never changes the original file.")
                section("Basic and Pro", "Basic applies every change for you. Pro lets you check issues, choose changes, preview them and confirm alt text and titles before you export. The app remembers your choice.")
                section("What automatic checks cannot do", "No automatic tool can prove that a presentation meets WCAG 2.2 AA. Alt text and titles written by the app are marked as unreviewed until you check them. Charts, video and links are listed for you to check.")
                section("Keynote and OpenDocument", "This beta reads PowerPoint (.pptx) files. In Keynote, choose File > Export To > PowerPoint. In LibreOffice, choose File > Save As and pick PowerPoint.")
                section("Privacy", "Everything runs on this Mac. The app has no accounts, tracking or analytics, and does not connect to the internet.")
                VStack(alignment: .leading, spacing: OUX.space3) {
                    Text("Sources").ouxFont(.heading).accessibilityAddTraits(.isHeader)
                    ForEach(model.catalogue?.sources ?? []) { source in
                        VStack(alignment: .leading, spacing: OUX.space1) {
                            Text(source.citation).ouxFont(.body)
                            if let url = URL(string: source.url) { Link(source.url, destination: url).ouxFont(.small) }
                        }
                    }
                }
                section("Licence", "Accessible Slides is free software under the GNU General Public License 3.0. You can inspect and change the code at github.com/Chris210/OpenUXTools. Atkinson Hyperlegible Next is used under the SIL Open Font License 1.1.")
            }
            .padding(OUX.space6)
            .frame(maxWidth: OUX.measure + 2 * OUX.space6, alignment: .leading)
        }
        .background(OUX.background)
        .frame(minWidth: 480, minHeight: 400)
    }

    private func section(_ title: String, _ text: String) -> some View {
        VStack(alignment: .leading, spacing: OUX.space2) {
            Text(title).ouxFont(.heading).accessibilityAddTraits(.isHeader)
            Text(text).ouxFont(.body).readableWidth()
        }
    }
}
