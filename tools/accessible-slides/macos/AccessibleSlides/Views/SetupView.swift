// SPDX-License-Identifier: GPL-3.0-or-later
// The setup shown the first time EverySlide opens, and from the EverySlide
// menu afterwards. One question at a time, with an example slide beside it
// that changes as each one is answered. The answers are the same settings as
// in the Settings window, so nothing here is final. It can be skipped at any
// point. The text size is on every page, for anyone who needs it to read them.

import SwiftUI

struct SetupView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.ouxTextScale) private var scale
    @Environment(\.layoutDirection) private var layoutDirection
    @AppStorage("textScale") private var textScale = 1.0
    @AppStorage(IntelligenceSettings.useAppleIntelligenceKey) private var useAppleIntelligence = false
    @State private var step = SetupStep.font
    @State private var isForward = true
    /// Set by Change… on the summary, so the next button goes back there.
    @State private var isChanging = false
    @State private var installsFonts = true
    /// The font chosen, kept here because the next question picks a profile,
    /// and a profile can switch the font change on or off.
    /// Outer nil is not answered yet; inner nil keeps each presentation's own.
    @State private var fontAnswer: String??

    var body: some View {
        VStack(spacing: 0) {
            // Side by side, so the answer and its effect are seen together.
            // Large text needs the whole width, so the slide goes underneath.
            ZStack {
                if scale > 1.25 {
                    VStack(spacing: 0) {
                        // Keeps the page clear of the control drawn over it.
                        textSize.hidden()
                        ZStack {
                            ScrollView {
                                VStack(alignment: .leading, spacing: 0) {
                                    question
                                    if step != .summary { example }
                                }
                            }
                            .id(step)
                            .transition(.page(forward: isForward, layoutDirection: layoutDirection))
                        }
                    }
                } else {
                    HStack(spacing: 0) {
                        // Stacked, so the old and new question overlap as they change.
                        ZStack {
                            ScrollView { question }
                                .scrollBounceBehavior(.basedOnSize)
                                .id(step)
                                .transition(.page(forward: isForward, layoutDirection: layoutDirection))
                        }
                        example.frame(width: 384).frame(maxHeight: .infinity)
                            .background(OUX.surfaceSunken)
                    }
                }
            }
            // One control over both layouts, so it stays put and keeps the
            // keyboard focus when a larger size changes the layout.
            .overlay(alignment: .topTrailing) { textSize }
            Divider()
            buttons
        }
        .frame(width: 900, height: 600)
        // Escape is Skip Setup, or nothing on the summary.
        .interactiveDismissDisabled()
        .onChange(of: step) { model.announce(title) }
    }

    // MARK: The text size

    private var textSize: some View {
        TitledMenu(title: "Text size") {
            Picker("Text size", selection: $textScale) {
                // The same steps as the slider in Settings.
                ForEach([1, 1.25, 1.5, 1.75, 2], id: \.self) { size in
                    Text(size, format: .percent).menuText().tag(size)
                }
            }
            .accessibilityIdentifier("setup-text-size")
        }
        .ouxFont(.body)
        .padding(.horizontal, sidePadding)
        .padding(.top, OUX.space5)
    }

    /// Lines the text size up with the edge of the example slide.
    private var sidePadding: CGFloat { scale > 1.25 ? OUX.space6 : OUX.space5 }

    // MARK: The question

    private var question: some View {
        VStack(alignment: .leading, spacing: OUX.space5) {
            PageHeading(
                stepLabel: step == .summary ? nil : String(localized: "Question \(step.rawValue + 1) of \(SetupStep.questions)"),
                title: title,
                intro: intro
            )
            answer
        }
        .padding(OUX.space6)
        .frame(maxWidth: .infinity, alignment: .topLeading)
    }

    private var title: String {
        switch step {
        case .audience: String(localized: "Who do you make slides for?")
        case .level: String(localized: "How strict should the checks be?")
        case .font: String(localized: "Which font should slides use?")
        case .mode: String(localized: "How do you like to work?")
        case .summary: String(localized: "EverySlide is ready")
        }
    }

    private var intro: String? {
        switch step {
        case .font: String(localized: "Four short questions set EverySlide up for you. You can skip them, and change any answer later.")
        case .level: String(localized: "WCAG is the international standard for accessibility. It has three levels.")
        case .audience: nil
        case .mode: String(localized: "You can switch at any time, at the top of the window.")
        case .summary: String(localized: "These are your choices. Change them here, or later in Settings.")
        }
    }

    @ViewBuilder private var answer: some View {
        @Bindable var model = model
        switch step {
        case .audience:
            AudienceControl()
        case .level:
            ChoiceList(label: String(localized: "WCAG 2.2 level"), selection: $model.settings.wcagLevel, options: WCAGLevel.allCases.map {
                .init(value: $0, title: $0.rawValue, detail: $0.note)
            }, recommended: .aa)
        case .font:
            // The engine lists its default first.
            ChoiceList(label: String(localized: "Font"), selection: font, options: fontOptions, recommended: model.fontChoices.first)
            VStack(alignment: .leading, spacing: OUX.space1) {
                Toggle("Install Accessible Fonts", isOn: $installsFonts)
                    .toggleStyle(.squashSwitch())
                    .ouxFont(.body)
                    .accessibilityIdentifier("setup-install-fonts")
                Text("PowerPoint and Keynote need them to show your slides correctly. EverySlide copies them to your own Fonts folder when you finish.")
                    .ouxFont(.small).foregroundStyle(OUX.textMuted)
                    .fixedSize(horizontal: false, vertical: true)
            }
        case .mode:
            ChoiceList(label: String(localized: "Mode"), selection: Binding(get: { model.mode }, set: { model.requestMode($0) }), options: Mode.allCases.map {
                .init(value: $0, title: $0.label, detail: $0 == .automatic
                    ? String(localized: "EverySlide makes every change it can. You check the result and save it.")
                    : String(localized: "You see each issue, choose the changes and preview them before you save."))
            })
            if OnDeviceIntelligence.isSupported {
                VStack(alignment: .leading, spacing: OUX.space1) {
                    Toggle("Suggest alt text, slide titles and easier speaking prompts with Apple Intelligence", isOn: $useAppleIntelligence)
                        .toggleStyle(.squashSwitch())
                        .ouxFont(.body)
                    Text("These run on this Mac only, with Apple’s on-device model. Your slides are not sent anywhere. Every suggestion is marked for your review.")
                        .ouxFont(.small).foregroundStyle(OUX.textMuted)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
        case .summary:
            Card {
                row(.font, String(localized: "Font"), font.wrappedValue ?? String(localized: "Keep each presentation’s own fonts"))
                CardDivider()
                row(.font, String(localized: "Install Accessible Fonts"), installsFonts ? String(localized: "On") : String(localized: "Off"))
                CardDivider()
                row(.audience, String(localized: "Who is this for?"), model.profileLabel)
                CardDivider()
                row(.level, String(localized: "WCAG 2.2 level"), model.settings.wcagLevel.rawValue)
                CardDivider()
                row(.mode, String(localized: "Mode"), model.mode.label)
            }
        }
    }

    private func row(_ question: SetupStep, _ label: String, _ value: String) -> some View {
        TextWithControls(scale: scale, centred: true) {
            VStack(alignment: .leading, spacing: 0) {
                Text(label).ouxFont(.small).foregroundStyle(OUX.textMuted)
                Text(value).ouxFont(.body, weight: .semibold)
            }
            .accessibilityElement(children: .combine)
            Button { isChanging = true; go(to: question) } label: { Text("Change…").controlText() }
                .accessibilityLabel(Text(verbatim: "\(String(localized: "Change…")), \(label)"))
                .accessibilityIdentifier("setup-change-\(question)")
        }
        .padding(.horizontal, OUX.space4)
        .padding(.vertical, OUX.space1)
    }

    /// The font, or nil to keep each presentation's own. Nil is the
    /// Dyslexia-friendly font change switched off, as on Choose fixes.
    private var font: Binding<String?> {
        Binding(get: { model.isOn("dyslexia-font") ? model.settings.font : nil }, set: { choice in
            if let choice { model.settings.font = choice }
            if model.isOn("dyslexia-font") != (choice != nil) { model.enabled["dyslexia-font"] = choice != nil }
        })
    }

    private var fontOptions: [ChoiceList<String?>.Option] {
        var options = model.fontChoices.map { ChoiceList<String?>.Option(value: $0, title: $0, detail: Self.fontNotes[$0], font: $0) }
        options.append(.init(value: nil, title: String(localized: "Keep each presentation’s own fonts")))
        return options
    }

    private static let fontNotes = [
        "Atkinson Hyperlegible Next": String(localized: "Made so that similar letters are easy to tell apart. Comes with EverySlide."),
        "Arial": String(localized: "On most computers, so your slides look the same for other people."),
        "Verdana": String(localized: "Wide, open letters. On most computers."),
        // Azzarello et al. (2026), in SOURCES in the engine.
        "OpenDyslexic": String(localized: "Weighted letters that some people prefer. A review of 15 studies found that fonts like this do not reliably improve reading. They are wide, so more text may move onto extra slides."),
    ]

    // MARK: The example

    private var example: some View {
        VStack(alignment: .leading, spacing: OUX.space3) {
            ExampleSlide(chosenFont: step == .audience ? fontAnswer ?? font.wrappedValue : font.wrappedValue)
            Text(exampleNote).ouxFont(.small).foregroundStyle(OUX.textMuted)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(.horizontal, sidePadding)
        .padding(.vertical, OUX.space5)
        .frame(maxWidth: .infinity, alignment: .leading)
        .animation(OUXMotion.handoff, value: step)
        .animation(OUXMotion.handoff, value: model.settings)
        .animation(OUXMotion.handoff, value: model.enabled)
    }

    private var exampleNote: String {
        if step == .font, let chosen = font.wrappedValue, let note = Self.fontNotes[chosen] { return note }
        guard step == .level else { return String(localized: "The same slide with your choices.") }
        if model.settings.wcagLevel == .a { return String(localized: "Level A does not check contrast, so the grey text stays pale.") }
        guard model.isOn("text-contrast") else { return String(localized: "The same slide with your choices.") }
        return model.settings.wcagLevel == .aa
            ? String(localized: "Level AA makes the palest text darker.")
            : String(localized: "Level AAA asks for stronger contrast, so all the grey text is darker.")
    }

    // MARK: Moving on

    private var buttons: some View {
        // Skip at one end and the way on at the other, so neither is pressed
        // for the other.
        HStack(spacing: OUX.space3) {
            if step != .summary {
                Button { finish(installing: false) } label: { Text("Skip Setup").controlText() }
                    .keyboardShortcut(.cancelAction)
                    .accessibilityIdentifier("setup-skip")
            }
            Spacer(minLength: 0)
            if !isChanging, let previous = step.previous {
                Button { go(to: previous) } label: { Text("Back").controlText() }
                    .accessibilityIdentifier("setup-back")
            }
            Button {
                if step == .summary { finish(installing: installsFonts) } else { go(to: isChanging ? .summary : step.next) }
            } label: {
                Text(nextTitle).controlText()
            }
            .prominentButton()
            .keyboardShortcut(.defaultAction)
            .accessibilityIdentifier("setup-next")
        }
        .controlSize(.large)
        .padding(.horizontal, OUX.space6)
        .padding(.vertical, OUX.space4)
    }

    private var nextTitle: String {
        if step == .summary { return String(localized: "Start Using EverySlide") }
        return isChanging ? String(localized: "Done") : String(localized: "Continue")
    }

    /// Called on leaving a question, so the font chosen outlasts the profile.
    private func keepFont() {
        // Before the catalogue loads, the font change always reads as off.
        if step == .font, model.catalogue != nil { fontAnswer = .some(font.wrappedValue) }
        if step == .audience, let fontAnswer { font.wrappedValue = fontAnswer }
    }

    private func go(to new: SetupStep) {
        keepFont()
        isForward = new.rawValue > step.rawValue
        if new == .summary { isChanging = false }
        withAnimation(OUXMotion.page) { step = new }
    }

    private func finish(installing: Bool) {
        keepFont()
        UserDefaults.standard.set(true, forKey: Setup.doneKey)
        model.isSettingUp = false
        if installing { FontInstaller.run(offered: model.fontChoices, onlySaysProblems: true) }
    }
}

/// One choice from a short list where each needs a line of explanation. Arrow
/// keys move the choice; VoiceOver reads each one as a button, with the chosen
/// one marked as selected, as in `PillPicker`.
private struct ChoiceList<Value: Hashable>: View {
    struct Option {
        let value: Value
        let title: String
        var detail: String?
        /// Draws the title in this font. The detail is then shown beside the
        /// example, as every font has to be in view, and VoiceOver reads it here.
        var font: String?
    }

    let label: String
    @Binding var selection: Value
    let options: [Option]
    var recommended: Value?
    @FocusState private var focused: Value?
    @Environment(\.ouxTextScale) private var scale

    var body: some View {
        Card {
            ForEach(options, id: \.value) { option in
                if option.value != options.first?.value { CardDivider() }
                row(option)
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label)
    }

    private func row(_ option: Option) -> some View {
        let isSelected = option.value == selection
        return Button { selection = option.value } label: {
            HStack(alignment: .firstTextBaseline, spacing: OUX.space3) {
                Image(systemName: isSelected ? "largecircle.fill.circle" : "circle")
                    .ouxFont(.body)
                    .foregroundStyle(isSelected ? OUX.accentText : OUX.border)
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: OUX.space1) {
                    HStack(alignment: .firstTextBaseline, spacing: OUX.space3) {
                        if let font = option.font {
                            Text(verbatim: option.title).font(.custom(font, size: TextStyle.body.size * scale).weight(.bold))
                        } else {
                            Text(verbatim: option.title).ouxFont(.body, weight: .bold)
                        }
                        if let recommended, option.value == recommended { Badge(kind: .recommended).layoutPriority(1) }
                    }
                    if option.font == nil, let detail = option.detail {
                        Text(verbatim: detail).ouxFont(.small).foregroundStyle(OUX.textMuted)
                    }
                }
                .multilineTextAlignment(.leading)
                .fixedSize(horizontal: false, vertical: true)
            }
            .padding(.horizontal, OUX.space4)
            // Closer without details, so the fonts and their switch fit without scrolling.
            .padding(.vertical, option.font == nil && option.detail != nil ? OUX.space3 : OUX.space2)
            .frame(maxWidth: .infinity, minHeight: OUX.targetMinimum, alignment: .leading)
            .background(isSelected ? OUX.accentTint : .clear)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .focused($focused, equals: option.value)
        .onKeyPress(.upArrow) { move(-1) }
        .onKeyPress(.downArrow) { move(1) }
        .accessibilityHint(option.font == nil ? "" : option.detail ?? "")
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }

    private func move(_ by: Int) -> KeyPress.Result {
        guard let index = options.firstIndex(where: { $0.value == selection }), options.indices.contains(index + by) else { return .handled }
        selection = options[index + by].value
        focused = selection
        return .handled
    }
}

/// A small slide drawn with the switches and settings in use, following the
/// engine's rules for each change it shows. It is a picture, so it does not
/// grow with the text size.
private struct ExampleSlide: View {
    @Environment(AppModel.self) private var model
    /// Nil keeps the presentation's own font.
    let chosenFont: String?

    private static let dark = Contrast.RGB(r: 0x1D / 255, g: 0x1F / 255, b: 0x23 / 255)
    private static let grey = Contrast.RGB(r: 0x6B / 255, g: 0x6B / 255, b: 0x6B / 255)
    private static let paleGrey = Contrast.RGB(r: 0xA0 / 255, g: 0xA0 / 255, b: 0xA0 / 255)
    private static let white = Contrast.RGB(r: 1, g: 1, b: 1)
    /// SOFT_BACKGROUND in the engine.
    private static let offWhite = Contrast.RGB(r: 0xFA / 255, g: 0xF8 / 255, b: 0xF3 / 255)

    /// A level that does not have a check never makes its change.
    private func makes(_ id: String) -> Bool {
        model.catalogue?.checks.contains { $0.id == id } == true && model.isOn(id)
    }

    private var background: Contrast.RGB {
        if makes("background-colour"), let chosen = SlideBackground(rawValue: model.settings.backgroundColour)?.rgb { return chosen }
        return makes("soft-background") ? Self.offWhite : Self.white
    }

    private func colour(_ original: Contrast.RGB) -> Color {
        let needed: CGFloat = model.settings.wcagLevel == .aaa ? 7 : 4.5
        let c = makes("text-contrast") && Contrast.contrast(original, background) < needed ? Self.dark : original
        return Color(red: c.r, green: c.g, blue: c.b)
    }

    private func font(_ size: CGFloat) -> Font {
        .custom(chosenFont ?? "Times New Roman", fixedSize: size)
    }

    // The words hold all ten digits and the pairs people misread: I l 1, O 0 and B 8.
    var body: some View {
        let larger = makes("larger-text")
        // OpenDyslexic's own lines are already this far apart.
        let spacing: CGFloat = makes("line-spacing") && chosenFont != "OpenDyslexic" ? 6 : 0
        VStack(alignment: .leading, spacing: 8) {
            Text("Lab 1: Illusions").font(font(18).weight(.bold)).foregroundStyle(colour(Self.dark))
            VStack(alignment: .leading, spacing: spacing) {
                bullet(Text("10:00 to 11:45, room B08"))
                bullet(Text("Read pages 26 to 39"))
            }
            .font(font(larger ? 15 : 12))
            .foregroundStyle(colour(Self.grey))
            Spacer(minLength: 0)
            Text("Module code: OPT1070")
                .font(font(larger ? 12 : 10))
                .italic(!makes("bold-emphasis"))
                .foregroundStyle(colour(Self.paleGrey))
        }
        .lineLimit(1)
        .minimumScaleFactor(0.6)
        .padding(20)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .aspectRatio(16 / 9, contentMode: .fit)
        .background(Color(red: background.r, green: background.g, blue: background.b))
        .clipShape(RoundedRectangle(cornerRadius: OUX.radiusSmall))
        .overlay(RoundedRectangle(cornerRadius: OUX.radiusSmall).strokeBorder(OUX.border))
        .frame(maxWidth: 420)
        // The words under it say what changed.
        .accessibilityHidden(true)
    }

    private func bullet(_ text: Text) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 8) { Text(verbatim: "•"); text }
    }
}
