// SPDX-License-Identifier: GPL-3.0-or-later
// Settings window (⌘,) and the Help and Sources window.

import AppKit
import AVFoundation
import SwiftUI

/// The background colours offered on Choose fixes. The colour values live in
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

    /// The colour, for the swatch beside the menu and the example slide in setup. Matches BACKGROUND_COLOURS in the engine.
    var rgb: Contrast.RGB? {
        switch self {
        case .deckDefault: nil
        case .dyslexia: Contrast.RGB(r: 0xF8 / 255, g: 0xFD / 255, b: 0x89 / 255)
        case .adhd: Contrast.RGB(r: 0xD6 / 255, g: 0xE9 / 255, b: 0xF8 / 255)
        case .autism: Contrast.RGB(r: 1, g: 1, b: 1)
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

/// Settings (⌘,): panes along a toolbar, as Mac settings windows have (HIG,
/// Settings › macOS). Only what is set once lives here. Choices that change
/// a presentation (font, text size, thresholds, background colour) sit on
/// Choose fixes, beside the change they control (HIG: task-specific options
/// in the screens they affect).
struct SettingsView: View {
    /// Larger text needs a wider window, or labels and menus collide.
    @Environment(\.ouxTextScale) private var scale
    /// Shared with Choose fixes, whose Change Level button opens General.
    static let tabKey = "settingsTab"
    @AppStorage(SettingsView.tabKey) private var tab = "automatic"

    var body: some View {
        // Tabs in the order people are most likely to change them (Chris,
        // 25 December 2026): what Automatic does, then the WCAG level and the
        // app's text size, how copies are saved, Apple Intelligence, and
        // saved profiles, which are made on Choose fixes.
        TabView(selection: $tab) {
            AutomaticSettingsPane()
                .tabItem { Label("Automatic", systemImage: "wand.and.stars") }
                .tag("automatic")
            GeneralSettingsPane()
                .tabItem { Label("General", systemImage: "gearshape") }
                .tag("general")
            SavingSettingsPane()
                .tabItem { Label("Saving", systemImage: "square.and.arrow.down") }
                .tag("saving")
            IntelligenceSettingsPane()
                .tabItem { Label("Apple Intelligence", systemImage: "sparkles") }
                .tag("intelligence")
            ProfilesSettingsPane()
                .tabItem { Label("Profiles", systemImage: "slider.horizontal.3") }
                .tag("profiles")
            SupportSettingsPane()
                .tabItem { Label("Support", systemImage: "heart") }
                .tag("support")
        }
        // Every switch in Settings, saved profiles included, squashes when pressed.
        .toggleStyle(.squashSwitch())
        .frame(width: 560 * min(scale, 1.5))
    }
}

/// A Settings tab as tall as its contents. With larger text it could be
/// taller than the screen, so it stops at a fixed height and scrolls.
private struct PaneHeight: ViewModifier {
    @Environment(\.ouxTextScale) private var scale

    func body(content: Content) -> some View {
        if scale > 1 { content.frame(height: 620) } else { content.fixedSize(horizontal: false, vertical: true) }
    }
}

/// The choices made on Choose fixes, for people who only use Automatic. They
/// are the same settings, so the two places always agree.
private struct AutomaticSettingsPane: View {
    @Environment(AppModel.self) private var model
    @AppStorage(AutomaticChoices.uncheckedKey) private var unchecked = "write"
    @AppStorage(AutomaticChoices.asksWhereKey) private var asksWhere = true

    var body: some View {
        @Bindable var model = model
        Form {
            // First, because it sets the switches at the end.
            Section("Who is this for?") { AudienceControl() }
            Section {
                Picker("Unchecked alt text and titles", selection: $unchecked) {
                    Text("Write them into the file").menuText().tag("write")
                    Text("Leave them as comments on their slides").menuText().tag("comments")
                }
                .menuTextSize()
                Text("Shortcuts, Siri and Quick Actions always leave them as comments, because no one checks those copies.")
                    .noteStyle()
            }
            Section {
                Toggle("Ask where to save each copy", isOn: $asksWhere)
                Text("When this is off, Automatic saves the copy beside the original without asking.")
                    .noteStyle()
            }
            SavingSections()
            Section("Text and background") {
                Picker("Font", selection: $model.settings.font) {
                    ForEach(model.fontChoices, id: \.self) { Text($0).menuText().tag($0) }
                }
                .menuTextSize()
                Stepper("Minimum size: \(model.ownMinimumPointSize) pt", value: $model.ownMinimumPointSize, in: 18...40, step: 2)
                BackgroundColourControl()
            }
            Section {
                if let catalogue = model.catalogue {
                    ForEach(catalogue.checks) { check in
                        Toggle(check.displayTitle, isOn: model.binding(for: check.id))
                    }
                }
            } header: {
                Text("Changes to make")
            } footer: {
                Text("Review Each Change uses the same profile, changes, font, size and background colour.")
                    .noteStyle()
            }
            Section {
                Button {
                    model.restoreDefaultProfile()
                    model.settings.font = EngineSettings.defaults.font
                    model.ownMinimumPointSize = EngineSettings.defaults.minimumPointSize
                    model.settings.backgroundColour = EngineSettings.defaults.backgroundColour
                    unchecked = "write"
                    asksWhere = true
                    model.defaultExportFormat = nil
                    model.defaultReportFormats = []
                } label: {
                    Text("Restore Automatic Defaults").controlText()
                }
            }
        }
        .formStyle(.grouped)
        .frame(height: 560)
    }
}

/// The format and reports both modes start with. Automatic asks for neither
/// while it works, so they are in its own settings too.
private struct SavingSections: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        @Bindable var model = model
        Section {
            Picker("Default format", selection: $model.defaultExportFormat) {
                Text("Same as the original").menuText().tag(ExportFormat?.none)
                ForEach(ExportFormat.allCases) { Text($0.label).menuText().tag(ExportFormat?.some($0)) }
            }
            .menuTextSize()
            if !OfficeConverter.isAvailable {
                Text(LibreOfficeLink.text(String(localized: "PDF and ODP need LibreOffice, which is free.")))
                    .noteStyle()
                    .readableLinks()
            }
        }
        Section("Accessibility report") {
            ReportFormatToggles(selection: $model.defaultReportFormats)
        }
    }
}

/// How copies are saved.
private struct SavingSettingsPane: View {
    var body: some View {
        Form {
            SavingSections()
        }
        .formStyle(.grouped)
        .modifier(PaneHeight())
    }
}

/// Why support matters, and where to give it. Plain facts, and no pressure.
private struct SupportSettingsPane: View {
    var body: some View {
        Form {
            Section("Keep EverySlide free") {
                Text("EverySlide is free and open source, with no adverts, tracking or locked features. Keeping it working takes time: each new version of macOS and PowerPoint needs testing, and each new accessibility check needs research.")
                    .ouxFont(.body).readableWidth()
                Text("If it has saved you an evening of fixing slides, or helped one student read them, please consider paying something towards it. People who can pay keep it free for people who cannot.")
                    .ouxFont(.body).readableWidth()
                Button { AppInfo.openSupportPage() } label: {
                    Label("Support EverySlide on Gumroad", systemImage: "heart.fill").controlLabel()
                }
                .controlSize(.large)
                .buttonStyle(.borderedProminent)
                Text("This opens Gumroad in your web browser. Everything keeps working whether you pay or not.")
                    .noteStyle()
            }
        }
        .formStyle(.grouped)
        .modifier(PaneHeight())
    }
}

/// The app itself: its text size and menus, and restoring every default.
private struct GeneralSettingsPane: View {
    @Environment(AppModel.self) private var model
    @AppStorage("textScale") private var textScale = 1.0
    @AppStorage(IntelligenceSettings.useAppleIntelligenceKey) private var useAppleIntelligence = false
    @AppStorage(IntelligenceSettings.suggestPlainEnglishKey) private var suggestPlainEnglish = false
    @AppStorage(IntelligenceSettings.allowWritingToolsKey) private var allowWritingTools = false
    @AppStorage(IntelligenceSettings.readSlideTextKey) private var readSlideText = true
    @AppStorage(MenuIcons.showKey) private var showMenuIcons = false
    @AppStorage(SlideSpeaker.voiceKey) private var voice = ""
    @State private var speaker = SlideSpeaker()

    var body: some View {
        @Bindable var model = model
        Form {
            Section {
                LabeledContent("WCAG 2.2 level") {
                    PillPicker(
                        label: String(localized: "WCAG 2.2 level"),
                        selection: $model.settings.wcagLevel,
                        options: WCAGLevel.allCases.map { .init(value: $0, title: $0.rawValue) }
                    )
                }
                // An export must finish at the level it started with.
                .disabled(model.isExporting)
                Text(model.settings.wcagLevel.note).noteStyle()
            }
            Section("Text in EverySlide") {
                // macOS gives other apps no text size to follow, so the app
                // keeps its own (100 to 200%).
                Slider(value: $textScale, in: 1...2, step: 0.25) {
                    Text("Text size")
                } minimumValueLabel: {
                    // Percentages follow the Mac's language (100 %, %100, ١٠٠٪).
                    Text(1.0, format: .percent).controlText().foregroundStyle(OUX.text)
                } maximumValueLabel: {
                    Text(2.0, format: .percent).controlText().foregroundStyle(OUX.text)
                }
                .accessibilityValue(Text(textScale, format: .percent))
            }
            Section(model.name(of: "reading-order")) {
                // Heard as it is chosen. Restoring defaults stays silent.
                Picker("Voice for Listen", selection: Binding(get: { voice }, set: { voice = $0; speaker.sample($0) })) {
                    Text("Mac’s own voice").menuText().tag("")
                    ForEach(Self.voices, id: \.language) { group in
                        Section(group.language) {
                            ForEach(group.voices, id: \.identifier) { Text(verbatim: $0.name).menuText().tag($0.identifier) }
                        }
                    }
                }
                .menuTextSize()
                Button { speaker.sample(voice) } label: { Label("Hear This Voice", systemImage: "speaker.wave.2").controlLabel() }
                    .controlSize(.large)
                Text("Reads slides in the voice’s own language. Other languages, and VoiceOver, use their own voices.")
                    .noteStyle()
            }
            // Off by default, as macOS 27 hides most menu icons (Chris's
            // choice, 16 December 2026). On: every item in each of the app's
            // menu groups shows an icon.
            Section("Menus") {
                Toggle("Show menu icons", isOn: $showMenuIcons)
                Text("Off is recommended. macOS 27 removed most icons from its own menus, so menus without them match the rest of your Mac. Turn this on if icons help you find commands.")
                    .noteStyle()
            }
            Section {
                Button {
                    model.restoreDefaultSettings()
                    model.defaultExportFormat = nil
                    model.defaultReportFormats = []
                    model.restoreDefaultProfile()
                    model.audience = ""
                    for key in [AutomaticChoices.uncheckedKey, AutomaticChoices.asksWhereKey] {
                        UserDefaults.standard.removeObject(forKey: key)
                    }
                    textScale = 1
                    useAppleIntelligence = false
                    suggestPlainEnglish = false
                    allowWritingTools = false
                    readSlideText = true
                    showMenuIcons = false
                    voice = SlideSpeaker.countryVoice
                } label: {
                    Text("Restore Defaults").controlText()
                }
                Text("Restores every setting in every tab, including the font, sizes and background colour on Choose fixes.")
                    .noteStyle()
            }
        }
        .formStyle(.grouped)
        .modifier(PaneHeight())
        .onDisappear { speaker.stop() }
    }

    /// The voices on this Mac by language, the person's own languages first.
    private static let voices: [(language: String, voices: [AVSpeechSynthesisVoice])] = {
        let own = Locale.preferredLanguages.map { $0.prefix(2) }
        func rank(_ voice: AVSpeechSynthesisVoice) -> Int { own.firstIndex(of: voice.language.prefix(2)) ?? own.count }
        let byLanguage = Dictionary(grouping: AVSpeechSynthesisVoice.speechVoices(), by: \.language).values
        return byLanguage.map { group in
            (language: Locale.current.localizedString(forIdentifier: group[0].language) ?? group[0].language, voices: group.sorted { $0.name < $1.name })
        }
        .sorted { (rank($0.voices[0]), $0.language) < (rank($1.voices[0]), $1.language) }
    }()
}

extension WCAGLevel {
    var note: String {
        switch self {
        case .a: String(localized: "The minimum. It leaves out checks such as colour contrast.")
        case .aa: String(localized: "The usual target. UK public sector websites and apps must meet this level.")
        case .aaa: String(localized: "The strictest level. Some checks need a person, and not every presentation can pass them all.")
        }
    }
}

private struct IntelligenceSettingsPane: View {
    @AppStorage(IntelligenceSettings.useAppleIntelligenceKey) private var useAppleIntelligence = false
    @AppStorage(IntelligenceSettings.suggestPlainEnglishKey) private var suggestPlainEnglish = false
    @AppStorage(IntelligenceSettings.allowWritingToolsKey) private var allowWritingTools = false
    @AppStorage(IntelligenceSettings.readSlideTextKey) private var readSlideText = true

    var body: some View {
        Form {
            Section {
                Toggle("Suggest alt text, slide titles and easier speaking prompts with Apple Intelligence", isOn: $useAppleIntelligence)
                    .disabled(!OnDeviceIntelligence.isSupported)
                // The options that depend on it appear only when it is on,
                // rather than sitting greyed out beneath it.
                if OnDeviceIntelligence.isSupported && useAppleIntelligence {
                    Toggle("Suggest plain-English versions of long sentences", isOn: $suggestPlainEnglish)
                    Toggle("Let Apple Intelligence read each slide’s title and text when it writes alt text", isOn: $readSlideText)
                    Text("This helps it say what an image is for, not just what it shows. The model reads the slide on this Mac only; nothing leaves this Mac. On unless you turn it off. Title and plain-English suggestions always read the slide’s text, because they are made from it.")
                        .noteStyle()
                    Text("Suggestions are written in each slide’s own language. Where that is unclear, or Apple Intelligence cannot write it, EverySlide’s own suggestion is used instead.")
                        .noteStyle()
                }
                Text(OnDeviceIntelligence.isSupported
                     ? "These run on this Mac only, with Apple’s on-device model. Your slides are not sent anywhere. Every suggestion is marked for your review."
                     : "Apple Intelligence is not available on this Mac, so suggestions come from EverySlide’s own rules and Apple’s Vision framework, on this Mac.")
                    .noteStyle()
            }
            Section("Writing Tools") {
                Toggle("Allow Apple’s Writing Tools in text boxes", isOn: $allowWritingTools)
                Label {
                    Text("If you turn this on, text you select and send to Writing Tools may leave this Mac. Apple can process it on its Private Cloud Compute servers, and, if you have turned on ChatGPT in System Settings, OpenAI can receive it. There it is processed by AI models. Keep this off to keep all text on this Mac.")
                } icon: {
                    Image(systemName: "exclamationmark.triangle").foregroundStyle(OUX.warning)
                }
                .noteStyle()
            }
        }
        .formStyle(.grouped)
        .modifier(PaneHeight())
    }
}

private struct ProfilesSettingsPane: View {
    var body: some View {
        Form { SavedProfilesSection() }
            .formStyle(.grouped)
            .frame(minHeight: 240)
    }
}

/// The background colour for every slide, with its swatch and evidence.
/// Shown on Choose fixes while Background colour is on.
struct BackgroundColourControl: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        @Bindable var model = model
        let choice = SlideBackground(rawValue: model.settings.backgroundColour) ?? .deckDefault
        VStack(alignment: .leading, spacing: OUX.space2) {
            TitledMenu(title: "Background colour") {
                Picker("Background colour", selection: Binding(
                    get: { choice },
                    set: { model.binding(\.backgroundColour, for: "background-colour").wrappedValue = $0.rawValue }
                )) {
                    ForEach(SlideBackground.allCases) { Text($0.label).menuText().tag($0) }
                }
            }
            HStack(alignment: .firstTextBaseline, spacing: OUX.space2) {
                if let rgb = choice.rgb {
                    RoundedRectangle(cornerRadius: 4)
                        .fill(Color(red: rgb.r, green: rgb.g, blue: rgb.b))
                        .overlay(RoundedRectangle(cornerRadius: 4).strokeBorder(OUX.border, lineWidth: 1))
                        .frame(width: 20, height: 20)
                        .accessibilityHidden(true)
                }
                Text(choice.evidence)
                    .ouxFont(.small)
                    .foregroundStyle(OUX.textMuted)
                    .readableWidth()
            }
            Text("The colour is applied first, so text contrast is checked against it. Slides with pictures in their background or template keep their own background.")
                .ouxFont(.small)
                .foregroundStyle(OUX.textMuted)
                .readableWidth()
        }
        .ouxFont(.body)
    }
}

/// One topic in Help. Topics are found by the search field in the Help
/// window and by the search field in the Help menu (see HelpSearch).
struct HelpTopic: Identifiable {
    let id: String
    let title: String
    let text: String
    var link: (title: String, url: URL)? = nil

    func matches(_ query: String) -> Bool {
        let words = query.split(whereSeparator: \.isWhitespace)
        guard !words.isEmpty else { return true }
        let haystack = title + " " + text
        return words.allSatisfy { haystack.range(of: $0, options: [.caseInsensitive, .diacriticInsensitive]) != nil }
    }

    @MainActor static var all: [HelpTopic] {
        [
            HelpTopic(id: "what", title: String(localized: "What EverySlide does"), text: String(localized: "EverySlide checks a PowerPoint presentation against WCAG 2.2 and applies changes that help dyslexic, autistic and other neurodivergent people. Choose where to save the new copy. The original file stays unchanged.")),
            HelpTopic(id: "modes", title: String(localized: "Automatic and Review Each Change"), text: String(localized: "Automatic makes one copy of each presentation, with the changes for the profiles chosen in Settings. Suggested alt text and slide titles are left as comments on their slides for you to check. Choose Preview beside a copy to compare the slides, check what is left and export a new copy. Review Each Change lets you check issues, choose changes, preview them and confirm alt text and titles before you export. EverySlide remembers your choice.")),
            HelpTopic(id: "several", title: String(localized: "Make accessible copies"), text: String(localized: "In Automatic, drop one presentation, several files or a whole folder on the window, or press ⌘O to choose them. EverySlide makes the copies straight away, for the profiles chosen in Settings. If you review each change, tick who the copies are for first. You get a copy for each profile and, if you tick several, one with the changes for all of them. The copies go in a new folder named EverySlide copies. When you copy a folder, PDFs, files with macros and earlier copies are left out, and no accessibility reports are saved.")),
            HelpTopic(id: "limits", title: String(localized: "What automatic checks cannot do"), text: String(localized: "No automatic tool can prove that a presentation meets WCAG 2.2. Alt text and titles suggested by EverySlide may be wrong. Unless Settings › Automatic leaves them as comments, nothing in a file saved by Automatic marks them as unchecked. Charts, video and links are listed for you to check.")),
            HelpTopic(id: "formats", title: String(localized: "Keynote and OpenDocument"), text: String(localized: "EverySlide reads PowerPoint (.pptx and .ppt), Keynote (.key), OpenDocument (.odp) and WPS Presentation (.dps and .dpt) files. Keynote files are converted to .pptx by Keynote, which must be installed; macOS asks once for permission. Old .ppt, .odp and WPS files are converted to .pptx on this Mac with LibreOffice, which is free and must be installed separately. When you export, you choose the format: PowerPoint, Keynote, PDF or OpenDocument. Each conversion between Keynote and PowerPoint can change some animations, effects and reading order, so check the result before you share it.")),
            HelpTopic(id: "backgrounds", title: String(localized: "Background colours"), text: String(localized: "Choose fixes can give every slide one background colour, under Background colour, applied before contrast is checked. It shows each colour and the evidence for it. The colours come from one survey of preferences (Otermans et al., 2026), so check with your audience.")),
            HelpTopic(id: "bullets", title: String(localized: "Bullet points and reward symbols"), text: String(localized: "A paragraph of three or more sentences becomes bullet points, one sentence each, only where the longer list still fits without touching anything else on the slide. Otherwise it is left as it is and gets a comment. Stars, trophies, medals and similar symbols that may be used as rewards get a comment suggesting gold coins, the reward icon most preferred in Otermans et al. (2026). Nothing is changed for them.")),
            HelpTopic(id: "pdf", title: String(localized: "PDF files"), text: String(localized: "A PDF has lost the slide titles, reading order and structure that EverySlide needs, so choose the original presentation whenever you can. If you only have the PDF, the Import screen offers to convert it to slides with LibreOffice, which is free. The result is a guess: slide titles will be missing, text may be split into separate boxes and the layout may change, so check every slide carefully. The PDF itself is not changed. The Make Slides Accessible action does not convert PDFs.")),
            HelpTopic(id: "shortcuts", title: String(localized: "Shortcuts, Siri, Spotlight and Finder"), text: String(localized: "The Make Slides Accessible action applies every Automatic Mode fix to a presentation without opening a window, and saves the copy next to the original. No one checks this copy before it is saved, so suggested alt text and slide titles are never written into it: each is left as a comment on its slide for you to check. Find it in the Shortcuts app, ask Siri to “Make slides accessible with EverySlide”, or search for it in Spotlight. To use it in Finder, make a shortcut with this action, then in the shortcut’s details turn on Use as Quick Action and Finder. You can then Control-click a presentation and choose Quick Actions.")),
            HelpTopic(id: "alt-text", title: String(localized: "Alt text suggestions"), text: String(localized: "On macOS 27 with Apple Intelligence turned on, EverySlide asks Apple’s on-device model to describe each image. On other Macs it uses Apple’s Vision framework, which reads text in the image and names what it may show. Both run on this Mac. Every suggestion is marked as needing your review, because only you know what an image is for. \(AltTextSuggester.usesAppleIntelligence ? String(localized: "This Mac is using Apple Intelligence.") : String(localized: "This Mac is using the Vision framework."))")),
            HelpTopic(id: "pictures", title: String(localized: "Text and tables in pictures"), text: String(localized: "On macOS 26 and later, Apple’s Vision framework reads the title, text and tables in each picture, such as a screenshot, so alt text suggestions can name them. For a presentation converted from a PDF, it also reads the title on each page and suggests it as the slide title. This runs on this Mac and nothing is uploaded. Check every suggestion.")),
            HelpTopic(id: "captions", title: String(localized: "Video captions"), text: String(localized: "Preview in Review Each Change lists every video in the presentation that has no captions. Choose Write Captions, type them yourself, or choose a .vtt or .srt file. Writing captions needs macOS 26 or later. Apple’s speech recognition runs on this Mac, and macOS may first download a speech model. Check every line against the video. Your copy keeps the captions with the video, and people can switch them on in PowerPoint.")),
            HelpTopic(id: "saving-pdf", title: String(localized: "Saving as PDF or ODP"), text: String(localized: "PowerPoint export works on its own. PDF and OpenDocument (.odp) export use LibreOffice, which is free and open source and must be installed separately. It runs on this Mac with no window, and your file is not uploaded. PDFs are tagged for screen readers (PDF/UA), but check them with a PDF accessibility checker before you share them. \(OfficeConverter.isAvailable ? String(localized: "LibreOffice is installed on this Mac.") : String(localized: "LibreOffice is not installed on this Mac."))"), link: OfficeConverter.isAvailable ? nil : (title: String(localized: "Get LibreOffice"), url: OfficeConverter.downloadPage)),
            HelpTopic(id: "fonts", title: String(localized: "Accessible fonts"), text: String(localized: "Tools › Install Accessible Fonts makes the fonts offered on Choose fixes available to PowerPoint, Keynote and other apps on this Mac. Atkinson Hyperlegible Next comes with EverySlide and is copied to your own Fonts folder, so nothing is downloaded. Arial and Verdana come with macOS. Fonts are not saved inside your presentation: anyone who opens it without the font sees a substitute.") + " " + String(localized: "OpenDyslexic also comes with EverySlide and is copied in the same way.") + " " + String(localized: "Weighted letters that some people prefer. A review of 15 studies found that fonts like this do not reliably improve reading. They are wide, so more text may move onto extra slides.")),
            HelpTopic(id: "templates", title: String(localized: "Slide templates"), text: String(localized: "Tools › Download Slide Templates opens your web browser and downloads a zip file with the templates, as .pptx and .odp files. They are designed to WCAG 2.2 AAA, but the words and pictures you add can bring in new barriers. Check your finished presentation with EverySlide.")),
            HelpTopic(id: "privacy", title: String(localized: "Privacy"), text: String(localized: "EverySlide checks and fixes your presentation on this Mac. LibreOffice and Keynote, when used to convert files, also run on this Mac. Sparkle connects to GitHub to check for and download updates.") + " " + String(localized: "Help › Provide Feedback… opens a feedback form in your web browser. Microsoft hosts the form on Microsoft Forms, and Microsoft’s privacy statement applies to what you enter there.")),
            HelpTopic(id: "soc2", title: String(localized: "Why EverySlide has no SOC 2 report"), text: String(localized: "SOC 2 is an independent audit of how an organisation runs a service and protects its customers’ data. It is not a certificate for an app. One published estimate for a small company is US$20,000 to US$50,000 for the first year, and the audit is then repeated. EverySlide is a free, open source project and cannot afford this at the moment. Your slides are protected in a different way. EverySlide checks and changes them on this Mac and does not upload them. The code is public, so your IT team can check this for themselves. If your organisation only accepts apps with a SOC 2 report, EverySlide does not meet that rule yet."), link: (title: String(localized: "Source of the cost estimate: SOC 2 Auditors"), url: URL(string: "https://soc2auditors.io/resources/how-much-does-a-soc-2-audit-cost-in-2026")!)),
            HelpTopic(id: "licence", title: String(localized: "Licence"), text: String(localized: "EverySlide is free software under the GNU General Public License 3.0. You can inspect and change the code at github.com/Chris210/OpenUXTools. Atkinson Hyperlegible Next is used under the SIL Open Font License 1.1.") + " " + String(localized: "OpenDyslexic, by Abbie Gonzalez, is used under the same font licence.")),
        ]
    }
}

/// Which Help topic to show, when one is chosen from the Help menu's search.
@MainActor @Observable
final class HelpNavigator {
    static let shared = HelpNavigator()
    /// Set to a topic's id to open Help at that topic.
    var requestedTopic: String?
}

/// Lets the search field in the Help menu find Help topics, as it finds menu
/// items (NSUserInterfaceItemSearching). Choosing one opens Help at it.
/// AppKit may search on a background thread, so it searches a copy of the
/// topics made on the main thread when the app starts.
final class HelpSearch: NSObject, NSUserInterfaceItemSearching {
    @MainActor private static var shared: HelpSearch?
    private let topics: [HelpTopic]

    private init(topics: [HelpTopic]) { self.topics = topics }

    @MainActor static func register() {
        let search = HelpSearch(topics: HelpTopic.all)
        shared = search
        NSApp.registerUserInterfaceItemSearchHandler(search)
    }

    nonisolated func searchForItems(withSearch searchString: String, resultLimit: Int, matchedItemHandler handleMatchedItems: @escaping ([Any]) -> Void) {
        handleMatchedItems(topics.filter { $0.matches(searchString) }.prefix(resultLimit).map(\.id))
    }

    nonisolated func localizedTitles(forItem item: Any) -> [String] {
        guard let id = item as? String, let topic = topics.first(where: { $0.id == id }) else { return [] }
        return [topic.title]
    }

    nonisolated func performAction(forItem item: Any) {
        guard let id = item as? String else { return }
        DispatchQueue.main.async {
            MainActor.assumeIsolated { HelpNavigator.shared.requestedTopic = id }
        }
    }
}

struct HelpView: View {
    @Environment(AppModel.self) private var model
    @State private var query = ""
    @State private var isSearching = false
    private let navigator = HelpNavigator.shared

    var body: some View {
        let topics = HelpTopic.all.filter { $0.matches(query) }
        let sources = (model.catalogue?.sources ?? []).filter { query.isEmpty || HelpTopic(id: $0.id, title: "", text: String($0.reference.characters)).matches(query) }
        ScrollViewReader { proxy in
            ScrollView {
                VStack(alignment: .leading, spacing: OUX.space5) {
                    Text("Help and sources").ouxFont(.title).accessibilityAddTraits(.isHeader)
                    if query.isEmpty {
                        VStack(alignment: .leading, spacing: OUX.space2) {
                            Text("About").ouxFont(.heading).accessibilityAddTraits(.isHeader)
                            Text("Version \(AppInfo.version), build \(AppInfo.build)").ouxFont(.body)
                            Text("\(AppInfo.authorRole): \(AppInfo.author)").ouxFont(.body)
                            Link(destination: AppInfo.orcid) {
                                Text("ORCID: \(AppInfo.orcid.absoluteString)").ouxFont(.body)
                            }
                            .accessibilityHint("Opens in your web browser.")
                        }
                    }
                    if topics.isEmpty && sources.isEmpty {
                        Text("No help topics match “\(query)”.").ouxFont(.body).foregroundStyle(OUX.textMuted)
                    }
                    ForEach(topics) { topic in
                        VStack(alignment: .leading, spacing: OUX.space2) {
                            Text(topic.title).ouxFont(.heading).accessibilityAddTraits(.isHeader)
                            Text(LibreOfficeLink.text(topic.text)).ouxFont(.body).readableWidth()
                            if let link = topic.link {
                                Link(destination: link.url) { Text(link.title).ouxFont(.body) }
                                    .accessibilityHint("Opens in your web browser.")
                            }
                        }
                        .id(topic.id)
                    }
                    if !sources.isEmpty {
                        VStack(alignment: .leading, spacing: OUX.space3) {
                            Text("Sources").ouxFont(.heading).accessibilityAddTraits(.isHeader)
                            ForEach(sources) { source in
                                Text(source.reference).ouxFont(.body).readableWidth()
                            }
                        }
                    }
                }
                .padding(OUX.space6)
                .frame(maxWidth: OUX.measure + 2 * OUX.space6, alignment: .leading)
                .readableLinks()
            }
            .onAppear { show(navigator.requestedTopic, proxy) }
            .onChange(of: navigator.requestedTopic) { show(navigator.requestedTopic, proxy) }
        }
        // The window's own search field (⌘F), in the toolbar as on other Mac windows.
        .searchable(text: $query, isPresented: $isSearching, placement: .toolbar, prompt: Text("Search Help"))
        .focusedSceneValue(\.find) { isSearching = true }
        .background(OUX.background)
        .frame(minWidth: 480, minHeight: 400)
    }

    /// Clears the search and scrolls to the topic chosen in the Help menu.
    private func show(_ id: String?, _ proxy: ScrollViewProxy) {
        guard let id else { return }
        query = ""
        DispatchQueue.main.async {
            proxy.scrollTo(id, anchor: .top)
            navigator.requestedTopic = nil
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
                    paragraph("Nothing is used to train AI. Alt text, slide title and plain-English suggestions come from Apple Intelligence’s on-device model where your Mac has it, and otherwise from EverySlide’s own rules and Apple’s Vision and Natural Language frameworks. All of these run on this Mac. EverySlide never uses Apple’s Private Cloud Compute. Apple Intelligence suggestions are off unless you turn them on in Settings.")
                    paragraph("Apple Intelligence’s on-device model also rewords speaking prompts, but only when you choose Make Easier to Say.")
                    paragraph("When Apple Intelligence writes alt text, it also reads the slide’s title and text, unless you turn that off in Settings. It still runs on this Mac only.")
                    paragraph("Apple’s Writing Tools are off in EverySlide unless you turn them on in Settings. Writing Tools can send the text you select to Apple’s Private Cloud Compute servers, or to ChatGPT if you have turned that on.")
                    paragraph("The Make Slides Accessible action in Shortcuts, Siri and Spotlight works the same way, on this Mac.")
                    paragraph("Help › Provide Feedback… opens a feedback form in your web browser. Microsoft hosts the form on Microsoft Forms, and Microsoft’s privacy statement applies to what you enter there.")
                    paragraph("Confidential information in your slides stays confidential. EverySlide reads your file and saves a new accessible copy next to it. It never changes the original. On this Mac it keeps only your settings, a list of recent files, temporary preview copies and, for up to 90 days, your answers for presentations you have not finished.")
                    paragraph("The names of files you open also appear in File › Open Recent and in EverySlide’s Dock menu, as with other Mac apps. To remove them, choose File › Open Recent › Clear Menu.")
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
            WrapRow(packing: .spread) {
                Link(destination: AppInfo.sourceCode) {
                    Text("View the Source Code")
                }
                .readableLinks()
                .accessibilityHint(Text("Opens the project on GitHub in your web browser"))
                Button { dismiss() } label: { Text("Done").controlText() }
                    .prominentButton()
                    .keyboardShortcut(.defaultAction)
            }
            .controlSize(.large)
        }
        .padding(OUX.space6)
        .frame(width: 560)
        .frame(minHeight: 480, idealHeight: 560)
        .onExitCommand { dismiss() }
    }

    private func paragraph(_ text: LocalizedStringKey) -> some View {
        Text(text)
            .ouxFont(.body)
            .foregroundStyle(OUX.text)
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .leading)
    }
}

extension Source {
    /// The Harvard reference with an italic title and a working link.
    var reference: AttributedString {
        let options = AttributedString.MarkdownParsingOptions(interpretedSyntax: .inlineOnlyPreservingWhitespace)
        return (try? AttributedString(markdown: harvard ?? citation, options: options)) ?? AttributedString(citation)
    }
}
