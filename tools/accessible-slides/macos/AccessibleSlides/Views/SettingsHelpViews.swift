// SPDX-License-Identifier: GPL-3.0-or-later
// Settings window (⌘,) and the Help and Sources window.

import SwiftUI

/// The background colours offered in Settings. The colour values live in
/// the engine (BACKGROUND_COLOURS in catalogue.ts); these are the names and
/// the evidence shown beside the menu.
enum SlideBackground: String, CaseIterable, Identifiable {
    case deckDefault = "default", dyslexia, adhd, autism

    var id: String { rawValue }

    var label: String {
        switch self {
        case .deckDefault: String(localized: "Default (keep each slide’s background)")
        case .dyslexia: String(localized: "Dyslexia (yellow)")
        case .adhd: String(localized: "ADHD (blue)")
        case .autism: String(localized: "Autism (white)")
        }
    }

    /// The colour, for the swatch beside the menu. Matches BACKGROUND_COLOURS in the engine.
    var swatch: Color? {
        switch self {
        case .deckDefault: nil
        case .dyslexia: Color(red: 0xF8 / 255, green: 0xFD / 255, blue: 0x89 / 255)
        case .adhd: Color(red: 0xD6 / 255, green: 0xE9 / 255, blue: 0xF8 / 255)
        case .autism: .white
        }
    }

    /// Where the colour comes from, said plainly: published evidence or our own choice.
    var evidence: String {
        switch self {
        case .deckDefault:
            String(localized: "Slides keep their own backgrounds. If Soft background is on, pure white becomes off-white.")
        case .dyslexia:
            String(localized: "Yellow, #F8FD89. Evidence: adults with dyslexia, dyscalculia or dyspraxia preferred a yellow background (Otermans et al., 2026). This shade is the yellow tested by Rello and Bigham (2017), where warm backgrounds such as yellow were read faster than cool ones by people with and without dyslexia.")
        case .adhd:
            String(localized: "Blue, #D6E9F8. Evidence: adults with ADHD preferred a blue background (Otermans et al., 2026). No study we found gives a shade of blue, so this pale blue is our choice. Rello and Bigham (2017) found that a stronger blue slowed reading.")
        case .autism:
            String(localized: "White, #FFFFFF. Evidence: autistic adults preferred a white background, with blue a close second (Otermans et al., 2026). Preferences varied widely, so check with your audience.")
        }
    }
}

struct SettingsView: View {
    @Environment(AppModel.self) private var model
    @AppStorage("textScale") private var textScale = 1.0
    @AppStorage(IntelligenceSettings.useAppleIntelligenceKey) private var useAppleIntelligence = false
    @AppStorage(IntelligenceSettings.suggestPlainEnglishKey) private var suggestPlainEnglish = false
    @AppStorage(IntelligenceSettings.allowWritingToolsKey) private var allowWritingTools = false
    @AppStorage(IntelligenceSettings.readSlideTextKey) private var readSlideText = true
    @AppStorage(MenuIcons.showKey) private var showMenuIcons = false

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
            // Off by default, as macOS 27 hides most menu icons. On: every
            // item in each of the app's menu groups shows an icon.
            Section("Menus") {
                Toggle("Show menu icons", isOn: $showMenuIcons)
                Text("Shows a symbol beside every command in the app’s menus. Off by default, as in macOS 27.")
                    .font(.callout)
                    .foregroundStyle(.secondary)
            }
            Section("Changes to presentations") {
                Picker("Dyslexia-friendly font", selection: $model.settings.font) {
                    ForEach(model.fontChoices, id: \.self) { Text($0).tag($0) }
                }
                Stepper("Minimum body text: \(model.settings.minimumPointSize) pt", value: $model.settings.minimumPointSize, in: 18...40, step: 2)
                Stepper("Busy slide threshold: \(model.settings.busySlideWords) words", value: $model.settings.busySlideWords, in: 20...150, step: 5)
                Stepper("Busy slide threshold: \(model.settings.busySlideObjects) objects", value: $model.settings.busySlideObjects, in: 3...20, step: 1)
                Stepper("Long sentence threshold: \(model.settings.longSentenceWords) words", value: $model.settings.longSentenceWords, in: 12...40, step: 1)
                Text("The 24 pt minimum, the 40-word and 6-object busy slide thresholds and the 20-word sentence threshold are defaults chosen for this tool, not published thresholds.")
                    .font(.callout)
                    .foregroundStyle(.secondary)
            }
            Section("Slide background colour") {
                Picker("Background for every slide", selection: Binding(
                    get: { SlideBackground(rawValue: model.settings.backgroundColour) ?? .deckDefault },
                    set: { model.settings.backgroundColour = $0.rawValue }
                )) {
                    ForEach(SlideBackground.allCases) { Text($0.label).tag($0) }
                }
                let choice = SlideBackground(rawValue: model.settings.backgroundColour) ?? .deckDefault
                HStack(alignment: .firstTextBaseline, spacing: OUX.space2) {
                    if let swatch = choice.swatch {
                        RoundedRectangle(cornerRadius: 4)
                            .fill(swatch)
                            .overlay(RoundedRectangle(cornerRadius: 4).strokeBorder(.secondary, lineWidth: 1))
                            .frame(width: 20, height: 20)
                            .accessibilityHidden(true)
                    }
                    Text(choice.evidence)
                        .font(.callout)
                        .foregroundStyle(.secondary)
                        .fixedSize(horizontal: false, vertical: true)
                }
                Text("The colour is applied first, so text contrast is checked against it. Slides with pictures in their background or template keep their own background.")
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
                Text("This helps it say what an image is for, not just what it shows. The model reads the slide on this Mac only; nothing leaves this Mac. On unless you turn it off. Title and plain-English suggestions always read the slide’s text, because they are made from it.")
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
                    useAppleIntelligence = false
                    suggestPlainEnglish = false
                    allowWritingTools = false
                    readSlideText = true
                    showMenuIcons = false
                }
            }
        }
        .formStyle(.grouped)
        // Every switch in Settings, saved profiles included, squashes when pressed.
        .toggleStyle(.squashSwitch())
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
                section(String(localized: "Background colours"), String(localized: "Settings can give every slide one background colour, applied before contrast is checked. Settings shows each colour and the evidence for it. The colours come from one survey of preferences (Otermans et al., 2026), so check with your audience."))
                section(String(localized: "Bullet points and reward symbols"), String(localized: "A paragraph of three or more sentences becomes bullet points, one sentence each, only where the longer list still fits without touching anything else on the slide. Otherwise it is left as it is and gets a comment. Stars, trophies, medals and similar symbols that may be used as rewards get a comment suggesting gold coins, the reward icon most preferred in Otermans et al. (2026). Nothing is changed for them."))
                section(String(localized: "PDF files"), String(localized: "A PDF has lost the slide titles, reading order and structure that this app needs, so choose the original slide deck whenever you can. If you only have the PDF, the Import screen offers to convert it to slides with LibreOffice, which is free. The result is a guess: slide titles will be missing, text may be split into separate boxes and the layout may change, so check every slide carefully. The PDF itself is not changed. The Make Slides Accessible action does not convert PDFs."))
                section(String(localized: "Shortcuts, Siri, Spotlight and Finder"), String(localized: "The Make Slides Accessible action applies every Automatic Mode fix to a presentation without opening a window, and saves the copy next to the original. No one checks this copy before it is saved, so suggested alt text and slide titles are never written into it: each is left as a comment on its slide for you to check. Find it in the Shortcuts app, ask Siri to “Make slides accessible with EverySlide”, or search for it in Spotlight. To use it in Finder, make a shortcut with this action, then in the shortcut’s details turn on Use as Quick Action and Finder. You can then Control-click a presentation and choose Quick Actions."))
                section(String(localized: "Alt text suggestions"), String(localized: "On macOS 27 with Apple Intelligence turned on, the app asks Apple’s on-device model to describe each image. On other Macs it uses Apple’s Vision framework, which reads text in the image and names what it may show. Both run on this Mac. Every suggestion is marked as needing your review, because only you know what an image is for. \(AltTextSuggester.usesAppleIntelligence ? String(localized: "This Mac is using Apple Intelligence.") : String(localized: "This Mac is using the Vision framework."))"))
                section(String(localized: "Text and tables in pictures"), String(localized: "On macOS 26 and later, Apple’s Vision framework reads the title, text and tables in each picture, such as a screenshot, so alt text suggestions can name them. For a deck converted from a PDF, it also reads the title on each page and suggests it as the slide title. This runs on this Mac and nothing is uploaded. Check every suggestion."))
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
                section(String(localized: "Privacy"), String(localized: "EverySlide checks and fixes your presentation on this Mac. LibreOffice and Keynote, when used to convert files, also run on this Mac. Sparkle connects to GitHub to check for and download updates.") + " " + String(localized: "Help › Provide Feedback… opens a feedback form in your web browser. Microsoft hosts the form on Microsoft Forms, and Microsoft’s privacy statement applies to what you enter there."))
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
                    paragraph("Nothing is used to train AI. Alt text, slide title and plain-English suggestions come from Apple Intelligence’s on-device model where your Mac has it, and otherwise from the app’s own rules and Apple’s Vision and Natural Language frameworks. All of these run on this Mac. The app never uses Apple’s Private Cloud Compute. Apple Intelligence suggestions are off unless you turn them on in Settings.")
                    paragraph("When Apple Intelligence writes alt text, it also reads the slide’s title and text, unless you turn that off in Settings. It still runs on this Mac only.")
                    paragraph("Apple’s Writing Tools are off in this app unless you turn them on in Settings. Writing Tools can send the text you select to Apple’s Private Cloud Compute servers, or to ChatGPT if you have turned that on.")
                    paragraph("The Make Slides Accessible action in Shortcuts, Siri and Spotlight works the same way, on this Mac.")
                    paragraph("Help › Provide Feedback… opens a feedback form in your web browser. Microsoft hosts the form on Microsoft Forms, and Microsoft’s privacy statement applies to what you enter there.")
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
