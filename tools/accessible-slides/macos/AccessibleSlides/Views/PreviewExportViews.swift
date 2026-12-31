// SPDX-License-Identifier: GPL-3.0-or-later
// Pro mode, steps 3 and 4: Preview and Export, plus the "saved" sheet.

import AppKit
import Quartz
import QuickLookThumbnailing
import SwiftUI
import WebKit

// MARK: - Quick Look

/// Shows a presentation with macOS Quick Look, so the preview is exactly what
/// Keynote and Finder would show.
struct QuickLookView: NSViewRepresentable {
    let url: URL?

    func makeNSView(context: Context) -> QLPreviewView {
        let view = QLPreviewView(frame: .zero, style: .normal)!
        view.autostarts = false
        return view
    }

    func updateNSView(_ view: QLPreviewView, context: Context) {
        if (view.previewItem as? NSURL) as URL? != url {
            view.previewItem = url as NSURL?
        }
    }
}

// MARK: - Step 3: Preview

/// The heading, the slide navigator and the two slides side by side: in
/// Automatic once its copy is made, and in Preview in a narrow window.
struct PreviewSlides: View {
    @Environment(AppModel.self) private var model
    /// On a very wide window each slide stops at this height, narrowing to
    /// keep the slide's shape.
    var maxSlideHeight: CGFloat = 720
    /// Automatic has no steps, so there the slides have a heading of their own.
    var isStep = true

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space3) {
            PreviewHeader(isStep: isStep)
            HStack(alignment: .cardTop, spacing: OUX.space4) {
                pane(isAfter: false)
                pane(isAfter: true)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .slideSwipes()
        }
        // The navigator lines up with the After slide's edge, not the window's.
        .frame(maxWidth: max(720, 2 * maxSlideHeight * model.slideAspect + OUX.space4), alignment: .leading)
    }

    private func pane(isAfter: Bool) -> some View {
        VStack(alignment: .leading, spacing: OUX.space2) {
            SlideLabel(isAfter: isAfter, isStep: isStep)
            SlideBox(isAfter: isAfter, isStep: isStep)
                .frame(maxWidth: maxSlideHeight * model.slideAspect)
                .alignmentGuide(.cardTop) { $0[.top] }
            // Under the slide, so Before and After stay level.
            if isAfter, isStep {
                OutlineLine()
            } else if isAfter, model.previewParts > 1 {
                SplitSlideParts()
            }
        }
    }
}

/// The heading and the slide navigator, on one row where they fit.
struct PreviewHeader: View {
    var isStep = true

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: OUX.space4) {
                heading
                Spacer(minLength: 0)
                // Offered the space first, or its words go when there is room for them.
                SlideNavigator().layoutPriority(isStep ? 1 : 0)
            }
            // In Preview the space under the heading is for the list.
            if isStep {
                HStack(spacing: OUX.space4) {
                    heading
                    Spacer(minLength: 0)
                    SlideNavigator(iconsOnly: true)
                }
            }
            VStack(alignment: .leading, spacing: OUX.space3) {
                heading
                SlideNavigator()
            }
        }
    }

    @ViewBuilder private var heading: some View {
        if isStep {
            PageHeading(stepLabel: ProStep.preview.label, title: String(localized: "Preview changes"))
        } else {
            GroupHeading(title: String(localized: "Before and after"))
        }
    }
}

private struct SlideNames {
    let title: String
    let subtitle: String

    init(isAfter: Bool, isStep: Bool) {
        title = isAfter ? String(localized: "After") : String(localized: "Before")
        subtitle = !isAfter ? String(localized: "Original file") : isStep ? String(localized: "With your chosen fixes") : String(localized: "Your accessible copy")
    }
}

struct SlideLabel: View {
    let isAfter: Bool
    let isStep: Bool

    var body: some View {
        let names = SlideNames(isAfter: isAfter, isStep: isStep)
        WrapRow(spacing: OUX.space2, lineSpacing: 0) {
            Text(names.title).ouxFont(.bodyLarge, weight: .bold)
            Text(names.subtitle).ouxFont(.small).foregroundStyle(OUX.textMuted)
        }
    }
}

/// One slide, in a box of exactly its shape. In Review Each Change, After
/// also has the outlines for the open item.
struct SlideBox: View {
    @Environment(AppModel.self) private var model
    let isAfter: Bool
    let isStep: Bool

    private var url: URL? { isAfter ? model.afterSlideURL : model.beforeSlideURL }
    private var isMarked: Bool { isAfter && isStep }

    var body: some View {
        let names = SlideNames(isAfter: isAfter, isStep: isStep)
        // The box's shape comes from an empty, fully flexible view, as Quick
        // Look ignores an aspect ratio and asks for all the height there is.
        Color.clear
            .aspectRatio(model.slideAspect, contentMode: .fit)
            .frame(maxWidth: .infinity)
            .overlay {
                // Skeleton handoff: a placeholder slide until the first copy of
                // the slide is ready, then the slide fades in over it. If making
                // the copy failed, the error shows instead and the box is empty.
                SkeletonHandoff(isLoading: url == nil && model.errorMessage == nil, loadingLabel: String(localized: "Preparing the preview…")) {
                    // One point larger all round and cut off below, as Quick Look
                    // can leave a dark line at an edge that is not on a whole pixel.
                    QuickLookView(url: url).padding(-1)
                } placeholder: {
                    SlideSkeleton()
                }
            }
            .overlay { if isMarked { SlideMarks() } }
            .clipShape(RoundedRectangle(cornerRadius: OUX.radiusMedium))
            .overlay(RoundedRectangle(cornerRadius: OUX.radiusMedium).strokeBorder(OUX.edge))
            // The slides are what the app is about, so they sit just above
            // the page like sheets of paper: a soft, short shadow.
            .shadow(color: .black.opacity(0.12), radius: 6, y: 2)
            // Makes the pane a labelled group. Without this the label is dropped,
            // because the shape it sits on is not an accessibility element.
            .accessibilityElement(children: .contain)
            .accessibilityLabel(url == nil
                ? (model.errorMessage ?? String(localized: "Preparing the preview…"))
                : String(localized: "\(names.title): \(names.subtitle), slide \(model.previewSlide)"))
            .accessibilityValue(Text(verbatim: isMarked ? model.outline.spoken : ""))
            .task(id: isAfter ? nil : model.beforeSlideURL) { if !isAfter { await measureSlide() } }
    }

    /// Reads the slide shape from a small Quick Look thumbnail. Keeps the last
    /// value (16:9 at first) if Quick Look cannot make one.
    private func measureSlide() async {
        guard let url = model.beforeSlideURL else { return }
        // First choice: the slide size written in the deck itself (PowerPoint
        // and OpenDocument-converted .pptx files store it in
        // ppt/presentation.xml). Quick Look sometimes returns the file's
        // document icon instead of the slide, which gave a tall, mostly
        // empty preview box (Chris, 17 December 2026).
        if let aspect = await Task.detached(priority: .utility, operation: { SlideSize.aspect(ofPresentationAt: url) }).value {
            model.slideAspect = aspect
            return
        }
        let request = QLThumbnailGenerator.Request(fileAt: url, size: CGSize(width: 400, height: 400), scale: 1, representationTypes: .thumbnail)
        guard let thumbnail = try? await QLThumbnailGenerator.shared.generateBestRepresentation(for: request) else { return }
        let size = thumbnail.nsImage.size
        guard size.width > 0, size.height > 0 else { return }
        let aspect = size.width / size.height
        // Ignore odd shapes, such as a document icon (portrait, about 0.7)
        // or a square generic icon. Slides wider than tall are the norm.
        if (1.05...3.0).contains(aspect) { model.slideAspect = aspect }
    }
}

/// Outlines what the open item changed, over the After slide.
private struct SlideMarks: View {
    @Environment(AppModel.self) private var model
    @Environment(\.colorSchemeContrast) private var contrast
    /// The slide and part Quick Look has had time to draw.
    @State private var drawn: [Int] = []

    var body: some View {
        let slide = model.shown.map { [$0.slide, $0.part] } ?? []
        GeometryReader { geometry in
            let frames = MarkLayout.frames(model.outline.areas, in: geometry.size)
            ZStack(alignment: .topLeading) {
                ForEach(Array(frames.enumerated()), id: \.offset) { _, frame in
                    // Around the whole slide it follows the corners of the box.
                    let isWhole = frame.width > geometry.size.width - 8 && frame.height > geometry.size.height - 8
                    let shape = RoundedRectangle(cornerRadius: isWhole ? OUX.radiusMedium - MarkLayout.reach : OUX.radiusSmall)
                    ZStack {
                        shape.stroke(.white, lineWidth: contrast == .increased ? 8 : 7)
                        shape.stroke(OUX.markLine, lineWidth: contrast == .increased ? 4 : 3)
                    }
                    .frame(width: frame.width, height: frame.height)
                    .offset(x: frame.minX, y: frame.minY)
                }
            }
            .animation(OUXMotion.glide, value: frames)
        }
        // Places on a slide do not mirror in right-to-left languages.
        .environment(\.layoutDirection, .leftToRight)
        .opacity(drawn == slide ? 1 : 0)
        .allowsHitTesting(false)
        .accessibilityHidden(true)
        .task(id: slide) {
            // Quick Look takes a moment to draw a new slide, and does not say when it has.
            try? await Task.sleep(for: .seconds(0.25))
            if !Task.isCancelled { withAnimation(OUXMotion.handoff) { drawn = slide } }
        }
    }
}

/// Says what is outlined on the After slide, with the parts of a split slide beside it.
struct OutlineLine: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        let outline = model.outline
        WrapRow(packing: .spread) {
            HStack(spacing: OUX.space2) {
                if !outline.areas.isEmpty {
                    // The outline itself, small, as a key.
                    ZStack {
                        RoundedRectangle(cornerRadius: 3).stroke(.white, lineWidth: 5)
                        RoundedRectangle(cornerRadius: 3).stroke(OUX.markLine, lineWidth: 2)
                    }
                    .frame(width: 16, height: 11)
                    .padding(3)
                    .accessibilityHidden(true)
                }
                Text(verbatim: outline.words)
                    .ouxFont(.small).foregroundStyle(OUX.textMuted)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityLabel(Text(verbatim: outline.spoken))
                    .accessibilityIdentifier("outline-line")
            }
            if model.previewParts > 1 { SplitSlideParts(isStep: true) }
        }
        .frame(maxWidth: .infinity, minHeight: 36, alignment: .leading)
    }
}

extension View {
    /// Two-finger swipe left or right on the trackpad changes slide, like the
    /// Previous and Next buttons.
    func slideSwipes() -> some View { modifier(SlideSwipes()) }
}

private struct SlideSwipes: ViewModifier {
    @Environment(AppModel.self) private var model
    @Environment(\.layoutDirection) private var layoutDirection

    func body(content: Content) -> some View {
        // Right-to-left languages read, and so swipe, the other way.
        let forward = layoutDirection == .rightToLeft ? -1 : 1
        content.onHorizontalSwipe(previous: { swipe(-forward) }, next: { swipe(forward) })
    }

    private func swipe(_ step: Int) {
        let slide = model.previewSlide + step
        guard slide >= 1, slide <= model.slideCount else { return }
        Task { await model.showSlide(slide) }
    }
}

/// Shown below the After preview when the slide's text was moved onto new
/// slides in the copy, so every slide it became can be checked.
private struct SplitSlideParts: View {
    @Environment(AppModel.self) private var model
    /// Preview keeps its height for the slides, so there the reason is a tooltip.
    var isStep = false

    var body: some View {
        let reason = Text("Split into \(model.previewParts) slides so the text stays on the slide")
        VStack(alignment: .leading, spacing: OUX.space2) {
            PillPicker(
                label: String(localized: "Part"),
                selection: Binding(
                    get: { model.previewPart },
                    set: { part in Task { await model.showSlide(model.previewSlide, part: part) } }
                ),
                options: (1...model.previewParts).map { .init(value: $0, title: String(localized: "Part \($0)")) }
            )
            .help(reason)
            .accessibilityHint(reason)
            if !isStep {
                reason.ouxFont(.small).foregroundStyle(OUX.textMuted).fixedSize(horizontal: false, vertical: true)
            }
        }
    }
}

/// Previous and next buttons that move the Before and After previews together.
private struct SlideNavigator: View {
    @Environment(AppModel.self) private var model
    var iconsOnly = false

    var body: some View {
        // Where the words do not fit, the arrows stay and VoiceOver still
        // reads the names.
        ViewThatFits(in: .horizontal) {
            if !iconsOnly { controls(iconsOnly: false) }
            controls(iconsOnly: true)
        }
        .controlSize(.large)
    }

    private func controls(iconsOnly: Bool) -> some View {
        HStack(spacing: OUX.space3) {
            end("First Slide", "chevron.backward.2", slide: 1)
                .help("First slide (⌥⌘[)")
                .keyboardShortcut("[", modifiers: [.command, .option])
            Button {
                Task { await model.showSlide(model.previewSlide - 1) }
            } label: {
                Label("Previous Slide", systemImage: "chevron.backward")
                    .labelStyle(NavigatorLabelStyle(iconOnly: iconsOnly))
                    .controlLabel()
            }
            .keyboardShortcut("[", modifiers: .command)
            .disabled(model.previewSlide <= 1)
            .help("Previous slide (⌘[)")

            Text("Slide \(model.previewSlide) of \(model.slideCount)")
                .ouxFont(.body, weight: .semibold)
                .monospacedDigit()
                .lineLimit(1)
                .fixedSize()
                // The number rolls to the next one, as counters do in macOS 27.
                .contentTransition(.numericText(value: Double(model.previewSlide)))
                .animation(OUXMotion.handoff, value: model.previewSlide)
                .frame(minWidth: 110)
                .accessibilityAddTraits(.updatesFrequently)
                .help("Tip: swipe left or right with two fingers on the slides to change slide.")

            Button {
                Task { await model.showSlide(model.previewSlide + 1) }
            } label: {
                Label("Next Slide", systemImage: "chevron.forward")
                    .labelStyle(NavigatorLabelStyle(iconOnly: iconsOnly, iconTrails: true))
                    .controlLabel()
            }
            .keyboardShortcut("]", modifiers: .command)
            .disabled(model.previewSlide >= model.slideCount)
            .help("Next slide (⌘])")
            .accessibilityIdentifier("preview-next-slide")
            end("Last Slide", "chevron.forward.2", slide: model.slideCount)
                .help("Last slide (⌥⌘])")
                .keyboardShortcut("]", modifiers: [.command, .option])
        }
        // macOS 26 and later: one floating Liquid Glass capsule holding both
        // buttons and the slide number, like the playback controls in
        // QuickTime and Photos. Solid on earlier systems and with Reduce
        // Transparency (see Glass.swift).
        .modifier(GlassNavigator())
    }

    private func end(_ title: LocalizedStringKey, _ symbol: String, slide: Int) -> some View {
        Button { Task { await model.showSlide(slide) } } label: {
            Label(title, systemImage: symbol)
                .labelStyle(NavigatorLabelStyle(iconOnly: true))
                .controlLabel()
        }
        .disabled(model.previewSlide == slide)
    }
}

/// The slide navigator's glass capsule. On macOS 26 and later the buttons are
/// borderless inside one glass shape; elsewhere they keep their usual style.
private struct GlassNavigator: ViewModifier {
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency

    func body(content: Content) -> some View {
        if OUXGlassAvailability.isAvailable && !reduceTransparency {
            content
                .buttonStyle(.borderless)
                .readableLinks()
                .padding(.horizontal, OUX.space4)
                .frame(minHeight: OUX.targetMinimum)
                .ouxGlass(Capsule(), interactive: true)
        } else {
            content
        }
    }
}

/// The icon goes after the text in "Next Slide ›", so it reads in the direction
/// it moves. With `iconOnly` the title is not drawn but still names the button.
private struct NavigatorLabelStyle: LabelStyle {
    let iconOnly: Bool
    var iconTrails = false

    func makeBody(configuration: Configuration) -> some View {
        if iconOnly {
            Label(configuration)
                .labelStyle(.iconOnly)
                .frame(minWidth: 24, minHeight: 24)
        } else {
            HStack(spacing: OUX.space2) {
                if !iconTrails { configuration.icon }
                configuration.title
                if iconTrails { configuration.icon }
            }
        }
    }
}

/// Says that the copy is longer than the deck, with a way to each slide whose
/// text goes on to a new one.
struct GrowthNote: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        if let growth = model.growth {
            VStack(alignment: .leading, spacing: OUX.space2) {
                Callout(symbol: "rectangle.stack.badge.plus", text: growth.sentence)
                if !growth.splitSlides.isEmpty {
                    Menu {
                        ForEach(growth.splitSlides, id: \.self) { slide in
                            Button("Slide \(slide)") { Task { await model.showSlide(slide) } }
                        }
                    } label: { Text("Go to a Split Slide").controlText() }
                        .controlSize(.large)
                        .fixedSize()
                }
            }
        }
    }
}

// MARK: - Step 4: Export

/// Why the copy could not be saved, under the actions that tried.
struct ExportError: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        if let error = model.errorMessage {
            Label {
                Text(LibreOfficeLink.text(error)).textSelection(.enabled)
            } icon: {
                Image(systemName: "exclamationmark.circle.fill").accessibilityHidden(true)
            }
            .ouxFont(.body)
            .foregroundStyle(OUX.danger)
            .readableLinks()
        }
    }
}

extension VerticalAlignment {
    private enum CardTop: AlignmentID {
        static func defaultValue(in context: ViewDimensions) -> CGFloat { context[.top] }
    }
    /// Lines up cards, or slides, that sit side by side with headings above
    /// them, however tall each heading is.
    fileprivate static let cardTop = VerticalAlignment(CardTop.self)
}

struct ExportView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.accessibilityDifferentiateWithoutColor) private var differentiateWithoutColour
    @Environment(\.ouxTextScale) private var scale
    @State private var showingReport = false

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space5) {
            PageHeading(stepLabel: ProStep.export.label, title: String(localized: "Export"), intro: isSeveral
                ? String(localized: "Save your accessible copies. Your original file is not changed.")
                : String(localized: "Save an accessible copy. Your original file is not changed."))

            ViewThatFits(in: .horizontal) {
                HStack(alignment: .cardTop, spacing: OUX.space6) {
                    options.frame(minWidth: 420, idealWidth: 420, maxWidth: .infinity)
                    summary.frame(width: 320)
                }
                VStack(alignment: .leading, spacing: OUX.space6) { options; summary }
            }

            ShareChecklist()

            if model.isWaitingToExport {
                TextWithControls(scale: scale, centred: true) {
                    Callout(symbol: "hourglass", text: String(localized: "Suggestions are still being written. Your copy is saved when they are done."))
                    Button { model.stopWaitingToExport() } label: { Text("Cancel Export").controlText() }
                        .controlSize(.large)
                }
            }

            StepActions(
                nextTitle: isSeveral ? String(localized: "Export Copies…") : String(localized: "Export Accessible Copy…"),
                nextDisabled: (model.isBusy && !model.isExporting) || model.preview == nil || model.copiesToExport.isEmpty,
                isWorking: model.isExporting,
                workingTitle: String(localized: "Exporting…"),
                back: { model.back() }
            ) {
                Task { await model.export() }
            }
        }
    }

    private var isSeveral: Bool { model.exportCopies.count > 1 }

    /// Every profile chosen, and one copy that suits them all.
    private var copies: some View {
        @Bindable var model = model
        return VStack(alignment: .leading, spacing: OUX.space3) {
            GroupHeading(title: String(localized: "Copies to export"))
            Card {
                VStack(alignment: .leading, spacing: OUX.space3) {
                    if isSeveral {
                        ForEach(model.exportCopies) { copy in
                            Toggle(isOn: tick(copy.id, in: $model.copiesLeftOut, inverted: true)) { Text(verbatim: copy.name) }
                                .toggleStyle(.squashCheckbox)
                                .accessibilityIdentifier(copy.choices.count > 1 ? "export-all-profiles" : "export-profile")
                        }
                        Text("The copy for each profile has only the changes that it needs. The last copy has all the changes.")
                            .ouxFont(.small).foregroundStyle(OUX.textMuted)
                            .fixedSize(horizontal: false, vertical: true)
                    } else {
                        Text(verbatim: model.profileLabel)
                    }
                }
                .ouxFont(.body)
                .padding(OUX.space4)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .alignmentGuide(.cardTop) { $0[.top] }
            .disabled(model.isExporting)
        }
    }

    private var options: some View {
        @Bindable var model = model
        return VStack(alignment: .leading, spacing: OUX.space5) {
            copies
            VStack(alignment: .leading, spacing: OUX.space3) {
                GroupHeading(title: String(localized: "Format"))
                Card {
                    ForEach(Array(ExportFormat.allCases.enumerated()), id: \.element) { index, format in
                        if index > 0 { CardDivider() }
                        formatRow(format)
                    }
                }
                if let note = model.automaticFormatNote {
                    Text(note).ouxFont(.small).foregroundStyle(OUX.textMuted)
                        .fixedSize(horizontal: false, vertical: true)
                }
                if !OfficeConverter.isAvailable {
                    WrapRow(spacing: OUX.space2) {
                        Text(LibreOfficeLink.text(String(localized: "PDF and ODP need LibreOffice, which is free."))).ouxFont(.small).foregroundStyle(OUX.textMuted)
                        Link("Get LibreOffice", destination: OfficeConverter.downloadPage).ouxFont(.small)
                    }
                    .readableLinks()
                }
            }
            VStack(alignment: .leading, spacing: OUX.space3) {
                GroupHeading(title: String(localized: "Include"))
                Text("Accessibility report: what changed, what was skipped and what still needs checking")
                    .fixedSize(horizontal: false, vertical: true)
                VStack(alignment: .leading, spacing: OUX.space3) { ReportFormatToggles(selection: $model.reportFormats) }
                    .toggleStyle(.squashCheckbox)
                    .padding(.leading, OUX.space4)
                    .accessibilityElement(children: .contain)
                    .accessibilityLabel("Accessibility report")
                Toggle("A copy of my fix profile, so colleagues can reuse it", isOn: $model.includeProfile)
                    .toggleStyle(.squashCheckbox)
            }
            .ouxFont(.body)
            ExportError()
        }
    }

    private func detail(for format: ExportFormat) -> String {
        switch format {
        case .pptx: String(localized: "Editable. Keeps alt text, titles, reading order and language.")
        case .pdf: String(localized: "For sharing and reading. Tagged for screen readers (PDF/UA). Made with LibreOffice.")
        case .odp: String(localized: "Editable in LibreOffice and Keynote. Keeps alt text and titles. Made with LibreOffice.")
        case .key: String(localized: "Editable in Keynote. Made by Keynote from the fixed PowerPoint file. Some animations, effects and reading order may change, so check it before you share it.")
        }
    }

    /// One choice in the format list: a large radio-style row.
    private func formatRow(_ format: ExportFormat) -> some View {
        let available = format.isAvailable
        let selected = model.exportFormat == format
        return Button {
            model.exportFormat = format
        } label: {
            HStack(alignment: .firstTextBaseline, spacing: OUX.space3) {
                Image(systemName: selected ? "largecircle.fill.circle" : "circle")
                    .foregroundStyle(selected ? OUX.accentText : OUX.textMuted)
                    .contentTransition(.symbolEffect(.replace))
                    .animation(OUXMotion.handoff, value: selected)
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 0) {
                    // Muted, not faded, when it is unavailable: the line
                    // below says what is needed, so it has to stay readable.
                    Text(format.label).ouxFont(.body, weight: .semibold)
                        .foregroundStyle(available ? OUX.text : OUX.textMuted)
                    Text(available ? detail(for: format) : (format.needsKeynote ? String(localized: "Needs Keynote on this Mac.") : String(localized: "Needs LibreOffice, which is free. See the link below.")))
                        .ouxFont(.small).foregroundStyle(OUX.textMuted)
                        .fixedSize(horizontal: false, vertical: true)
                }
                Spacer()
            }
            .padding(OUX.space4)
            .contentShape(Rectangle())
        }
        .buttonStyle(HoverRowStyle())
        .disabled(!available)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(selected ? [.isButton, .isSelected] : .isButton)
    }

    private var summary: some View {
        Card {
            VStack(alignment: .leading, spacing: OUX.space3) {
                Text("What will change").ouxFont(.heading).accessibilityAddTraits(.isHeader)
                // Preview and these numbers are for the copy with every change.
                if isSeveral { Text("All selected profiles").ouxFont(.small).foregroundStyle(OUX.textMuted) }
                if let counts = model.preview?.counts {
                    row("wand.and.stars", String(localized: "Changes applied"), counts.changesApplied)
                    if let growth = model.growth { row("rectangle.stack.badge.plus", String(localized: "Slides added"), growth.after - growth.before) }
                    row("photo", String(localized: "Alt text confirmed"), counts.altTextConfirmed)
                    row("textformat", String(localized: "Slide titles confirmed"), counts.titlesConfirmed)
                    row("eye", String(localized: "Still need your review"), model.review.total)
                    row("minus.circle", String(localized: "Turned off"), counts.turnedOff)
                    // Differentiate Without Colour: the link is underlined too.
                    Button { showingReport = true } label: {
                        Text("View Report").underline(differentiateWithoutColour)
                    }
                        .buttonStyle(.link)
                        .ouxFont(.body)
                        .foregroundStyle(OUX.accentText)
                        .frame(minHeight: OUX.targetMinimum)
                        .accessibilityHint(String(localized: "Opens a summary of the issues found and the fixes made."))
                } else {
                    Text("Preparing…").ouxFont(.body).foregroundStyle(OUX.textMuted)
                }
            }
            // Large text wraps and makes the card taller; it is never cut short.
            .fixedSize(horizontal: false, vertical: true)
            .padding(OUX.space5)
        }
        .sheet(isPresented: $showingReport) {
            if let html = model.preview?.reportHtml { ReportSheet(html: html) }
        }
    }

    private func row(_ symbol: String, _ label: String, _ value: Int) -> some View {
        HStack(spacing: OUX.space3) {
            Image(systemName: symbol).foregroundStyle(OUX.textMuted).frame(width: 20).accessibilityHidden(true)
            Text(label).ouxFont(.body)
            Spacer()
            Text("\(value)").ouxFont(.body, weight: .bold)
                .monospacedDigit()
                .contentTransition(.numericText(value: Double(value)))
                .animation(OUXMotion.handoff, value: value)
        }
        .accessibilityElement(children: .combine)
    }
}

// MARK: - Report

/// The accessibility report (the same page as the HTML file) in a sheet.
struct ReportSheet: View {
    @Environment(\.dismiss) private var dismiss
    let html: String

    var body: some View {
        VStack(spacing: 0) {
            ReportWebView(html: html)
                .accessibilityLabel(String(localized: "Accessibility report"))
            Divider()
            HStack {
                Spacer()
                Button { dismiss() } label: { Text("Done").controlText() }
                    .keyboardShortcut(.defaultAction)
                    .controlSize(.large)
            }
            .padding(OUX.space4)
        }
        .frame(minWidth: 640, idealWidth: 760, minHeight: 520, idealHeight: 720)
        .onExitCommand { dismiss() }
    }
}

/// Shows the report with JavaScript off and no stored website data. The
/// report is one self-contained page, so nothing is loaded from the network.
private struct ReportWebView: NSViewRepresentable {
    let html: String

    /// The report's links (its sources) open in the web browser. In the sheet
    /// they would replace the report, with no way back.
    final class Coordinator: NSObject, WKNavigationDelegate {
        func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping @MainActor @Sendable (WKNavigationActionPolicy) -> Void) {
            guard action.navigationType == .linkActivated, let url = action.request.url, ["http", "https"].contains(url.scheme) else {
                return decisionHandler(.allow)
            }
            NSWorkspace.shared.open(url)
            decisionHandler(.cancel)
        }
    }

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeNSView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .nonPersistent()
        configuration.defaultWebpagePreferences.allowsContentJavaScript = false
        let view = WKWebView(frame: .zero, configuration: configuration)
        view.navigationDelegate = context.coordinator
        view.loadHTMLString(html, baseURL: nil)
        return view
    }

    func updateNSView(_ view: WKWebView, context: Context) {}
}

// MARK: - Saved

struct SavedSheet: View {
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @Environment(\.ouxTextScale) private var scale
    let saved: SavedCopy

    private var isSeveral: Bool { !saved.profiles.isEmpty }

    /// Whole sentences, so each language can word them its own way.
    private var savedMessage: String {
        let name = saved.file.lastPathComponent
        return saved.report != nil
            ? String(localized: "\(name) and its accessibility report were saved.")
            : String(localized: "\(name) was saved.")
    }

    var body: some View {
        VStack(spacing: 0) {
            FittedScroll(maxHeight: 520) { result.padding(OUX.space5) }
            Divider()
            VStack(alignment: .leading, spacing: OUX.space3) {
                actions
                support
            }
            .padding(OUX.space4)
        }
        .frame(width: 600 * min(scale, 1.3))
        .onExitCommand(perform: finish)
    }

    private var result: some View {
        VStack(alignment: .leading, spacing: OUX.space5) {
            Text(isSeveral ? String(localized: "Your copies are saved") : String(localized: "Accessible copy saved")).ouxFont(.title).accessibilityAddTraits(.isHeader)
                .accessibilityIdentifier("saved-heading")
            HStack(spacing: OUX.space3) {
                SavedTick()
                VStack(alignment: .leading, spacing: OUX.space1) {
                    if isSeveral {
                        Text("Copies saved: \(saved.profiles.count) of \(saved.profiles.count). Your originals have not changed.").ouxFont(.body, weight: .semibold)
                        // One sentence, so ten names do not push the checks out of sight.
                        Text(verbatim: saved.profiles.formatted(.list(type: .and))).ouxFont(.body)
                    } else {
                        Text(savedMessage).ouxFont(.body, weight: .semibold)
                    }
                    // A path always reads left to right, in Arabic and Hebrew too.
                    Text(saved.file.path(percentEncoded: false))
                        .environment(\.layoutDirection, .leftToRight)
                        .ouxFont(.small)
                }
                .textSelection(.enabled)
                .fixedSize(horizontal: false, vertical: true)
            }
            .padding(OUX.space4)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(OUX.successTint, in: RoundedRectangle(cornerRadius: OUX.radiusLarge))
            .contrastOutline(RoundedRectangle(cornerRadius: OUX.radiusLarge))
            // Each copy has its own numbers, in its report.
            if !isSeveral { StatTiles {
                StatTile(value: saved.counts.changesApplied, label: String(localized: "Changes applied"))
                StatTile(value: saved.counts.slidesChanged, label: String(localized: "Slides changed"))
                StatTile(value: saved.counts.needsReview, label: String(localized: "Items to check"))
            } }
            if let growth = saved.growth { Callout(symbol: "rectangle.stack.badge.plus", text: growth.sentence) }
            if !toCheck.isEmpty { checkList }
        }
    }

    private var actions: some View {
        WrapRow(packing: .trailing) {
            Button { NSWorkspace.shared.activateFileViewerSelecting([saved.file]) } label: { Text("Show in Finder").controlText() }
            if let report = saved.report {
                Button { NSWorkspace.shared.open(report) } label: { Text("Open Report").controlText() }
            }
            if !isSeveral {
                OpenCopyButton(file: saved.file, label: Text("Open the accessible copy"))
            }
            Button(action: finish) { Text("Done").controlText() }
                .accessibilityIdentifier("saved-done")
                .prominentButton()
                .keyboardShortcut(.defaultAction)
        }
        .controlSize(.large)
    }

    /// One quiet line under the buttons, so it never comes between the person
    /// and their file (Chris, 26 December 2026).
    private var support: some View {
        WrapRow(spacing: OUX.space1, lineSpacing: 0) {
            Text("EverySlide is free.").foregroundStyle(OUX.textMuted).accessibilityHidden(true)
            Link(destination: AppInfo.supportPage) { Text("Help support it").underline() }
                .readableLinks()
                .frame(minHeight: OUX.targetMinimum)
                // The whole line, so the link makes sense on its own.
                .accessibilityLabel(Text(verbatim: "\(String(localized: "EverySlide is free.")) \(String(localized: "Help support it"))"))
        }
        .ouxFont(.small)
    }

    /// One line for each kind of thing to check, with all its slides.
    private var toCheck: [(id: String, title: String, slides: [Int])] {
        var order: [String] = []
        var slides: [String: [Int]] = [:]
        for item in saved.toCheck {
            if slides[item.checkId] == nil { order.append(item.checkId) }
            slides[item.checkId, default: []].append(item.slide)
        }
        return order.map { (id: $0, title: model.catalogue?.check($0)?.displayTitle ?? $0, slides: slides[$0] ?? []) }
    }

    private var checkList: some View {
        VStack(alignment: .leading, spacing: OUX.space2) {
            Text("Still need your review").ouxFont(.bodyLarge, weight: .bold).accessibilityAddTraits(.isHeader)
            Card { checkRows }
        }
    }

    private var checkRows: some View {
        VStack(alignment: .leading, spacing: 0) {
            ForEach(toCheck, id: \.id) { row in
                HStack(alignment: .firstTextBaseline, spacing: OUX.space3) {
                    Image(systemName: "eye").foregroundStyle(OUX.warning).accessibilityHidden(true)
                    Text(row.title).ouxFont(.body, weight: .semibold)
                    Spacer(minLength: OUX.space3)
                    Text(slideList(row.slides)).ouxFont(.small).foregroundStyle(OUX.textMuted)
                        .multilineTextAlignment(.trailing)
                }
                .padding(.horizontal, OUX.space4)
                .padding(.vertical, OUX.space3)
                .accessibilityElement(children: .combine)
                if row.id != toCheck.last?.id { CardDivider() }
            }
        }
    }

    /// Once the copy is saved, go back to the start page, ready for the next
    /// deck, in both Automatic and Review Each Change.
    private func finish() {
        dismiss()
        model.finishSaved(saved)
    }
}

/// Opens a saved copy in the app macOS uses for its format (PowerPoint, Keynote, Preview…).
struct OpenCopyButton: View {
    let file: URL
    /// Which copy, where there are several.
    let label: Text
    @State private var openFailed = false
    @State private var openFailureMessage = ""

    var body: some View {
        Button(action: openCopy) { Text("Open").controlText() }
            .accessibilityLabel(label)
            .accessibilityIdentifier("open-copy")
            .alert(Text("The accessible copy can’t be opened"), isPresented: $openFailed) {
                Button("Show in Finder") { NSWorkspace.shared.activateFileViewerSelecting([file]) }
                Button("OK", role: .cancel) {}
            } message: {
                Text(openFailureMessage)
            }
    }

    private func openCopy() {
        let name = file.lastPathComponent
        guard NSWorkspace.shared.urlForApplication(toOpen: file) != nil else {
            openFailureMessage = String(localized: "No app on this Mac opens \(name). Install an app that opens this format, or use Show in Finder to find the file.")
            openFailed = true
            return
        }
        NSWorkspace.shared.open(file, configuration: NSWorkspace.OpenConfiguration()) { _, error in
            guard error != nil else { return }
            DispatchQueue.main.async {
                openFailureMessage = String(localized: "\(name) could not be opened. It may have been moved or renamed. Use Show in Finder to find it.")
                openFailed = true
            }
        }
    }
}

/// The tick on the saved sheet. macOS 26 and later draw it on, stroke by
/// stroke, with SF Symbols' Draw On effect as the sheet opens; earlier
/// systems give it one bounce. With Reduce Motion it is simply there.
private struct SavedTick: View {
    @State private var shown = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        ZStack {
            if shown || reduceMotion {
                tick
            }
        }
        .frame(width: 52, height: 52)
        .accessibilityHidden(true)
        .onAppear {
            guard !reduceMotion else { return }
            withAnimation(.smooth(duration: 0.6)) { shown = true }
        }
    }

    @ViewBuilder
    private var tick: some View {
        let image = Image(systemName: "checkmark.circle.fill")
            .font(.system(size: 44))
            .foregroundStyle(OUX.success)
        if #available(macOS 26.0, *) {
            image.transition(.symbolEffect(.drawOn))
        } else {
            image.transition(.symbolEffect(.appear.byLayer))
        }
    }
}

/// Reads a PowerPoint file's slide size (`<p:sldSz cx="…" cy="…">` in
/// ppt/presentation.xml) with the Mac's own `unzip`. Nothing is written.
enum SlideSize {
    static func aspect(ofPresentationAt url: URL) -> CGFloat? {
        guard url.pathExtension.lowercased() == "pptx" else { return nil }
        let process = Process()
        process.executableURL = URL(fileURLWithPath: "/usr/bin/unzip")
        process.arguments = ["-p", url.path, "ppt/presentation.xml"]
        let pipe = Pipe()
        process.standardOutput = pipe
        process.standardError = FileHandle.nullDevice
        do { try process.run() } catch { return nil }
        let data = pipe.fileHandleForReading.readDataToEndOfFile()
        process.waitUntilExit()
        guard process.terminationStatus == 0, let xml = String(data: data, encoding: .utf8),
              let tag = xml.range(of: #"<p:sldSz[^>]*>"#, options: .regularExpression) else { return nil }
        let element = String(xml[tag])
        func number(_ name: String) -> CGFloat? {
            guard let match = element.range(of: name + #"="(\d+)""#, options: .regularExpression) else { return nil }
            let digits = element[match].filter(\.isNumber)
            return Double(digits).map { CGFloat($0) }
        }
        guard let cx = number("cx"), let cy = number("cy"), cx > 0, cy > 0 else { return nil }
        let aspect = cx / cy
        return (0.3...4.0).contains(aspect) ? aspect : nil
    }
}
