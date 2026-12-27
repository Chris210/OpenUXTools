// SPDX-License-Identifier: GPL-3.0-or-later
// Pro mode, steps 3 and 4: Preview and Export, plus the "saved" sheet.

import AppKit
import Quartz
import QuickLookThumbnailing
import SwiftUI
import WebKit
import IOKit

enum TrackpadDetection {
    static func matches(_ pairs: [[String: Int]], product: String) -> Bool {
        // HID Digitizers / Touch Pad. A mouse or touch screen alone is insufficient.
        pairs.contains { $0["DeviceUsagePage"] == 0x0D && $0["DeviceUsage"] == 0x05 }
            || product.localizedCaseInsensitiveContains("Magic Trackpad")
            || product.localizedCaseInsensitiveContains("Apple Internal Keyboard / Trackpad")
    }

    static func connected() -> Bool {
        // Read device metadata only. Never open a device or monitor input events.
        var iterator: io_iterator_t = 0
        guard IOServiceGetMatchingServices(kIOMainPortDefault, IOServiceMatching("IOHIDDevice"), &iterator) == KERN_SUCCESS else { return false }
        defer { IOObjectRelease(iterator) }
        while case let device = IOIteratorNext(iterator), device != 0 {
            defer { IOObjectRelease(device) }
            func property(_ name: String) -> Any? {
                IORegistryEntryCreateCFProperty(device, name as CFString, kCFAllocatorDefault, 0)?.takeRetainedValue()
            }
            if matches(property("DeviceUsagePairs") as? [[String: Int]] ?? [],
                       product: property("Product") as? String ?? "") { return true }
        }
        return false
    }
}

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

struct PreviewView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.previewSlidesPinned) private var slidesPinned
    @State private var hasTrackpad = false
    @State private var isChecking = false

    /// The same total as every other screen, with the slides it is on, as the
    /// lists show one slide at a time.
    private var stillToReview: String? {
        let review = model.review
        guard review.total > 0 else { return nil }
        return "\(String(localized: "Still need your review")): \(review.total.formatted()) (\(slideList(review.slides)))"
    }

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space5) {
            // Usually pinned above the page (see PinnedPreviewSlides).
            if !slidesPinned { PreviewSlides() }
            // A quiet hint under the slides, not a coloured banner: it is
            // a shortcut, and the Previous and Next buttons do the same.
            if hasTrackpad {
                Label("Tip: swipe left or right with two fingers on the slides to change slide.", systemImage: "hand.draw")
                    .ouxFont(.small)
                    .foregroundStyle(OUX.textMuted)
            }
            ConvertedFromPDFNote()
            // Said here too: an empty After box alone does not say why.
            if let error = model.errorMessage {
                Text(LibreOfficeLink.text(error)).ouxFont(.body).foregroundStyle(OUX.danger).readableLinks().textSelection(.enabled)
            }

            // The lists under the slides keep the usual page width, so
            // their lines do not run the width of a wide window.
            VStack(alignment: .leading, spacing: OUX.space5) {
                GrowthNote()
                UncheckedNote { isChecking = true }
                ReadingOrderPanel()
                ReviewPanel()
                PlainEnglishPanel()
                ChangesList()
            }
            .frame(maxWidth: 1200 - 2 * OUX.space6, alignment: .leading)

            StepActions(nextTitle: String(localized: "Continue to Export"), note: stillToReview, back: { model.back() }, next: { model.go(to: .export) })
        }
        .sheet(isPresented: $isChecking) {
            ChecksSheet(images: model.review.images, titleSlides: model.review.titles.map(String.init), alt: model.altText, titles: model.titles)
        }
        .task { if model.beforeSlideURL == nil { await model.showSlide(model.previewSlide, announcing: false) } }
        .task {
            // Refresh only while Preview is visible, including Bluetooth changes.
            while !Task.isCancelled {
                let connected = await Task.detached(priority: .utility) {
                    TrackpadDetection.connected()
                }.value
                guard !Task.isCancelled else { return }
                hasTrackpad = connected
                do { try await Task.sleep(for: .seconds(3)) }
                catch { return }
            }
        }
    }
}

extension EnvironmentValues {
    /// True while Before and After sit above the page instead of in it.
    @Entry var previewSlidesPinned = false
}

extension View {
    /// Keeps Preview's Before and After slides in view while the lists under
    /// them scroll (Chris, 24 December 2026).
    func pinnedPreviewSlides() -> some View { modifier(PinnedPreviewSlides()) }
}

/// The slides sit above the scroll view, not over it, so a focused row is
/// never hidden behind them (WCAG 2.2 SC 2.4.11).
private struct PinnedPreviewSlides: ViewModifier {
    @Environment(AppModel.self) private var model
    @Environment(\.ouxTextScale) private var textScale

    /// Large text in a short window leaves too little for both, so there the
    /// slides scroll with the page.
    private func pins(in room: CGFloat) -> Bool { model.mode == .pro && model.step == .preview && room >= 280 }

    func body(content: Content) -> some View {
        // Takes the size the window gives and passes none back. The slides
        // have a fixed height, which otherwise can make the page taller than
        // the window and push the sidebar and slides out of sight.
        GeometryReader { geometry in
            // Left for the slides and the lists once the heading, the slides'
            // names and the bar of buttons, which grow with the text, have
            // their share.
            let room = geometry.size.height - 215 * textScale
            let isPinned = pins(in: room)
            VStack(spacing: 0) {
                if isPinned {
                    PreviewSlides(maxSlideHeight: min(720, room * 0.55))
                        .padding(.horizontal, OUX.space6)
                        .padding(.vertical, OUX.space3)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .fixedSize(horizontal: false, vertical: true)
                        .transition(.opacity)
                    Divider()
                }
                content
            }
            .environment(\.previewSlidesPinned, isPinned)
            .animation(OUXMotion.page, value: isPinned)
        }
    }
}

/// The step's heading, the slide navigator and the two slides. Before and
/// After always sit side by side (Chris, 2026-12-17: no Before / After / Side
/// by Side switch in step 3). Automatic shows them once its copy is made.
struct PreviewSlides: View {
    @Environment(AppModel.self) private var model
    @Environment(\.layoutDirection) private var layoutDirection
    /// On a very wide window each slide stops at this height, narrowing to
    /// keep the slide's shape.
    var maxSlideHeight: CGFloat = 720
    /// Automatic has no steps, so there the slides have a heading of their own.
    var isStep = true
    /// Width ÷ height of the deck's slides, read from a Quick Look thumbnail,
    /// so each preview box is exactly the height of its slide.
    @State private var slideAspect: CGFloat = 16.0 / 9.0

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space3) {
            // One row where it fits, which leaves more height for the lists.
            ViewThatFits(in: .horizontal) {
                HStack(spacing: OUX.space4) {
                    heading
                    Spacer(minLength: 0)
                    SlideNavigator()
                }
                VStack(alignment: .leading, spacing: OUX.space3) {
                    heading
                    SlideNavigator()
                }
            }
            HStack(alignment: .cardTop, spacing: OUX.space4) {
                pane(title: String(localized: "Before"), subtitle: String(localized: "Original file"), url: model.beforeSlideURL)
                pane(title: String(localized: "After"), subtitle: isStep ? String(localized: "With your chosen fixes") : String(localized: "Your accessible copy"), url: model.afterSlideURL, isAfter: true)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            // Two-finger swipe left or right on the trackpad changes slide,
            // like the Previous and Next buttons.
            .onHorizontalSwipe(
                // Right-to-left languages read, and so swipe, the other way.
                previous: { swipe(layoutDirection == .rightToLeft ? 1 : -1) },
                next: { swipe(layoutDirection == .rightToLeft ? -1 : 1) }
            )
        }
        // The navigator lines up with the After slide's edge, not the window's.
        .frame(maxWidth: max(720, 2 * maxSlideHeight * slideAspect + OUX.space4), alignment: .leading)
        .task(id: model.beforeSlideURL) { await measureSlide() }
    }

    /// In Automatic, words outside a box line up with the words inside one.
    private var inset: CGFloat { isStep ? 0 : OUX.space4 }

    @ViewBuilder private var heading: some View {
        if isStep {
            PageHeading(stepLabel: String(localized: "Step 3 of 4"), title: String(localized: "Preview changes"))
        } else {
            GroupHeading(title: String(localized: "Before and after")).padding(.leading, inset)
        }
    }

    private func swipe(_ step: Int) {
        let slide = model.previewSlide + step
        guard slide >= 1, slide <= model.slideCount else { return }
        Task { await model.showSlide(slide) }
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
            slideAspect = aspect
            return
        }
        let request = QLThumbnailGenerator.Request(fileAt: url, size: CGSize(width: 400, height: 400), scale: 1, representationTypes: .thumbnail)
        guard let thumbnail = try? await QLThumbnailGenerator.shared.generateBestRepresentation(for: request) else { return }
        let size = thumbnail.nsImage.size
        guard size.width > 0, size.height > 0 else { return }
        let aspect = size.width / size.height
        // Ignore odd shapes, such as a document icon (portrait, about 0.7)
        // or a square generic icon. Slides wider than tall are the norm.
        if (1.05...3.0).contains(aspect) { slideAspect = aspect }
    }

    private func pane(title: String, subtitle: String, url: URL?, isAfter: Bool = false) -> some View {
        VStack(alignment: .leading, spacing: OUX.space2) {
            WrapRow(spacing: OUX.space2, lineSpacing: 0) {
                Text(title).ouxFont(.bodyLarge, weight: .bold)
                Text(subtitle).ouxFont(.small).foregroundStyle(OUX.textMuted)
            }
            .padding(.leading, inset)
            // Skeleton handoff: a placeholder slide until the first copy of
            // the slide is ready, then the slide fades in over it. If making
            // the copy failed, the error shows instead and the box is empty.
            //
            // The box's shape comes from an empty, fully flexible view given
            // the slide's aspect ratio, and the slide is laid over it at
            // exactly that size. Before (17 December 2026), the ratio was set
            // on the Quick Look view itself, which ignores it and asks for as
            // much height as it can get, so the box grew to the 560 pt cap
            // and the slide floated in the middle of it.
            Color.clear
                .aspectRatio(slideAspect, contentMode: .fit)
                .frame(maxWidth: .infinity)
                .overlay {
                    SkeletonHandoff(isLoading: url == nil && model.errorMessage == nil, loadingLabel: String(localized: "Preparing the preview…")) {
                        QuickLookView(url: url)
                    } placeholder: {
                        SlideSkeleton()
                    }
                }
                .frame(maxWidth: maxSlideHeight * slideAspect)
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
                : String(localized: "\(title): \(subtitle), slide \(model.previewSlide)"))
            .alignmentGuide(.cardTop) { $0[.top] }
            // Under the slide, so Before and After stay level.
            if isAfter, model.previewParts > 1 {
                SplitSlideParts().padding(.leading, inset)
            }
        }
    }
}

/// Shown below the After preview when the slide's text was moved onto new
/// slides in the copy, so every slide it became can be checked.
private struct SplitSlideParts: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space2) {
            PillPicker(
                label: String(localized: "Part"),
                selection: Binding(
                    get: { model.previewPart },
                    set: { part in Task { await model.showSlide(model.previewSlide, part: part) } }
                ),
                options: (1...model.previewParts).map { .init(value: $0, title: String(localized: "Part \($0)")) }
            )
            Text("Split into \(model.previewParts) slides so the text stays on the slide")
                .ouxFont(.small)
                .foregroundStyle(OUX.textMuted)
                .fixedSize(horizontal: false, vertical: true)
        }
    }
}

/// Previous and next buttons that move the Before and After previews together.
private struct SlideNavigator: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        // Where the words do not fit, the arrows stay and VoiceOver still
        // reads the names.
        ViewThatFits(in: .horizontal) {
            controls(iconsOnly: false)
            controls(iconsOnly: true)
        }
        .controlSize(.large)
    }

    private func controls(iconsOnly: Bool) -> some View {
        HStack(spacing: OUX.space3) {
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
        }
        // macOS 26 and later: one floating Liquid Glass capsule holding both
        // buttons and the slide number, like the playback controls in
        // QuickTime and Photos. Solid on earlier systems and with Reduce
        // Transparency (see Glass.swift).
        .modifier(GlassNavigator())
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

/// The "Checked" control. It is a toggle, so a second click takes the tick
/// away again, and VoiceOver reads it as on or off.
private struct CheckedToggle: View {
    let isChecked: Bool
    let canCheck: Bool
    let what: String
    let set: @MainActor (Bool) -> Void

    var body: some View {
        Toggle(isOn: Binding(get: { isChecked }, set: set)) {
            Label(isChecked ? "Checked" : "Mark as Checked", systemImage: isChecked ? "checkmark.circle.fill" : "circle")
                .controlLabel()
        }
        .toggleStyle(.button)
        .squashOnChange(of: isChecked)
        .disabled(!isChecked && !canCheck)
        // Visible label starts the accessible name (SC 2.5.3).
        .accessibilityLabel("\(isChecked ? String(localized: "Checked") : String(localized: "Mark as Checked")), \(what)")
        .accessibilityHint(isChecked ? "Click to mark it as not checked." : "")
        .help(isChecked ? "Click again to mark as not checked" : "Mark as checked")
    }
}

/// One group under the slides: what it holds for the slide in the previews,
/// so each slide is reviewed in turn. Closed until the person opens it, then
/// open from slide to slide (Chris, 24 December 2026).
private struct PreviewGroup<Content: View>: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    let title: String
    let count: Int
    var isEmpty = false
    @ViewBuilder let content: Content
    @State private var isExpanded = false

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space3) {
            DisclosureHeader(title: title, count: count, isExpanded: isExpanded) {
                withAnimation(reduceMotion ? nil : .easeInOut(duration: 0.2)) { isExpanded.toggle() }
            }
            // The group keeps its place on a slide with nothing in it, so the
            // headings do not move about from slide to slide.
            if isExpanded, isEmpty {
                Text("Nothing for this slide.").ouxFont(.body).foregroundStyle(OUX.textMuted)
            } else if isExpanded {
                content.transition(.opacity)
            }
        }
    }
}

private extension AppModel {
    /// Everything in the deck that a person ticks as checked, ticked or not.
    var imagesToReview: [ImageInfo] { isOn("alt-text") ? analysis?.images.filter(\.needsAltText) ?? [] : [] }
    var titlesToReview: [String] { isOn("slide-titles") ? Array(titles.keys) : [] }
    /// Everything else a person is asked about, answered or not. Alt text and
    /// titles are answered in their own editors.
    var otherToReview: [Item] {
        let slides = Set(imagesToReview.map(\.slide))
        return (preview?.items ?? []).filter { item in
            askedAbout.contains(item.id) && item.status != .off && item.checkId != "slide-titles"
                && !(item.checkId == "alt-text" && slides.contains(item.slide))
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
                        .fixedSize()
                }
            }
        }
    }
}

/// What is left to check in the whole deck, with a way to go through it one
/// at a time. The list below shows the same things slide by slide.
private struct UncheckedNote: View {
    @Environment(AppModel.self) private var model
    @Environment(\.ouxTextScale) private var scale
    let check: () -> Void

    var body: some View {
        let review = model.review
        // An image whose description is still being written is not missing one yet.
        let writing = model.altTextProgress
        let missing = writing == nil ? review.missingAltText : 0, suggested = review.suggestions
        if missing + suggested > 0 || writing != nil {
            TextWithControls(scale: scale, centred: true) {
                HStack(alignment: .firstTextBaseline, spacing: OUX.space3) {
                    Image(systemName: "eye").foregroundStyle(OUX.warning).accessibilityHidden(true)
                    VStack(alignment: .leading, spacing: 0) {
                        if let writing {
                            Text("Descriptions written so far: \(writing.done) of \(writing.total). You can start checking.")
                                .monospacedDigit()
                        }
                        if missing > 0 { Text("Images with no alt text: \(missing).") }
                        if suggested > 0 { Text("Suggested alt text and titles not yet checked: \(suggested).") }
                        if review.otherCount > 0 { Text("Other items to check: \(review.otherCount).") }
                    }
                    .ouxFont(.body, weight: .semibold)
                }
                Button(action: check) {
                    Text(missing > 0 ? String(localized: "Add Alt Text…") : String(localized: "Check Suggestions…")).controlText()
                }
                .controlSize(.large)
                .accessibilityIdentifier("check-one-by-one")
            }
            .padding(OUX.space4)
            .background(OUX.warningTint, in: RoundedRectangle(cornerRadius: OUX.radiusMedium))
            .contrastOutline(RoundedRectangle(cornerRadius: OUX.radiusMedium))
        }
    }
}

/// Alt text, titles and other changes that a person must check.
private struct ReviewPanel: View {
    @Environment(AppModel.self) private var model

    private var images: [ImageInfo] { model.imagesToReview.filter { $0.slide == model.previewSlide } }
    private var titleSlides: [String] { model.titlesToReview.filter { $0 == "\(model.previewSlide)" } }
    /// Changes to the whole deck are listed with slide 1.
    private var others: [Item] { model.otherToReview.filter { max($0.slide, 1) == model.previewSlide }.sorted { ($0.slide, $0.checkId) < ($1.slide, $1.checkId) } }
    /// Counts down as things are ticked, so the closed heading says what is left.
    private var unchecked: Int { model.review.count(onSlide: model.previewSlide) }

    var body: some View {
        if !model.imagesToReview.isEmpty || !model.titlesToReview.isEmpty || !model.otherToReview.isEmpty {
            PreviewGroup(title: String(localized: "Needs your review"), count: unchecked, isEmpty: images.isEmpty && titleSlides.isEmpty && others.isEmpty) {
                if !images.isEmpty || !titleSlides.isEmpty {
                    Text("Suggestions were made on this device").ouxFont(.small).foregroundStyle(OUX.textMuted)
                }
                Card {
                    // Dividers only between rows, never under the last one,
                    // so the card's own edge closes the list.
                    ForEach(images) { image in
                        AltTextEditor(image: image)
                        if image.id != images.last?.id || !titleSlides.isEmpty || !others.isEmpty { CardDivider() }
                    }
                    // At most one, but ForEach gives each slide its own
                    // editor, so changing slide does not clear a tick.
                    ForEach(titleSlides, id: \.self) { slide in
                        TitleEditor(slide: slide)
                        if !others.isEmpty { CardDivider() }
                    }
                    ForEach(others) { item in
                        ChangeRow(item: item)
                        if item.id != others.last?.id { CardDivider() }
                    }
                }
            }
        }
    }
}

private struct AltTextEditor: View {
    @Environment(AppModel.self) private var model
    @FocusState private var isTyping: Bool
    let image: ImageInfo

    private var decision: AltTextDecision { model.altText[image.key] ?? AltTextDecision(text: "", decorative: false, reviewed: false) }
    private var text: Binding<String> {
        Binding(get: { decision.text }, set: { new in
            let key = image.key, old = model.altText[key]
            // A text field can set the words it already shows.
            guard new != decision.text else { return }
            model.type(in: "alt-text:\(key)", name: model.name(of: "alt-text"), putBack: { $0.altText[key] = old }) {
                // New words have not been checked yet.
                model.altText[key] = AltTextDecision(text: new, decorative: false, reviewed: false)
            }
        })
    }

    private func answer(_ change: (inout AltTextDecision) -> Void) {
        // Typing ends first, so ⌘Z is then about this answer.
        isTyping = false
        var new = decision
        change(&new)
        model.undoable(model.name(of: "alt-text")) { model.altText[image.key] = new }
    }

    var body: some View {
        HStack(alignment: .top, spacing: OUX.space4) {
            Group {
                if let thumbnail = model.thumbnails[image.key] {
                    Image(nsImage: thumbnail).resizable().scaledToFit()
                } else {
                    Image(systemName: image.kind == "chart" ? "chart.bar" : "photo").font(.largeTitle).foregroundStyle(OUX.textMuted)
                }
            }
            .frame(width: 120, height: 80)
            .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: OUX.space2) {
                Text(image.kind == "chart" ? String(localized: "Slide \(image.slide): chart “\(image.name)”") : String(localized: "Slide \(image.slide): image “\(image.name)”")).ouxFont(.body, weight: .semibold)
                TextField("Alt text for slide \(image.slide), \(image.name)", text: text, axis: .vertical)
                    .lineLimit(2...4)
                    .textFieldStyle(.roundedBorder)
                    .disabled(decision.decorative)
                    .focused($isTyping)
                    .onChange(of: isTyping) { if !isTyping { model.finishTyping() } }
                    .onDisappear { model.finishTyping() }
                Text("Describe what the image is for, not every detail.").ouxFont(.small).foregroundStyle(OUX.textMuted)
                Toggle("This image is decorative (screen readers skip it)", isOn: Binding(
                    get: { decision.decorative },
                    // A different answer, so the old tick no longer covers it.
                    set: { on in answer { $0.decorative = on; $0.reviewed = false } }
                ))
                    .toggleStyle(.squashCheckbox)
                HStack {
                    // The Checked control says the state, so there is no second
                    // "Needs review" or "Done" badge beside it (say it once).
                    Spacer()
                    CheckedToggle(
                        isChecked: decision.reviewed,
                        canCheck: decision.decorative || !decision.text.trimmingCharacters(in: .whitespaces).isEmpty,
                        what: String(localized: "alt text on slide \(image.slide)")
                    ) { checked in
                        answer { $0.reviewed = checked }
                        model.buildPreviewSoon()
                    }
                }
            }
        }
        .padding(OUX.space4)
    }
}

private struct TitleEditor: View {
    @Environment(AppModel.self) private var model
    @FocusState private var isTyping: Bool
    let slide: String

    private var decision: TitleDecision { model.titles[slide] ?? TitleDecision(text: "", reviewed: false) }
    private var text: Binding<String> {
        Binding(get: { decision.text }, set: { new in
            let slide = slide, old = model.titles[slide]
            // A text field can set the words it already shows.
            guard new != decision.text else { return }
            model.type(in: "slide-titles:\(slide)", name: model.name(of: "slide-titles"), putBack: { $0.titles[slide] = old }) {
                // New words have not been checked yet.
                model.titles[slide] = TitleDecision(text: new, reviewed: false)
            }
        })
    }

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space2) {
            Text("Slide \(slide): title").ouxFont(.body, weight: .semibold)
            TextField("Title for slide \(slide)", text: text)
                .textFieldStyle(.roundedBorder)
                .focused($isTyping)
                .onChange(of: isTyping) { if !isTyping { model.finishTyping() } }
                .onDisappear { model.finishTyping() }
            Text("Added titles sit just above the slide, so screen readers find them but the layout does not change.")
                .ouxFont(.small).foregroundStyle(OUX.textMuted)
            HStack {
                // The Checked control says the state, so there is no second
                // "Needs review" or "Done" badge beside it (say it once).
                Spacer()
                CheckedToggle(
                    isChecked: decision.reviewed,
                    canCheck: !decision.text.trimmingCharacters(in: .whitespaces).isEmpty,
                    what: String(localized: "title on slide \(slide)")
                ) { checked in
                    // Typing ends first, so ⌘Z is then about this tick.
                    isTyping = false
                    model.undoable(model.name(of: "slide-titles")) { model.titles[slide]?.reviewed = checked }
                    model.buildPreviewSoon()
                }
            }
        }
        .padding(OUX.space4)
    }
}

/// Plainer versions of long paragraphs from Apple Intelligence on this Mac.
/// They are never put into the file: the person copies one if they want it.
private struct PlainEnglishPanel: View {
    @Environment(AppModel.self) private var model

    private var items: [PlainEnglishSuggestion] { model.plainEnglish.filter { $0.slide == model.previewSlide } }

    var body: some View {
        if !model.plainEnglish.isEmpty {
            PreviewGroup(title: String(localized: "Plain-English suggestions"), count: items.count, isEmpty: items.isEmpty) {
                Text("Made on this Mac by Apple Intelligence. Not added to your file. Copy one into PowerPoint or Keynote if you want to use it.")
                    .ouxFont(.small).foregroundStyle(OUX.textMuted).readableWidth()
                Card {
                    ForEach(items) { item in
                        VStack(alignment: .leading, spacing: OUX.space2) {
                            WrapRow(packing: .spread) {
                                Text(String(localized: "Slide \(item.slide)")).ouxFont(.body, weight: .semibold)
                                Badge(kind: .needsReview)
                            }
                            Text(item.original).ouxFont(.small).foregroundStyle(OUX.textMuted).readableWidth()
                            Text(item.suggestion).ouxFont(.body).textSelection(.enabled).readableWidth()
                            Button {
                                NSPasteboard.general.clearContents()
                                NSPasteboard.general.setString(item.suggestion, forType: .string)
                            } label: {
                                Text("Copy Suggestion").controlText()
                            }
                            .controlSize(.large)
                        }
                        .padding(.horizontal, OUX.space5)
                        .padding(.vertical, OUX.space4)
                        if item.id != items.last?.id { CardDivider() }
                    }
                }
            }
        }
    }
}

private struct ChangesList: View {
    @Environment(AppModel.self) private var model

    /// Changes to the whole deck (slide 0) are listed with slide 1, so they
    /// are reviewed once. What a person is asked about is in Needs your review.
    private var items: [Item] {
        let asked = Set(model.otherToReview.map(\.id))
        return (model.preview?.items ?? [])
            .filter { $0.status != .off && !asked.contains($0.id) && max($0.slide, 1) == model.previewSlide }
            .sorted { ($0.slide, $0.checkId) < ($1.slide, $1.checkId) }
    }

    var body: some View {
        PreviewGroup(title: String(localized: "Changes"), count: items.count) {
            // Skeleton handoff: placeholder rows while the preview is made,
            // then the real list fades in.
            SkeletonHandoff(isLoading: model.preview == nil && model.isBusy, loadingLabel: String(localized: "Preparing the preview…")) {
                if items.isEmpty {
                    Text("No changes.").ouxFont(.body).foregroundStyle(OUX.textMuted)
                } else {
                    Card {
                        ForEach(items) { item in
                            ChangeRow(item: item)
                            if item.id != items.last?.id { CardDivider() }
                        }
                    }
                }
            } placeholder: {
                Card {
                    ForEach(0..<3, id: \.self) { index in
                        SkeletonRow()
                        if index < 2 { CardDivider() }
                    }
                }
            }
        }
    }
}

private struct ChangeRow: View {
    @Environment(AppModel.self) private var model
    @Environment(\.ouxTextScale) private var scale
    let item: Item

    private var check: CheckDefinition? { model.catalogue?.check(item.checkId) }
    private var place: String { item.slide == 0 ? String(localized: "Whole deck") : String(localized: "Slide \(item.slide)") }
    private var name: String { check?.displayTitle ?? item.checkId }
    private var isUndone: Bool { item.status == .excluded }
    private var canUndo: Bool { isUndone || item.status == .fixed || item.status == .needsReview }
    @FocusState private var keepFocused: Bool
    @FocusState private var undoFocused: Bool

    /// The visible label first (SC 2.5.3), then which change it is about, as
    /// separate parts, so no language gets half an English sentence.
    private func label(_ action: String) -> Text { Text(verbatim: "\(action), \(name), \(place)") }

    private var badge: BadgeKind {
        switch item.status {
        case .fixed: .done
        case .needsReview: .needsReview
        case .flag: .flagsOnly
        case .excluded: .off
        default: .suggestion
        }
    }

    var body: some View {
        TextWithControls(scale: scale) {
            VStack(alignment: .leading, spacing: OUX.space1) {
                // Not a localised format: that marks each part off, and the
                // line then runs left to right in Arabic and Hebrew.
                Text(verbatim: "\(place) · \(name)").ouxFont(.body, weight: .semibold)
                Text(item.detail.regionalSpelling).ouxFont(.small).foregroundStyle(OUX.textMuted).readableWidth()
            }
            WrapRow {
                Badge(kind: badge)
                if item.status == .needsReview && !["alt-text", "slide-titles"].contains(item.checkId) {
                    Button {
                        // Keep goes away once pressed, so the keyboard moves
                        // to Undo beside it instead of back to the top.
                        if keepFocused { undoFocused = true }
                        model.confirm(item.id)
                    } label: {
                        Text("Keep").controlText()
                    }
                    .focused($keepFocused)
                    .accessibilityLabel(label(String(localized: "Keep")))
                }
                if canUndo {
                    // One button that changes its name, not two that swap, so
                    // keyboard and VoiceOver focus stay on it (SC 2.4.3).
                    Button { model.toggleExcluded(item.id) } label: { Text(isUndone ? "Redo" : "Undo").controlText() }
                        .focused($undoFocused)
                        .accessibilityLabel(label(isUndone ? String(localized: "Redo") : String(localized: "Undo")))
                }
            }
        }
        .padding(.horizontal, OUX.space4)
        .padding(.vertical, OUX.space3)
    }
}

// MARK: - Step 4: Export

/// The format and report choices in the Save dialog's accessory view, for
/// Automatic, which has no Export step of its own.
@Observable
final class SaveOptions {
    var format: ExportFormat
    var reports: Set<ReportFormat>
    init(format: ExportFormat, reports: Set<ReportFormat>) {
        self.format = format
        self.reports = reports
    }
}

struct SaveAccessoryView: View {
    @Bindable var options: SaveOptions
    /// Why the suggested format differs from the original's, if it does.
    var note: String?
    let onFormat: (ExportFormat) -> Void

    var body: some View {
        Form {
            Picker("Format:", selection: $options.format) {
                ForEach(ExportFormat.allCases.filter(\.isAvailable)) { format in
                    Text(format.label).tag(format)
                }
            }
            .fixedSize()
            if let note {
                // Beside the choice it explains (proximity).
                Text(note).noteStyle()
                    .frame(maxWidth: 420, alignment: .leading)
                    .fixedSize(horizontal: false, vertical: true)
            }
            LabeledContent("Accessibility report") {
                VStack(alignment: .leading) { ReportFormatToggles(selection: $options.reports) }
                    .toggleStyle(.checkbox)
            }
        }
        .padding(.vertical, 12)
        .padding(.horizontal, 20)
        .onChange(of: options.format) { onFormat(options.format) }
    }
}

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
            PageHeading(stepLabel: String(localized: "Step 4 of 4"), title: String(localized: "Export"), intro: String(localized: "Save an accessible copy. Your original file is not changed."))

            ViewThatFits(in: .horizontal) {
                HStack(alignment: .cardTop, spacing: OUX.space6) {
                    options.frame(minWidth: 420, idealWidth: 420, maxWidth: .infinity)
                    summary.frame(width: 320)
                }
                VStack(alignment: .leading, spacing: OUX.space6) { options; summary }
            }

            Callout(symbol: "exclamationmark.triangle", title: String(localized: "Before you share"),
                    text: String(localized: "Automatic checks cannot prove that a presentation meets WCAG 2.2 \(model.settings.wcagLevel.rawValue). Check flagged items yourself, ideally with a screen reader, and confirm that charts make sense without colour."))

            if model.isWaitingToExport {
                TextWithControls(scale: scale, centred: true) {
                    Callout(symbol: "hourglass", text: String(localized: "Suggestions are still being written. Your copy is saved when they are done."))
                    Button { model.stopWaitingToExport() } label: { Text("Cancel Export").controlText() }
                        .controlSize(.large)
                }
            }

            StepActions(
                nextTitle: String(localized: "Export Accessible Copy…"),
                nextDisabled: (model.isBusy && !model.isExporting) || model.preview == nil,
                isWorking: model.isExporting,
                workingTitle: String(localized: "Exporting…"),
                back: { model.back() }
            ) {
                Task { await model.export() }
            }
        }
    }

    private var options: some View {
        @Bindable var model = model
        return VStack(alignment: .leading, spacing: OUX.space5) {
            VStack(alignment: .leading, spacing: OUX.space3) {
                GroupHeading(title: String(localized: "Format"))
                Card {
                    ForEach(Array(ExportFormat.allCases.enumerated()), id: \.element) { index, format in
                        if index > 0 { CardDivider() }
                        formatRow(format)
                    }
                }
                .alignmentGuide(.cardTop) { $0[.top] }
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
        .alert(Text("The accessible copy can’t be opened"), isPresented: $openFailed) {
            Button("Show in Finder") { NSWorkspace.shared.activateFileViewerSelecting([saved.file]) }
            Button("OK", role: .cancel) {}
        } message: {
            Text(openFailureMessage)
        }
    }

    private var result: some View {
        VStack(alignment: .leading, spacing: OUX.space5) {
            Text("Accessible copy saved").ouxFont(.title).accessibilityAddTraits(.isHeader)
                .accessibilityIdentifier("saved-heading")
            HStack(spacing: OUX.space3) {
                SavedTick()
                VStack(alignment: .leading, spacing: OUX.space1) {
                    Text(savedMessage).ouxFont(.body, weight: .semibold)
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
            StatTiles {
                StatTile(value: saved.counts.changesApplied, label: String(localized: "Changes applied"))
                StatTile(value: saved.counts.slidesChanged, label: String(localized: "Slides changed"))
                StatTile(value: saved.counts.needsReview, label: String(localized: "Items to check"))
            }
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
            Button(action: openCopy) { Text("Open").controlText() }
                .accessibilityLabel(Text("Open the accessible copy"))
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

    @State private var openFailed = false
    @State private var openFailureMessage = ""

    /// Opens the saved copy in the app macOS uses for its format (PowerPoint, Keynote, Preview…).
    private func openCopy() {
        let file = saved.file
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
