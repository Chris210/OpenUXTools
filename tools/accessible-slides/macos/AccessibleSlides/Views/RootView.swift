// SPDX-License-Identifier: GPL-3.0-or-later
// Window layout: sidebar (steps in Review Each Change, privacy note) and the
// current screen. The mode switch sits at the top right.

import SwiftUI

struct RootView: View {
    private static let top = "top-of-screen"
    @Environment(AppModel.self) private var model
    // Each mode remembers whether its sidebar is open, for this session
    // only. On every launch Automatic starts with it hidden and Review Each
    // Change starts with it shown. Switching modes restores that mode's state.
    @State private var columns: NavigationSplitViewVisibility = .all
    /// Used once a file is open: before that, Automatic's sidebar has nothing to show.
    @State private var automaticSidebarOpen = true
    @State private var reviewSidebarOpen = true
    // A narrow window (split screen, or dragged smaller) hides the sidebar so
    // the page has room. If the person opens it while narrow, it stays open.
    // When the window is wide again, each mode's own choice comes back.
    @State private var isNarrow = false
    @State private var openedWhileNarrow = false
    private static let narrowWidth: CGFloat = 900

    @Environment(\.undoManager) private var undoManager

    var body: some View {
        @Bindable var model = model
        NavigationSplitView(columnVisibility: $columns) {
            Sidebar()
                .navigationSplitViewColumnWidth(min: 220, ideal: 248, max: 300)
        } detail: {
            // Preview fills the window and scrolls only its list. The other
            // screens are pages that scroll.
            ZStack {
                if model.isReviewing {
                    PreviewWorkspace().transition(.opacity)
                } else {
                    ScrollViewReader { proxy in
                        ScrollView {
                            Color.clear.frame(height: 0).id(Self.top)
                            VStack(alignment: .leading, spacing: OUX.space5) {
                            // Conversion progress is part of the page (Chris, 17
                            // December 2026: not a floating panel). It sits above the
                            // step's heading, takes its own space and pushes the page
                            // down while the deck converts, then folds away.
                            if model.isBusy, model.mode == .pro, let done = model.conversionProgress {
                                ConversionProgress(title: model.step < .preview ? String(localized: "Checking slides") : String(localized: "Making your copy"), done: done, detail: model.slideProgress)
                                    .transition(.opacity.combined(with: .move(edge: .top)))
                            } else if model.mode == .pro, model.step != .chooseFixes, let writing = model.writing {
                                // Said in the same place as the conversion. Choose
                                // fixes has it above its list.
                                SuggestionProgress(writing: writing)
                                    .transition(.opacity.combined(with: .move(edge: .top)))
                            }
                            ZStack(alignment: .topLeading) {
                                Group {
                                    switch model.mode {
                                    case .pro: ProScreens()
                                    case .automatic: AutomaticScreens()
                                    }
                                }
                                .id(model.mode)
                                // A mode switch dissolves one screen into the other
                                // with a brief blur, rather than a cut.
                                .transition(.blurReplace)
                            }
                            .animation(OUXMotion.page, value: model.mode)
                            }
                            .animation(OUXMotion.glide, value: model.conversionProgress != nil && model.isBusy)
                            .animation(OUXMotion.glide, value: model.altTextProgress == nil && model.titleProgress == nil)
                            .padding(.horizontal, OUX.space6)
                            .padding(.vertical, OUX.space5)
                            .frame(maxWidth: 1200, alignment: .leading)
                            .frame(maxWidth: .infinity, alignment: .leading)
                        }
                        // Every new step or screen starts at the top, wherever the
                        // last one was scrolled to.
                        .onChange(of: model.step) { proxy.scrollTo(Self.top, anchor: .top) }
                        .onChange(of: model.fileURL) { proxy.scrollTo(Self.top, anchor: .top) }
                        .onChange(of: model.batch?.stage) { proxy.scrollTo(Self.top, anchor: .top) }
                        .onChange(of: model.mode) { proxy.scrollTo(Self.top, anchor: .top) }
                    }
                    .transition(.opacity)
                }
            }
            .animation(OUXMotion.page, value: model.isReviewing)
            .pinnedStepActions()
            // The toolbar belongs to the detail column, so a flexible space
            // after the sidebar puts the mode switch at the top right. (On
            // the whole split view, the space landed before the sidebar
            // button and the switch stayed on the left.)
            .toolbar {
                if #available(macOS 26.0, *) {
                    ToolbarSpacer(.flexible)
                    ToolbarItem(placement: .automatic) { ModeSwitch() }
                } else {
                    ToolbarItem(placement: .primaryAction) { ModeSwitch() }
                }
            }
            .background(OUX.background)
            .overlay(alignment: .top) {
                // One bar for all work in both modes (Chris, 27 December
                // 2026). It fills where the app knows how far it has got.
                if model.isBusy || model.batch?.stage == .running || (model.mode == .pro && model.writing != nil) {
                    ProgressView(value: barProgress)
                        .progressViewStyle(.linear)
                        .animation(OUXMotion.glide, value: barProgress)
                        .accessibilityLabel("Working")
                        // The words on the page say how far already.
                        .accessibilityHidden(barProgress != nil)
                }
            }
        }
        // Measures the window width, to spot split screen.
        .background(GeometryReader { geometry in
            Color.clear
                .onAppear { setNarrow(geometry.size.width < Self.narrowWidth) }
                .onChange(of: geometry.size.width) { setNarrow(geometry.size.width < Self.narrowWidth) }
        })
        .onAppear { columns = visibility(for: model.mode) }
        .onChange(of: undoManager, initial: true) { model.undoManager = undoManager }
        .onChange(of: model.mode) { columns = visibility(for: model.mode) }
        .onChange(of: model.fileURL == nil) { columns = visibility(for: model.mode) }
        .onChange(of: columns) {
            let open = columns != .detailOnly
            if isNarrow { openedWhileNarrow = open; return }
            switch model.mode {
            case .pro: reviewSidebarOpen = open
            case .automatic: if model.fileURL != nil { automaticSidebarOpen = open }
            }
        }
        .navigationTitle(model.windowTitle)
        // Above the text size and Reduce Motion, so the sheets follow them too.
        .sheet(item: $model.saved) { saved in
            SavedSheet(saved: saved)
        }
        .sheet(isPresented: $model.isAskingToStartAgain) { StartAgainSheet() }
        .sheet(isPresented: $model.isSettingUp) { SetupView() }
        .followsAppTextSize()
        // Reduce Motion: no animation anywhere in the window.
        .respectsReduceMotion()
        .frame(minWidth: 640, minHeight: 512)
        // A file that could not be opened while another one is open. The start
        // page says the same thing itself when no file is open.
        .alert("This file can’t be opened", isPresented: Binding(get: { model.openProblem != nil }, set: { if !$0 { model.openProblem = nil } }), presenting: model.openProblem) { problem in
            Button("OK", role: .cancel) {}
            if let pdf = problem.pdf, OfficeConverter.isAvailable {
                Button("Convert PDF Anyway") { model.convertPDF(pdf) }
            }
        } message: { problem in
            // The warning always goes with the button.
            if problem.pdf != nil, OfficeConverter.isAvailable {
                Text(verbatim: problem.message + "\n\n" + String(localized: "Converting a PDF is unreliable. LibreOffice has to guess the slides from the PDF, so slide titles will be missing, text may become separate loose boxes, the reading order may be wrong and the layout may change. Check every slide carefully before you share the copy."))
            } else {
                Text(verbatim: problem.message)
            }
        }
    }

    /// How far the work has got, from 0 to 1. Nil when that is not known.
    private var barProgress: Double? {
        if let batch = model.batch, batch.stage == .running { return batch.progress.fraction }
        guard model.mode == .pro else { return nil }
        if model.isBusy { return model.conversionProgress }
        return model.writing.map { Double($0.done) / Double(max($0.total, 1)) }
    }

    private func setNarrow(_ narrow: Bool) {
        guard narrow != isNarrow else { return }
        isNarrow = narrow
        openedWhileNarrow = false
        columns = visibility(for: model.mode)
    }

    private func visibility(for mode: Mode) -> NavigationSplitViewVisibility {
        if isNarrow { return openedWhileNarrow ? .all : .detailOnly }
        let open = mode == .automatic ? model.fileURL != nil && automaticSidebarOpen : reviewSidebarOpen
        return open ? .all : .detailOnly
    }
}

struct ModeSwitch: View {
    @Environment(AppModel.self) private var model
    @Environment(\.ouxTextScale) private var scale

    var body: some View {
        HStack(spacing: OUX.space2) {
            PillPicker(
                label: String(localized: "Mode"),
                selection: Binding(get: { model.mode }, set: { model.requestMode($0) }),
                options: Mode.allCases.map { PillPicker<Mode>.Option(value: $0, title: $0.label) },
                inToolbar: true
            )
            .disabled(model.isMakingCopies)
            // The toolbar has a fixed height, so larger text is cut off. The
            // View menu has the same two choices.
            .environment(\.ouxTextScale, min(scale, 1.3))
            .help("Automatic makes every change it can for you. Review Each Change lets you check each one.")
        }
    }
}

struct Sidebar: View {
    @Environment(AppModel.self) private var model
    @State private var showPrivacy = false
    /// The current-step highlight is one shape that glides from step to step.
    @Namespace private var highlight

    var body: some View {
        // Large text in a short window needs more height than there is, so
        // the sidebar scrolls then. Otherwise it fills the height, with the
        // privacy note at the bottom.
        GeometryReader { geometry in
            ScrollView {
                content.frame(minHeight: geometry.size.height)
            }
            .scrollBounceBehavior(.basedOnSize)
        }
    }

    private var content: some View {
        VStack(alignment: .leading, spacing: OUX.space2) {
            // A folder is copied straight away, so it has no steps to show.
            if model.mode == .pro, model.batch == nil {
                Text("Steps").ouxFont(.small, weight: .bold).foregroundStyle(OUX.textMuted)
                    .accessibilityAddTraits(.isHeader)
                    // One line down the sidebar: this heading, the step
                    // numbers, the deck's icon and the lock.
                    .padding(.horizontal, OUX.space3)
                ForEach(ProStep.allCases) { step in
                    StepRow(step: step, highlight: highlight)
                }
            }
            if model.fileURL != nil { DeckCard().padding(.top, model.mode == .pro ? OUX.space4 : 0) }

            Spacer(minLength: OUX.space5)

            // Opens a sheet that explains how slides are kept private.
            Button { showPrivacy = true } label: {
                Label("Works offline. Your files never leave this device.", systemImage: "lock")
                .ouxFont(.small)
                .foregroundStyle(OUX.textMuted)
                .padding(OUX.space3)
                .frame(maxWidth: .infinity, minHeight: OUX.targetMinimum, alignment: .leading)
                // Solid with Reduce Transparency, as the sidebar is see-through.
                .background(RoundedRectangle(cornerRadius: OUX.radiusMedium).fill(OUX.sidebarSunken))
                .contrastOutline(RoundedRectangle(cornerRadius: OUX.radiusMedium))
                .contentShape(RoundedRectangle(cornerRadius: OUX.radiusMedium))
            }
            .buttonStyle(.plain)
            .accessibilityLabel(Text("Works offline. Your files never leave this device."))
            .accessibilityHint(Text("Shows how your slides are kept private"))
            .help(Text("How your slides are kept private"))
            .sheet(isPresented: $showPrivacy) { PrivacySheet() }
            // Settings and Help are in the menu bar only (Chris's choice):
            // EverySlide > Settings… (⌘,) and Help > EverySlide
            // Help (⌘?). The Help menu is in the same place on every screen
            // (WCAG 2.2 SC 3.2.6 Consistent Help).
        }
        .padding([.horizontal, .bottom], OUX.space3)
        .padding(.top, model.mode == .pro ? 2 : OUX.space3)
        .animation(OUXMotion.glide, value: model.step)
    }
}

/// The open deck, under the steps if there are any, with the way to start again.
private struct DeckCard: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        // As on the web version: the icon in a column of its own, with the
        // name, the size and Start Again on one line down beside it.
        HStack(alignment: .firstTextBaseline, spacing: OUX.space3) {
            Image(systemName: "doc.text").foregroundStyle(OUX.accentText).accessibilityHidden(true)
            VStack(alignment: .leading, spacing: OUX.space2) {
                VStack(alignment: .leading, spacing: 0) {
                    Text(verbatim: model.windowTitle).ouxFont(.small, weight: .bold)
                        .lineLimit(3).truncationMode(.middle)
                        .help(Text(verbatim: model.windowTitle))
                    if model.slideCount > 0, let bytes = model.fileData?.count {
                        Text(verbatim: "\(String(localized: "\(model.slideCount) slides")) · \(bytes.formatted(.byteCount(style: .file)))")
                            .ouxFont(.small).foregroundStyle(OUX.textMuted)
                    }
                }
                .accessibilityElement(children: .combine)
                Button { model.askToStartAgain() } label: { Text("Start Again").ouxFont(.body, weight: .bold) }
                    .buttonStyle(.link)
                    .foregroundStyle(OUX.accentText)
                    // At least 24 pt to click (WCAG 2.2 SC 2.5.8).
                    .frame(minHeight: 28)
                    .accessibilityIdentifier("sidebar-start-again")
            }
        }
        .padding(.horizontal, OUX.space3)
        .padding(.top, OUX.space4)
        .padding(.bottom, OUX.space2)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(OUX.surface, in: RoundedRectangle(cornerRadius: OUX.radiusMedium))
        .overlay(RoundedRectangle(cornerRadius: OUX.radiusMedium).strokeBorder(OUX.edge))
    }
}

private struct StepRow: View {
    @Environment(AppModel.self) private var model
    let step: ProStep
    let highlight: Namespace.ID

    var body: some View {
        WindowActive { active in StepRowContent(step: step, windowActive: active, highlight: highlight) }
    }
}

/// When the window is not in use, the current step's number and highlight go
/// grey with the system chrome (no opacity fades, so contrast holds with
/// Reduce Transparency). The words "Current step" still mark it.
private struct StepRowContent: View {
    @Environment(AppModel.self) private var model
    let step: ProStep
    let windowActive: Bool
    let highlight: Namespace.ID
    @Environment(\.ouxTextScale) private var textScale

    private var isDone: Bool { step != model.step && (step < model.furthestStep || step < model.step) }

    private var state: (label: String, colour: Color) {
        if step == model.step { return (String(localized: "Current step"), windowActive ? OUX.accentText : OUX.textMuted) }
        if isDone { return (String(localized: "Done"), OUX.success) }
        return (String(localized: "To do"), OUX.textMuted)
    }

    private var reachable: Bool { model.fileURL != nil && step <= model.furthestStep }

    var body: some View {
        Button {
            model.go(to: step)
        } label: {
            HStack(spacing: OUX.space3) {
                ZStack {
                    if step == model.step {
                        Circle().fill(windowActive ? OUX.accentFill : OUX.inactiveFill)
                    } else if isDone {
                        Circle().fill(OUX.successFill)
                    } else {
                        Circle().strokeBorder(OUX.border, lineWidth: 1.5)
                    }
                    // Current (filled, number), done (filled, tick) and to do
                    // (outline, number) differ in shape as well as colour.
                    if isDone {
                        Image(systemName: "checkmark")
                            .font(.system(size: 12 * textScale, weight: .bold))
                            .foregroundStyle(Color.white)
                            .transition(.symbolEffect(.appear))
                    } else {
                        Text("\(step.rawValue + 1)")
                            .ouxFont(.small, weight: .bold)
                            .foregroundStyle(step == model.step ? Color.white : OUX.text)
                    }
                }
                // Grows with the app's text size, so the number still fits at 200%.
                .frame(width: 26 * textScale, height: 26 * textScale)
                .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 0) {
                    Text(step.title).ouxFont(.body, weight: .semibold)
                    Text(state.label).ouxFont(.small).foregroundStyle(state.colour)
                }
                Spacer()
            }
            .padding(.horizontal, OUX.space3)
            .padding(.vertical, OUX.space1)
            .frame(minHeight: OUX.targetMinimum)
            .background {
                if step == model.step {
                    // One highlight for the whole list: it glides to the new
                    // step when the step changes (matched geometry).
                    RoundedRectangle(cornerRadius: OUX.radiusMedium)
                        .fill(windowActive ? AnyShapeStyle(OUX.stepHighlight) : AnyShapeStyle(OUX.inactiveHighlight))
                        // Increase Contrast: the pale highlight gains a solid edge.
                        .contrastOutline(
                            RoundedRectangle(cornerRadius: OUX.radiusMedium),
                            colour: windowActive ? OUX.accentText : OUX.border
                        )
                        .matchedGeometryEffect(id: "current-step", in: highlight)
                }
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .disabled(!reachable)
        .accessibilityIdentifier("sidebar-step-\(step.rawValue + 1)")
        .accessibilityLabel("Step \(step.rawValue + 1), \(step.title)")
        .accessibilityValue(state.label)
        .accessibilityAddTraits(step == model.step ? .isSelected : [])
    }
}

/// Tells its content whether the window is in use (key or main), so custom
/// colours can go quiet with the system chrome when it is not.
struct WindowActive<Content: View>: View {
    @ViewBuilder let content: (Bool) -> Content

    var body: some View {
        if #available(macOS 15.0, *) {
            AppearsActiveReader(content: content)
        } else {
            ControlActiveReader(content: content)
        }
    }
}

@available(macOS 15.0, *)
private struct AppearsActiveReader<Content: View>: View {
    @Environment(\.appearsActive) private var appearsActive
    let content: (Bool) -> Content
    var body: some View { content(appearsActive) }
}

private struct ControlActiveReader<Content: View>: View {
    @Environment(\.controlActiveState) private var state
    let content: (Bool) -> Content
    var body: some View { content(state != .inactive) }
}


/// Alt text or title suggestions still being written in Review Each Change.
/// Choose Fixes can be used meanwhile; Preview waits for them, so this says
/// why. Styled like `ConversionProgress`, which takes its place while
/// converting.
struct SuggestionProgress: View {
    let writing: SuggestionsBeingWritten
    /// Everything is written, and the box says so.
    var isFinished = false
    private var title: String { writing.title }
    private var total: Int { writing.total }
    private var done: Int { isFinished ? total : writing.done }

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space2) {
            HStack(alignment: .firstTextBaseline, spacing: OUX.space3) {
                Text(title).ouxFont(.body, weight: .semibold)
                Spacer(minLength: OUX.space3)
                Text("\(done) of \(total)").ouxFont(.small).monospacedDigit()
                    .contentTransition(.numericText(value: Double(done)))
                    .animation(OUXMotion.handoff, value: done)
            }
            // Hidden, not removed, once finished: the box keeps its height,
            // so nothing under it moves.
            Text("You do not have to wait. Each suggestion is added when it is ready.")
                .ouxFont(.small).foregroundStyle(OUX.textMuted)
                .fixedSize(horizontal: false, vertical: true)
                .opacity(isFinished ? 0 : 1)
                .overlay(alignment: .topLeading) {
                    if isFinished { Label("Done", systemImage: "checkmark").ouxFont(.small).foregroundStyle(OUX.success) }
                }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(OUX.space4)
        .background(OUX.surfaceSunken, in: RoundedRectangle(cornerRadius: OUX.radiusMedium))
        .contrastOutline(RoundedRectangle(cornerRadius: OUX.radiusMedium))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(title))
        .accessibilityValue(isFinished ? Text("Done") : Text("\(done) of \(total)"))
        .accessibilityAddTraits(isFinished ? [] : .updatesFrequently)
    }
}

/// How far the engine has got with the deck in Review Each Change, from 0 to
/// 100%, so a long wait shows that it is moving and why it takes time.
/// VoiceOver reads the title of the job, with the percentage
/// and the slide being worked on.
struct ConversionProgress: View {
    /// The job being done, such as checking the deck, or the time left.
    let title: String
    let done: Double
    let detail: String?

    private var percent: Int { Int((done * 100).rounded(.down)) }
    /// Formatted for the Mac's language: 45 %, %45 and ٤٥٪ are all correct
    /// somewhere, so the number and its sign are never written by hand.
    private var percentText: String { (Double(percent) / 100).formatted(.percent) }

    var body: some View {
        // What is happening and how far, then the detail in a quieter colour.
        // The bar itself is along the top of the window.
        VStack(alignment: .leading, spacing: OUX.space2) {
            HStack(alignment: .firstTextBaseline, spacing: OUX.space3) {
                Text(title).ouxFont(.body, weight: .semibold)
                Spacer(minLength: OUX.space3)
                Text("\(percentText) complete").ouxFont(.small).monospacedDigit()
                    .contentTransition(.numericText(value: Double(percent)))
                    .animation(OUXMotion.handoff, value: percent)
            }
            if let detail {
                Text(detail).ouxFont(.small).foregroundStyle(OUX.textMuted).lineLimit(1).truncationMode(.tail)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(OUX.space4)
        // A quiet sunken box on the page itself: no glass, no shadow, so it
        // reads as part of the step rather than something laid over it.
        .background(OUX.surfaceSunken, in: RoundedRectangle(cornerRadius: OUX.radiusMedium))
        .contrastOutline(RoundedRectangle(cornerRadius: OUX.radiusMedium))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(title))
        // Whole sentences, not glued fragments, so each language can order
        // and punctuate them its own way.
        .accessibilityValue(detail.map { String(localized: "\(percentText) complete, \($0)") } ?? String(localized: "\(percentText) complete"))
        .accessibilityAddTraits(.updatesFrequently)
    }
}

/// Automatic: about how long is left, counting down, and how much is done.
struct TimeLeft: View {
    let progress: AutomaticProgress

    var body: some View {
        TimelineView(.periodic(from: .now, by: 1)) { context in
            ConversionProgress(title: words(at: context.date), done: progress.fraction, detail: nil)
        }
    }

    private func words(at now: Date) -> String {
        guard let end = progress.endsAt else { return String(localized: "Working out the time left…") }
        guard let seconds = AutomaticProgress.secondsLeft(until: end, now: now) else { return String(localized: "A few seconds left") }
        let time = Duration.seconds(seconds).formatted(.units(allowed: [.hours, .minutes, .seconds], width: .wide))
        return String(localized: "About \(time) left")
    }
}
