// SPDX-License-Identifier: GPL-3.0-or-later
// Settings window (⌘,) and the Help and Sources window.

import SwiftUI

struct SettingsView: View {
    @Environment(AppModel.self) private var model
    @AppStorage("textScale") private var textScale = 1.0
    @AppStorage(IntelligenceSettings.useAppleIntelligenceKey) private var useAppleIntelligence = true
    @AppStorage(IntelligenceSettings.suggestPlainEnglishKey) private var suggestPlainEnglish = false
    @AppStorage(IntelligenceSettings.allowWritingToolsKey) private var allowWritingTools = false
    @AppStorage(IntelligenceSettings.readSlideTextKey) private var readSlideText = false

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
                Stepper("Busy slide threshold: \(model.settings.busySlideObjects) objects", value: $model.settings.busySlideObjects, in: 3...20, step: 1)
                Stepper("Long sentence threshold: \(model.settings.longSentenceWords) words", value: $model.settings.longSentenceWords, in: 12...40, step: 1)
                Text("The 24 pt minimum, the 40-word and 6-object busy slide thresholds and the 20-word sentence threshold are defaults chosen for this tool, not published thresholds.")
                    .font(.callout)
                    .foregroundStyle(.secondary)
            }
            SavedProfilesSection()
            Section("Apple Intelligence") {
                Toggle("Suggest alt text and slide titles with Apple Intelligence", isOn: $useAppleIntelligence)
                    .disabled(!OnDeviceIntelligence.isSupported)
                Toggle("Suggest plain-English versions of long sentences", isOn: $suggestPlainEnglish)
                    .disabled(!OnDeviceIntelligence.isSupported || !useAppleIntelligence)
                Toggle("Let Apple Intelligence read each slide’s title and text when it writes alt text", isOn: $readSlideText)
                    .disabled(!OnDeviceIntelligence.isSupported || !useAppleIntelligence)
                Text("Suggestions are written in each slide’s own language. Where that is unclear, or Apple Intelligence cannot write it, the app’s own suggestion is used instead.")
                    .font(.callout)
                    .foregroundStyle(.secondary)
                Text("This helps it say what an image is for, not just what it shows. The model reads the slide on this Mac only; nothing leaves this Mac. Off unless you turn it on. Title and plain-English suggestions always read the slide’s text, because they are made from it.")
                    .font(.callout)
                    .foregroundStyle(.secondary)
                Text(OnDeviceIntelligence.isSupported
                     ? "These run on this Mac only, with Apple’s on-device model. Your slides are not sent anywhere. Every suggestion is marked for your review."
                     : "Apple Intelligence is not available on this Mac, so suggestions come from the app’s own rules and Apple’s Vision framework, on this Mac.")
                    .font(.callout)
                    .foregroundStyle(.secondary)
            }
            Section("Writing Tools") {
                Toggle("Allow Apple’s Writing Tools in text boxes", isOn: $allowWritingTools)
                Label {
                    Text("If you turn this on, text you select and send to Writing Tools may leave this Mac. Apple can process it on its Private Cloud Compute servers, and, if you have turned on ChatGPT in System Settings, OpenAI can receive it. There it is processed by AI models. Keep this off to keep all text on this Mac.")
                } icon: {
                    Image(systemName: "exclamationmark.triangle").foregroundStyle(OUX.warning)
                }
                .font(.callout)
            }
            Section("Export") {
                Picker("Default format (Review Each Change only)", selection: $model.defaultExportFormat) {
                    ForEach(ExportFormat.allCases) { Text($0.label).tag($0) }
                }
                Text("Automatic Mode saves in the same format as the file you opened.")
                    .font(.callout)
                    .foregroundStyle(.secondary)
                Toggle("Include the accessibility report (HTML)", isOn: $model.includeReportByDefault)
                Text(LibreOfficeLink.text(OfficeConverter.isAvailable
                     ? String(localized: "You can still choose a different format, and whether to include the report, each time you export.")
                     : String(localized: "PDF and ODP export need LibreOffice, which is free. You can still choose a different format each time you export.")))
                    .font(.callout)
                    .foregroundStyle(.secondary)
            }
            Section {
                Button("Restore Defaults") {
                    model.settings = .defaults
                    model.defaultExportFormat = .pptx
                    model.includeReportByDefault = false
                    textScale = 1
                    useAppleIntelligence = true
                    suggestPlainEnglish = false
                    allowWritingTools = false
                    readSlideText = false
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
                section(String(localized: "What this app does"), String(localized: "EverySlide checks a PowerPoint deck against WCAG 2.2 AA and applies changes that help dyslexic, autistic and other neurodivergent people. Choose where to save the new copy. The original file stays unchanged."))
                section(String(localized: "Automatic and Review Each Change"), String(localized: "Automatic takes you straight to saving and flags generated alt text and titles for later review. Review Each Change lets you check issues, choose changes, preview them and confirm alt text and titles before you export. The app remembers your choice."))
                section(String(localized: "What automatic checks cannot do"), String(localized: "No automatic tool can prove that a presentation meets WCAG 2.2 AA. Alt text and titles written by the app are marked as unreviewed until you check them. Charts, video and links are listed for you to check."))
                section(String(localized: "Keynote and OpenDocument"), String(localized: "This beta reads PowerPoint (.pptx and .ppt), Keynote (.key), OpenDocument (.odp) and WPS Presentation (.dps and .dpt) files. Keynote files are converted to .pptx by Keynote, which must be installed; macOS asks once for permission. Old .ppt, .odp and WPS files are converted to .pptx on this Mac with LibreOffice, which is free and must be installed separately. When you export, you choose the format: PowerPoint, Keynote, PDF or OpenDocument. Each conversion between Keynote and PowerPoint can change some animations, effects and reading order, so check the result before you share it."))
                section(String(localized: "PDF files"), String(localized: "A PDF has lost the slide titles, reading order and structure that this app needs, so choose the original slide deck whenever you can. If you only have the PDF, the Import screen offers to convert it to slides with LibreOffice, which is free. The result is a guess: slide titles will be missing, text may be split into separate boxes and the layout may change, so check every slide carefully. The PDF itself is not changed. The Make Slides Accessible action does not convert PDFs."))
                section(String(localized: "Shortcuts, Siri, Spotlight and Finder"), String(localized: "The Make Slides Accessible action applies every Automatic Mode fix to a presentation without opening a window, and saves the copy next to the original. Find it in the Shortcuts app, ask Siri to “Make slides accessible with EverySlide”, or search for it in Spotlight. To use it in Finder, make a shortcut with this action, then in the shortcut’s details turn on Use as Quick Action and Finder. You can then Control-click a presentation and choose Quick Actions."))
                section(String(localized: "Alt text suggestions"), String(localized: "On macOS 27 with Apple Intelligence turned on, the app asks Apple’s on-device model to describe each image. On other Macs it uses Apple’s Vision framework, which reads text in the image and names what it may show. Both run on this Mac. Every suggestion is marked as needing your review, because only you know what an image is for. \(AltTextSuggester.usesAppleIntelligence ? String(localized: "This Mac is using Apple Intelligence.") : String(localized: "This Mac is using the Vision framework."))"))
                VStack(alignment: .leading, spacing: OUX.space2) {
                    Text("Saving as PDF or ODP").ouxFont(.heading).accessibilityAddTraits(.isHeader)
                    Text(LibreOfficeLink.text(String(localized: "PowerPoint export works on its own. PDF and OpenDocument (.odp) export use LibreOffice, which is free and open source and must be installed separately. It runs on this Mac with no window, and your file is not uploaded. PDFs are tagged for screen readers (PDF/UA), but check them with a PDF accessibility checker before you share them. \(OfficeConverter.isAvailable ? String(localized: "LibreOffice is installed on this Mac.") : String(localized: "LibreOffice is not installed on this Mac."))")))
                        .ouxFont(.body).readableWidth()
                    if !OfficeConverter.isAvailable {
                        Link(destination: OfficeConverter.downloadPage) {
                            Text("Get LibreOffice").ouxFont(.body)
                        }
                        .accessibilityHint("Opens in your web browser.")
                    }
                }
                section(String(localized: "Privacy"), String(localized: "EverySlide checks and fixes your presentation on this Mac. LibreOffice and Keynote, when used to convert files, also run on this Mac. Sparkle connects to GitHub to check for and download updates."))
                VStack(alignment: .leading, spacing: OUX.space3) {
                    Text("Sources").ouxFont(.heading).accessibilityAddTraits(.isHeader)
                    ForEach(model.catalogue?.sources ?? []) { source in
                        Text(source.reference)
                            .ouxFont(.body)
                            .readableWidth()
                    }
                }
                section(String(localized: "Licence"), String(localized: "EverySlide is free software under the GNU General Public License 3.0. You can inspect and change the code at github.com/Chris210/OpenUXTools. Atkinson Hyperlegible Next is used under the SIL Open Font License 1.1."))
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
            Text(LibreOfficeLink.text(text)).ouxFont(.body).readableWidth()
        }
    }
}

// MARK: - Privacy

/// Explains, in plain language, how slides are kept private. Every claim
/// here must stay true of the code: local slide processing, no accounts, no
/// analytics, alt text suggestions from Apple Intelligence's on-device model
/// or Apple's Vision framework, both on this Mac.
struct PrivacySheet: View {
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space4) {
            HStack(spacing: OUX.space3) {
                Image(systemName: "lock.shield")
                    .font(.system(size: 32))
                    .foregroundStyle(OUX.accentText)
                    .accessibilityHidden(true)
                Text("Your slides stay private")
                    .ouxFont(.heading)
                    .accessibilityAddTraits(.isHeader)
            }
            ScrollView {
                VStack(alignment: .leading, spacing: OUX.space4) {
                    paragraph("EverySlide checks and fixes your presentation on this Mac. It does not upload, share or keep your slides anywhere else, and it has no accounts, tracking or analytics. Sparkle connects to GitHub to check for and download updates.")
                    paragraph("Nothing is used to train AI. Alt text, slide title and plain-English suggestions come from Apple Intelligence’s on-device model where your Mac has it, and otherwise from the app’s own rules and Apple’s Vision and Natural Language frameworks. All of these run on this Mac. The app never uses Apple’s Private Cloud Compute. You can turn Apple Intelligence suggestions off in Settings.")
                    paragraph("Apple Intelligence reads a slide’s title and text when it writes alt text only if you turn that on in Settings. It still runs on this Mac only.")
                    paragraph("Apple’s Writing Tools are off in this app unless you turn them on in Settings. Writing Tools can send the text you select to Apple’s Private Cloud Compute servers, or to ChatGPT if you have turned that on.")
                    paragraph("The Make Slides Accessible action in Shortcuts, Siri and Spotlight works the same way, on this Mac.")
                    paragraph("Confidential information in your slides stays confidential. The app reads your file and saves a new accessible copy next to it. It never changes the original. On this Mac it keeps only your settings, a list of recent files and temporary preview copies.")
                    paragraph("The names of files you open also appear in File › Open Recent and in the app’s Dock menu, as with other Mac apps. To remove them, choose File › Open Recent › Clear Menu.")
                    Text(LibreOfficeLink.text(String(localized: "Keynote, older PowerPoint, OpenDocument and WPS files are opened with Keynote or LibreOffice on this Mac. If you save the copy in a folder that syncs, such as iCloud Drive or OneDrive, that service copies it like any other file.")))
                        .ouxFont(.body)
                        .foregroundStyle(OUX.text)
                        .fixedSize(horizontal: false, vertical: true)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    Text("Check for yourself")
                        .ouxFont(.bodyLarge, weight: .bold)
                        .accessibilityAddTraits(.isHeader)
                    paragraph("EverySlide is free and open source under the GNU General Public License version 3.0 (GPL 3.0). Anyone can read and inspect the code to confirm that it works as described here.")
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            HStack(spacing: OUX.space3) {
                Link(destination: AppInfo.sourceCode) {
                    Text("View the Source Code")
                }
                .accessibilityHint(Text("Opens the project on GitHub in your web browser"))
                Spacer()
                Button("Done") { dismiss() }
                    .buttonStyle(.borderedProminent)
                    .keyboardShortcut(.defaultAction)
            }
            .controlSize(.large)
        }
        .padding(OUX.space6)
        .frame(width: 560)
        .frame(minHeight: 480, idealHeight: 560)
    }

    private func paragraph(_ text: LocalizedStringKey) -> some View {
        Text(text)
            .ouxFont(.body)
            .foregroundStyle(OUX.text)
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .leading)
    }
}
