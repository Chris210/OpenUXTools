// SPDX-License-Identifier: GPL-3.0-or-later
// Settings window (⌘,) and the Help and Sources window.

import SwiftUI

struct SettingsView: View {
    @Environment(AppModel.self) private var model
    @AppStorage("textScale") private var textScale = 1.0
    @State private var appLanguage = InterfaceLanguages.chosen
    /// The language the app opened in, to tell when a restart is needed.
    @State private var launchLanguage = InterfaceLanguages.chosen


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
                Picker("App language", selection: $appLanguage) {
                    Text("Same as your Mac").tag("")
                    ForEach(InterfaceLanguages.all()) { Text($0.name).tag($0.tag) }
                }
                .onChange(of: appLanguage) { _, code in InterfaceLanguages.choose(code) }
                if appLanguage != launchLanguage {
                    HStack {
                        Text("The new language is used when the app restarts.")
                            .font(.callout)
                            .foregroundStyle(.secondary)
                        Spacer()
                        Button("Restart Now") { InterfaceLanguages.restart() }
                    }
                }
            }
            Section("Changes to presentations") {
                Picker("Dyslexia-friendly font", selection: $model.settings.font) {
                    ForEach(["Atkinson Hyperlegible Next", "Arial", "Verdana"], id: \.self) { Text($0).tag($0) }
                }
                Stepper("Minimum body text: \(model.settings.minimumPointSize) pt", value: $model.settings.minimumPointSize, in: 18...40, step: 2)
                Stepper("Busy slide threshold: \(model.settings.busySlideWords) words", value: $model.settings.busySlideWords, in: 20...150, step: 5)
                Picker("Presentation language", selection: $model.settings.language) {
                    ForEach(PresentationLanguages.all()) { Text($0.name).tag($0.tag) }
                }
                Text("Screen readers use this to pronounce text in your slides that has no language set. Text already marked with a language is kept.")
                    .font(.callout)
                    .foregroundStyle(.secondary)
                Text("The 24 pt minimum and 40-word threshold are defaults chosen for this tool, not published thresholds.")
                    .font(.callout)
                    .foregroundStyle(.secondary)
            }
            Section("Export") {
                Picker("Default format (Pro mode only)", selection: $model.defaultExportFormat) {
                    ForEach(ExportFormat.allCases) { Text($0.label).tag($0) }
                }
                Text("Automatic mode saves in the same format as the file you opened.")
                    .font(.callout)
                    .foregroundStyle(.secondary)
                Toggle("Include the accessibility report (HTML)", isOn: $model.includeReportByDefault)
                Text(OfficeConverter.isAvailable
                     ? "You can still choose a different format, and whether to include the report, each time you export."
                     : "PDF and ODP export need LibreOffice, which is free. You can still choose a different format each time you export.")
                    .font(.callout)
                    .foregroundStyle(.secondary)
            }
            Section {
                Button("Restore Defaults") {
                    model.settings = .defaults
                    model.defaultExportFormat = .pptx
                    model.includeReportByDefault = false
                    textScale = 1
                    appLanguage = ""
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
                section(String(localized: "What this app does"), String(localized: "Accessible Slides checks a PowerPoint deck against WCAG 2.2 AA and applies changes that help dyslexic, autistic and other neurodivergent people. It saves a new copy next to the original and never changes the original file."))
                section(String(localized: "Automatic and Pro"), String(localized: "Automatic applies every change for you. Pro lets you check issues, choose changes, preview them and confirm alt text and titles before you export. The app remembers your choice."))
                section(String(localized: "What automatic checks cannot do"), String(localized: "No automatic tool can prove that a presentation meets WCAG 2.2 AA. Alt text and titles written by the app are marked as unreviewed until you check them. Charts, video and links are listed for you to check."))
                section(String(localized: "Keynote and OpenDocument"), String(localized: "This beta reads PowerPoint (.pptx and .ppt), Keynote (.key), OpenDocument (.odp) and WPS Presentation (.dps and .dpt) files. Keynote files are converted to .pptx by Keynote, which must be installed; macOS asks once for permission. Old .ppt, .odp and WPS files are converted to .pptx on this Mac with LibreOffice, which is free and must be installed separately. When you export, you choose the format: PowerPoint, Keynote, PDF or OpenDocument. Each conversion between Keynote and PowerPoint can change some animations, effects and reading order, so check the result before you share it."))
                VStack(alignment: .leading, spacing: OUX.space2) {
                    Text("Saving as PDF or ODP").ouxFont(.heading).accessibilityAddTraits(.isHeader)
                    Text("PowerPoint export works on its own. PDF and OpenDocument (.odp) export use LibreOffice, which is free and open source and must be installed separately. It runs on this Mac with no window, and your file is not uploaded. PDFs are tagged for screen readers (PDF/UA), but check them with a PDF accessibility checker before you share them. \(OfficeConverter.isAvailable ? String(localized: "LibreOffice is installed on this Mac.") : String(localized: "LibreOffice is not installed on this Mac."))")
                        .ouxFont(.body).readableWidth()
                    if !OfficeConverter.isAvailable {
                        Link(destination: OfficeConverter.downloadPage) {
                            Text("Get LibreOffice").ouxFont(.body)
                        }
                        .accessibilityHint("Opens in your web browser.")
                    }
                }
                section(String(localized: "Privacy"), String(localized: "Everything runs on this Mac. The app has no accounts, tracking or analytics, and does not connect to the internet. LibreOffice and Keynote, when used to convert files, also run on this Mac."))
                VStack(alignment: .leading, spacing: OUX.space3) {
                    Text("Sources").ouxFont(.heading).accessibilityAddTraits(.isHeader)
                    ForEach(model.catalogue?.sources ?? []) { source in
                        Text(source.reference)
                            .ouxFont(.body)
                            .readableWidth()
                    }
                }
                section(String(localized: "Licence"), String(localized: "Accessible Slides is free software under the GNU General Public License 3.0. You can inspect and change the code at github.com/Chris210/OpenUXTools. Atkinson Hyperlegible Next is used under the SIL Open Font License 1.1."))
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
