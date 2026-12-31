// SPDX-License-Identifier: GPL-3.0-or-later
// Shared building blocks. Each one pairs colour with text or an icon, so
// meaning never depends on colour alone (WCAG 2.2 SC 1.4.1).

import SwiftUI
import UniformTypeIdentifiers

// MARK: - Badges

enum BadgeKind {
    case fixesAutomatically, needsReview, flagsOnly, fails, review, suggestion, done, off, inProgress, waiting, notSaved, recommended

    var label: String {
        switch self {
        case .fixesAutomatically: String(localized: "Fixes automatically")
        case .needsReview: String(localized: "Needs your review")
        case .flagsOnly: String(localized: "Flags only")
        case .fails: String(localized: "Fails")
        case .review: String(localized: "Review")
        case .suggestion: String(localized: "Suggestion")
        case .done: String(localized: "Done")
        case .off: String(localized: "Off")
        case .inProgress: String(localized: "In progress")
        case .waiting: String(localized: "Waiting")
        case .notSaved: String(localized: "Not saved")
        case .recommended: String(localized: "Recommended")
        }
    }

    var colour: Color {
        switch self {
        case .fixesAutomatically, .suggestion: OUX.accentText
        case .needsReview, .review: OUX.warning
        case .fails, .notSaved: OUX.danger
        case .done: OUX.success
        case .inProgress, .recommended: OUX.accentText
        case .waiting: OUX.textMuted
        case .flagsOnly, .off: OUX.textMuted
        }
    }

    var symbol: String {
        switch self {
        case .fixesAutomatically, .suggestion: "wand.and.stars"
        case .needsReview, .review: "eye"
        case .fails, .notSaved: "xmark.circle"
        case .done: "checkmark.circle"
        case .flagsOnly: "flag"
        case .off: "minus.circle"
        case .inProgress: "arrow.triangle.2.circlepath"
        case .waiting: "clock"
        case .recommended: "star"
        }
    }

    init(_ behaviour: Behaviour) {
        switch behaviour {
        case .auto: self = .fixesAutomatically
        case .review: self = .needsReview
        case .flag: self = .flagsOnly
        }
    }
}

private struct BadgeOutline: Shape {
    let thickness: CGFloat

    func path(in rect: CGRect) -> Path {
        var ring = Path()
        for inset in [CGFloat.zero, thickness] {
            let bounds = rect.insetBy(dx: inset, dy: inset)
            let radius = bounds.height / 2
            ring.addRoundedRect(in: bounds, cornerSize: CGSize(width: radius, height: radius), style: .circular)
        }
        return ring
    }
}

struct Badge: View {
    @Environment(\.displayScale) private var scale
    let kind: BadgeKind

    var body: some View {
        Label(kind.label, systemImage: kind.symbol)
            .ouxFont(.small, weight: .bold)
            .foregroundStyle(kind.colour)
            // A change of state is a cut. The words have different lengths, so
            // a fade drew the old badge and the new one over each other.
            .contentTransition(.identity)
            .transaction(value: kind) { $0.animation = nil }
            .padding(.horizontal, OUX.space3)
            .padding(.vertical, OUX.space1)
            .overlay {
                // Keep both horizontal edges on whole pixels at 1x and 2x.
                BadgeOutline(thickness: (1.5 * scale).rounded() / scale)
                    .fill(kind.colour, style: FillStyle(eoFill: true))
                    .allowsHitTesting(false)
            }
            .fixedSize(horizontal: false, vertical: true)
    }
}

// MARK: - Containers

struct Card<Content: View>: View {
    @ViewBuilder var content: Content

    var body: some View {
        VStack(alignment: .leading, spacing: 0) { content }
            .background(OUX.surface)
            .clipShape(RoundedRectangle(cornerRadius: OUX.radiusLarge))
            // A fine line on every macOS, as in the web version's design,
            // which Chris preferred to no line (26 December 2026).
            .overlay(RoundedRectangle(cornerRadius: OUX.radiusLarge).strokeBorder(OUX.edge))
    }
}

/// One count, large, with what it counts. Put a few in a `StatTiles` row.
struct StatTile: View {
    let value: Int
    let label: String
    var symbol: String?
    var colour = OUX.textMuted

    var body: some View {
        HStack(spacing: OUX.space3) {
            if let symbol {
                Image(systemName: symbol).ouxFont(.heading).foregroundStyle(colour).accessibilityHidden(true)
            }
            VStack(alignment: .leading, spacing: 0) {
                Text(value.formatted()).ouxFont(.title).monospacedDigit()
                Text(label).ouxFont(.small, weight: .semibold).foregroundStyle(OUX.textMuted)
            }
        }
        .multilineTextAlignment(.leading)
        .padding(.horizontal, OUX.space4)
        .padding(.vertical, OUX.space3)
        // As tall as the tallest tile in the row, with the numbers in line.
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background(OUX.surface, in: RoundedRectangle(cornerRadius: OUX.radiusLarge))
        .overlay(RoundedRectangle(cornerRadius: OUX.radiusLarge).strokeBorder(OUX.edge))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(String(localized: "\(label): \(value)"))
    }
}

/// Equal tiles side by side, or one above the other where they do not fit.
struct StatTiles<Content: View>: View {
    @ViewBuilder var content: Content

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: OUX.space3) { content }
            VStack(spacing: OUX.space3) { content }
        }
        .fixedSize(horizontal: false, vertical: true)
    }
}

/// A divider between rows in a card, inset from the leading edge so it lines
/// up with the rows' text, as list separators do in macOS 27.
struct CardDivider: View {
    var body: some View {
        Divider().padding(.leading, OUX.space4)
    }
}

/// A full-width row that opens and closes a section. It follows Apple's
/// Human Interface Guidelines for disclosure triangles: the chevron sits on
/// the leading edge and points inward (right, or left in right-to-left
/// languages) when the section is closed, and down when it is open. "Show" or
/// "Hide" on the trailing edge says what clicking does. The whole row is one
/// button, highlights on hover and takes the system focus ring.
struct DisclosureHeader: View {
    let title: String
    var count: Int?
    let isExpanded: Bool
    let action: () -> Void
    @State private var hovering = false

    var body: some View {
        Button(action: action) {
            HStack(spacing: OUX.space3) {
                // chevron.forward mirrors itself in right-to-left languages.
                // The symbol is swapped, not rotated, so it never points up.
                Image(systemName: isExpanded ? "chevron.down" : "chevron.forward")
                    .font(.system(size: 13, weight: .semibold))
                    .contentTransition(.symbolEffect(.replace.downUp))
                    .foregroundStyle(.secondary)
                    .frame(width: 16)
                    .accessibilityHidden(true)
                Text(title).ouxFont(.heading)
                if let count {
                    Text(verbatim: "\(count)")
                        .ouxFont(.small, weight: .semibold)
                        .foregroundStyle(OUX.textMuted)
                        .padding(.horizontal, OUX.space2)
                        .background(Capsule().fill(Color.primary.opacity(0.08)))
                        .contrastOutline(Capsule())
                        .accessibilityHidden(true)
                }
                Spacer(minLength: OUX.space3)
                Text(isExpanded ? String(localized: "Hide") : String(localized: "Show"))
                    .ouxFont(.small)
                    .foregroundStyle(OUX.accentText)
            }
            .padding(.horizontal, OUX.space3)
            .frame(maxWidth: .infinity, minHeight: OUX.targetMinimum, alignment: .leading)
            .background(RoundedRectangle(cornerRadius: OUX.radiusMedium).fill(hovering ? Color.primary.opacity(0.06) : Color.clear))
            // The 6% hover tint is faint; with Increase Contrast it gains an edge.
            .contrastOutline(RoundedRectangle(cornerRadius: OUX.radiusMedium), when: hovering)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .padding(.horizontal, -OUX.space3)
        .onHover { hovering = $0 }
        .accessibilityLabel(Text(verbatim: count.map { "\(title), \($0)" } ?? title))
        .accessibilityValue(isExpanded ? String(localized: "Expanded") : String(localized: "Collapsed"))
        .accessibilityHint(isExpanded ? String(localized: "Hides the list.") : String(localized: "Shows the list."))
        .accessibilityAddTraits(.isHeader)
        .help(isExpanded ? String(localized: "Hide the list") : String(localized: "Show the list"))
    }
}

struct Callout: View {
    var symbol = "info.circle"
    var title: String?
    let text: String

    /// A warning (a triangle symbol) gets an orange symbol and edge, so it
    /// stands apart from ordinary notes, which are blue, and good news, which
    /// is green. The symbol and words carry the meaning too, not the colour
    /// alone (WCAG 1.4.1).
    private var isWarning: Bool { symbol.hasPrefix("exclamationmark") }
    private var isGood: Bool { symbol.hasPrefix("checkmark") }

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: OUX.space3) {
            Image(systemName: symbol)
                .foregroundStyle(isWarning ? OUX.warning : isGood ? OUX.success : OUX.accentText)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: OUX.space1) {
                if let title { Text(title).ouxFont(.bodyLarge, weight: .bold) }
                Text(text).ouxFont(.body)
            }
            // Chris's choice: callout text reflows with the box, like a
            // responsive layout, instead of stopping at the reading measure.
            .frame(maxWidth: .infinity, alignment: .leading)
            .multilineTextAlignment(.leading)
        }
        .foregroundStyle(OUX.text)
        .padding(OUX.space4)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(isWarning ? OUX.warningTint : isGood ? OUX.successTint : OUX.accentTint)
        .clipShape(RoundedRectangle(cornerRadius: OUX.radiusMedium))
        .contrastOutline(RoundedRectangle(cornerRadius: OUX.radiusMedium), when: !isWarning)
        .overlay {
            if isWarning {
                RoundedRectangle(cornerRadius: OUX.radiusMedium).strokeBorder(OUX.warning, lineWidth: 1.5)
            }
        }
        .accessibilityElement(children: .combine)
    }
}

struct PageHeading: View {
    var stepLabel: String?
    let title: String
    var intro: String?

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space2) {
            if let stepLabel {
                // Muted, so the accent colour is kept for the current step
                // and the one primary button (design polish, 17 December 2026).
                Text(stepLabel).ouxFont(.small, weight: .bold).foregroundStyle(OUX.textMuted)
            }
            Text(title).ouxFont(.title).accessibilityAddTraits(.isHeader)
            if let intro {
                Text(intro).ouxFont(.bodyLarge).foregroundStyle(OUX.textMuted)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .multilineTextAlignment(.leading)
            }
        }
    }
}

struct GroupHeading: View {
    let title: String
    var note: String = ""
    @Environment(\.ouxTextScale) private var scale

    var body: some View {
        // Beside a long note, a large heading would break inside its words.
        let layout = scale > 1
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: OUX.space1))
            : AnyLayout(HStackLayout(alignment: .firstTextBaseline, spacing: OUX.space3))
        layout {
            Text(title).ouxFont(.heading).accessibilityAddTraits(.isHeader)
            if !note.isEmpty { Text(note).ouxFont(.body).foregroundStyle(OUX.textMuted) }
        }
    }
}

/// Back and forward buttons, primary last as on macOS.
///
/// On macOS 26 and later the buttons are not drawn here: they are handed up
/// to the window, which pins them in a bar at the bottom (see
/// `pinnedStepActions()`), so the way on is always in the same place. On
/// macOS 14 and 15 they sit at the end of the page, as before.
struct StepActions: View {
    var backTitle: String? = String(localized: "Back")
    let nextTitle: String
    var nextDisabled = false
    /// True while the work the primary button started is running: the button
    /// then shows a spinner and `workingTitle` (button to progress).
    var isWorking = false
    var workingTitle: String? = nil
    /// Said beside the buttons, such as what is still to do.
    var note: String? = nil
    /// Return presses the primary button. Off while Return has a job in the page.
    var nextIsDefault = true
    /// Puts the keyboard on the primary button each time it changes.
    var focusNext = 0
    var back: (@MainActor () -> Void)?
    let next: @MainActor () -> Void

    private var spec: StepActionsSpec {
        StepActionsSpec(backTitle: back == nil ? nil : backTitle, nextTitle: nextTitle, nextDisabled: nextDisabled, isWorking: isWorking, workingTitle: workingTitle, note: note, nextIsDefault: nextIsDefault, focusNext: focusNext, back: back, next: next)
    }

    var body: some View {
        if #available(macOS 26.0, *) {
            Color.clear
                .frame(height: 0)
                .accessibilityHidden(true)
                .preference(key: StepActionsKey.self, value: spec)
        } else {
            StepActionButtons(spec: spec)
                .padding(.top, OUX.space5)
        }
    }
}

/// What the current step's Back and primary buttons say and do.
struct StepActionsSpec: Equatable {
    let backTitle: String?
    let nextTitle: String
    let nextDisabled: Bool
    let isWorking: Bool
    let workingTitle: String?
    let note: String?
    let nextIsDefault: Bool
    let focusNext: Int
    let back: (@MainActor () -> Void)?
    let next: @MainActor () -> Void

    // The actions always call the same model methods for a given step, so
    // the titles and state are enough to tell two specs apart.
    static func == (lhs: Self, rhs: Self) -> Bool {
        lhs.backTitle == rhs.backTitle && lhs.nextTitle == rhs.nextTitle && lhs.nextDisabled == rhs.nextDisabled
            && lhs.isWorking == rhs.isWorking && lhs.workingTitle == rhs.workingTitle && lhs.note == rhs.note
            && lhs.nextIsDefault == rhs.nextIsDefault && lhs.focusNext == rhs.focusNext
    }
}

struct StepActionsKey: PreferenceKey {
    static let defaultValue: StepActionsSpec? = nil
    static func reduce(value: inout StepActionsSpec?, nextValue: () -> StepActionsSpec?) {
        value = nextValue() ?? value
    }
}

/// Back and the primary action, 12 pt apart at the trailing edge. Primary last.
/// When `floating` (the pinned bar on macOS 26 and later) they are Liquid
/// Glass buttons in one glass group, so Back melts in and out of the bar as
/// steps gain or lose it; see Glass.swift for the solid fallbacks.
struct StepActionButtons: View {
    let spec: StepActionsSpec
    var floating = false
    @FocusState private var nextIsFocused: Bool

    var body: some View {
        OUXGlassGroup(spacing: OUX.space3) {
            // Longer languages and larger text put the buttons one above the
            // other rather than cutting their titles off.
            WrapRow(packing: .trailing) {
                if let note = spec.note {
                    // One line, so a long list of slides leaves room for the
                    // page. The tooltip and VoiceOver have it all.
                    Text(note).ouxFont(.small).foregroundStyle(OUX.textMuted)
                        .lineLimit(1)
                        .help(note)
                        .accessibilityLabel(note)
                        .accessibilityIdentifier("step-note")
                }
                if let backTitle = spec.backTitle, let back = spec.back {
                    // No Esc shortcut: on the Mac, Esc cancels or closes; it
                    // does not go back a page (HIG, Keyboards). Tab reaches it.
                    // Back is a plain bordered button (grey, never accent),
                    // so only the way forward is coloured.
                    Button(action: back) { Text(backTitle).controlText() }
                        // Not translated: lets the UI tests find the button in any language.
                        .accessibilityIdentifier("step-back")
                        .controlSize(.large)
                        .buttonStyle(.bordered)
                        .transition(.opacity.combined(with: .scale(scale: 0.85, anchor: .trailing)))
                }
                Button(action: spec.next) {
                    WorkingLabel(title: spec.nextTitle, workingTitle: spec.workingTitle ?? spec.nextTitle, isWorking: spec.isWorking)
                }
                .modifier(FloatingIf(floating: floating, prominent: true))
                .accessibilityIdentifier("step-next")
                .controlSize(.large)
                .keyboardShortcut(spec.nextIsDefault ? .defaultAction : nil)
                .focused($nextIsFocused)
                .onChange(of: spec.focusNext) { nextIsFocused = true }
                .disabled(spec.nextDisabled)
                // While working the button keeps its colour, so the progress
                // inside it stays readable; a second click does nothing.
                .allowsHitTesting(!spec.isWorking)
            }
            .animation(OUXMotion.glide, value: spec.backTitle)
        }
    }
}

/// Glass buttons in the floating bar; the usual bordered buttons elsewhere.
private struct FloatingIf: ViewModifier {
    let floating: Bool
    let prominent: Bool

    func body(content: Content) -> some View {
        if floating {
            content.ouxFloatingButton(prominent: prominent)
        } else if prominent {
            content.prominentButton()
        } else {
            content
        }
    }
}

extension View {
    /// macOS 26 and later: pins the current step's Back and primary buttons in
    /// a bar at the bottom of the scroll view. The buttons are Liquid Glass and
    /// float over the page, which fades softly beneath them (a soft scroll
    /// edge). With Reduce Transparency the bar is solid with a hard edge and
    /// the buttons are solid too. safeAreaBar also insets the scroll content,
    /// so a focused row is never hidden behind the bar (WCAG 2.2 SC 2.4.11).
    /// Earlier systems keep the buttons at the end of the page.
    @ViewBuilder
    func pinnedStepActions() -> some View {
        if #available(macOS 26.0, *) {
            modifier(PinnedStepActions())
        } else {
            self
        }
    }
}

@available(macOS 26.0, *)
private struct PinnedStepActions: ViewModifier {
    @State private var spec: StepActionsSpec?

    func body(content: Content) -> some View {
        content
            .onPreferenceChange(StepActionsKey.self) { [$spec] in $spec.wrappedValue = $0 }
            .safeAreaBar(edge: .bottom) {
                if let spec {
                    StepActionButtons(spec: spec, floating: true)
                        .padding(.horizontal, OUX.space6)
                        .padding(.vertical, OUX.space3)
                        // A strip of its own (Chris, 17 December 2026: not
                        // buttons hovering over the page): a frosted bar
                        // material with a hairline on top, so the page can
                        // be glimpsed behind it but the strip is always seen.
                        // Reduce Transparency makes it solid.
                        .background {
                            VStack(spacing: 0) {
                                Divider()
                                Rectangle().fill(.bar)
                            }
                            .ignoresSafeArea()
                        }
                        .solidWithReduceTransparency()
                }
            }
            // The page fades softly under the toolbar at the top; the strip
            // at the bottom has a hard edge, as it is a bar of its own.
            .ouxScrollEdges(.top)
            .scrollEdgeEffectStyle(.hard, for: .bottom)
    }
}

// MARK: - Drop zone

/// Where presentations come in. It names both ways in, one presentation or
/// a folder, side by side, because people did not find out that a folder
/// works from the words "or a folder" alone (Chris, 30 December 2026).
/// Anything can be dropped anywhere in the box.
struct DropZone: View {
    let error: String?
    /// What happens to one presentation, which differs between the modes.
    let oneDetail: String
    let severalDetail: String
    let onChooseOne: () -> Void
    let onChooseSeveral: () -> Void
    let onDrop: ([URL]) -> Void
    @State private var isTargeted = false
    @Environment(\.ouxTextScale) private var scale
    @Environment(\.colorSchemeContrast) private var contrast
    @Environment(\.accessibilityDifferentiateWithoutColor) private var differentiateWithoutColour

    /// The dashed edge. While a file is held over the box the edge turns to
    /// the accent colour; with Differentiate Without Colour it also turns
    /// solid, so the change does not rely on colour. Increase Contrast makes
    /// it thicker.
    private var edgeStyle: StrokeStyle {
        let width: CGFloat = contrast == .increased ? 2.5 : 1.5
        if isTargeted && differentiateWithoutColour { return StrokeStyle(lineWidth: width + 1) }
        return StrokeStyle(lineWidth: width, dash: [6, 5])
    }

    private var errorBox: some View {
        VStack(alignment: .leading, spacing: OUX.space1) {
            HStack(alignment: .firstTextBaseline, spacing: OUX.space2) {
                Image(systemName: "exclamationmark.circle.fill").accessibilityHidden(true)
                Text("This file can’t be opened").ouxFont(.body, weight: .bold)
            }
            Text(LibreOfficeLink.text(error ?? "")).ouxFont(.body).readableLinks()
        }
        .fixedSize(horizontal: false, vertical: true)
        .foregroundStyle(OUX.danger)
        .padding(OUX.space3)
        .overlay(RoundedRectangle(cornerRadius: OUX.radiusMedium).strokeBorder(OUX.danger, lineWidth: 1.5))
        .frame(maxWidth: OUX.measure, alignment: .leading)
        .accessibilityElement(children: .combine)
    }

    /// Which files work, and the apps some of them need.
    static var formats: some View {
        Text(LibreOfficeLink.text(String(localized: "PowerPoint (.pptx or .ppt), Keynote (.key), OpenDocument (.odp) or WPS (.dps). Opening .key files needs Keynote. Opening .ppt, .odp and .dps files needs LibreOffice, which is free.")))
            .ouxFont(.small)
            .foregroundStyle(OUX.textMuted)
            .readableLinks()
    }

    private func way(several: Bool, sideBySide: Bool, title: LocalizedStringKey, detail: String, @ViewBuilder button: () -> some View) -> some View {
        HStack(alignment: .top, spacing: OUX.space4) {
            DeckPicture(several: several, isLifted: isTargeted)
            VStack(alignment: .leading, spacing: OUX.space1) {
                Group {
                    Text(title).ouxFont(.body, weight: .bold)
                    Text(verbatim: detail).ouxFont(.body).foregroundStyle(OUX.textMuted)
                }
                .fixedSize(horizontal: false, vertical: true)
                // Keeps both buttons on one line when one text is longer.
                Spacer(minLength: OUX.space2)
                button().controlSize(.large)
            }
        }
        .frame(minWidth: 0, idealWidth: 340 * scale, maxWidth: .infinity, alignment: .leading)
        .fixedSize(horizontal: false, vertical: !sideBySide)
    }

    @ViewBuilder private func ways(sideBySide: Bool) -> some View {
        way(several: false, sideBySide: sideBySide, title: "One presentation", detail: oneDetail) {
            Button(action: onChooseOne) { Text("Choose File…").controlText() }
                .prominentButton()
                .accessibilityIdentifier("choose-one")
        }
        Divider()
        way(several: true, sideBySide: sideBySide, title: "A folder or several files",
            detail: severalDetail) {
            Button(action: onChooseSeveral) { Text("Choose Files or a Folder…").controlText() }
                .accessibilityIdentifier("choose-several")
        }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space5) {
            WrapRow {
                Text("Drop presentations or a folder here").ouxFont(.heading)
                Text("or press ⌘O").ouxFont(.body).foregroundStyle(OUX.textMuted)
                    .accessibilityLabel("or press Command O")
            }
            if error != nil { errorBox }
            // One above the other where they do not fit side by side.
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .top, spacing: OUX.space5) { ways(sideBySide: true) }
                VStack(alignment: .leading, spacing: OUX.space5) { ways(sideBySide: false) }
            }
            .fixedSize(horizontal: false, vertical: true)
            Self.formats
                // A short window would otherwise cut the last link.
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(OUX.space5)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(isTargeted ? OUX.accentTint : OUX.surface)
        .clipShape(RoundedRectangle(cornerRadius: OUX.radiusLarge))
        .overlay(
            RoundedRectangle(cornerRadius: OUX.radiusLarge)
                .strokeBorder(isTargeted ? OUX.accentText : OUX.border, style: edgeStyle)
        )
        // Dropping is never the only way: the buttons and ⌘O do the same (SC 2.5.7).
        .dropDestination(for: URL.self) { urls, _ in
            guard !urls.isEmpty else { return false }
            onDrop(urls)
            return true
        } isTargeted: { isTargeted = $0 }
    }
}

/// One slide, or a folder with slides in it. The slides rise a little while
/// a file is held over the box.
private struct DeckPicture: View {
    let several: Bool
    let isLifted: Bool
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var lift: CGFloat { isLifted && !reduceMotion ? 6 : 0 }

    var body: some View {
        ZStack(alignment: .bottom) {
            if several {
                // The back of the folder. The slides sit to one side, so its tab shows.
                VStack(alignment: .leading, spacing: -14) {
                    RoundedRectangle(cornerRadius: 4).frame(width: 32, height: 22)
                    RoundedRectangle(cornerRadius: 6).frame(width: 92, height: 48)
                }
                .foregroundStyle(OUX.accentFill)
                ForEach([1.0, 0], id: \.self) { behind in
                    slide.scaleEffect(0.62, anchor: .bottom)
                        .offset(x: 9 + behind * 7, y: -25 - behind * 6 - lift / 2)
                }
                RoundedRectangle(cornerRadius: 6).fill(OUX.accentFill)
                    .overlay(RoundedRectangle(cornerRadius: 6).fill(.white.opacity(0.22)))
                    .frame(width: 92, height: 36)
            } else {
                // Its edge lines up with the heading above.
                slide.offset(x: -4, y: -6 - lift)
            }
        }
        .frame(width: 92, height: 76, alignment: .bottom)
        .animation(reduceMotion ? nil : OUXMotion.glide, value: isLifted)
        .accessibilityHidden(true)
    }

    private var slide: some View {
        VStack(alignment: .leading, spacing: 5) {
            Capsule().fill(OUX.accentText).frame(width: 44, height: 6)
            ForEach([60.0, 52, 36], id: \.self) { Capsule().fill(OUX.border).frame(width: $0, height: 3) }
        }
        .frame(width: 84, height: 56)
        .background(OUX.surface, in: RoundedRectangle(cornerRadius: 6))
        .overlay(RoundedRectangle(cornerRadius: 6).strokeBorder(OUX.accentText, lineWidth: 1.5))
    }
}

// MARK: - Scrolling

/// As tall as its content, up to `maxHeight`; then it scrolls. For sheets,
/// where large text must not push the buttons off the screen.
struct FittedScroll<Content: View>: View {
    let maxHeight: CGFloat
    @ViewBuilder var content: Content
    @State private var height: CGFloat = 0

    var body: some View {
        ScrollView {
            content
                .frame(maxWidth: .infinity, alignment: .leading)
                .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { height = $0 }
        }
        .scrollBounceBehavior(.basedOnSize)
        // Shows for a moment that there is more to scroll to.
        .scrollIndicatorsFlash(onAppear: true)
        .frame(height: min(max(height, 80), maxHeight))
    }
}

// MARK: - Helpers

extension View {
    /// The one main button on a screen: white text on the accent colour,
    /// darkened where that is needed for 4.5:1. The tint is set here and not
    /// for the whole window, as macOS also uses a window's tint for the text
    /// of ordinary buttons, where it was too pale (WCAG 2.2 SC 1.4.3).
    func prominentButton() -> some View { buttonStyle(.borderedProminent).tint(OUX.accentFill) }
}

/// Chris's choice (16 December 2026): wherever the interface names
/// LibreOffice, the name links to its download page. The text is localised
/// first; "LibreOffice" is a product name and is never translated, so the
/// link is added to every occurrence afterwards and the string keys do not
/// change. Links are underlined so they do not rely on colour alone
/// (WCAG 1.4.1), and VoiceOver reads them as links. Links inside text cannot
/// take keyboard focus, so Tools › Install LibreOffice and the separate Get
/// LibreOffice buttons give the same link from the keyboard (WCAG 2.1.1).
enum LibreOfficeLink {
    static func text(_ string: String) -> AttributedString {
        var result = AttributedString(string)
        var searchRange = result.startIndex..<result.endIndex
        while let found = result[searchRange].range(of: "LibreOffice") {
            result[found].link = OfficeConverter.downloadPage
            result[found].underlineStyle = .single
            searchRange = found.upperBound..<result.endIndex
        }
        return result
    }
}

func slideList(_ slides: [Int]) -> String {
    let sorted = Array(Set(slides.filter { $0 > 0 })).sorted()
    if sorted.isEmpty { return String(localized: "Whole presentation") }
    var ranges: [String] = []
    var start = sorted[0]
    var previous = sorted[0]
    for n in sorted.dropFirst() + [Int.max] {
        if n == previous + 1 { previous = n; continue }
        // Formatted, so the digits match the rest of the text (٣ in Arabic).
        ranges.append(start == previous ? start.formatted() : "\(start.formatted())–\(previous.formatted())")
        start = n
        previous = n
    }
    let list = ranges.joined(separator: ", ")
    return sorted.count == 1 ? String(localized: "Slide \(list)") : String(localized: "Slides \(list)")
}

// MARK: - Writing Tools

/// Apple's Writing Tools in the app's text boxes (alt text, titles, names).
/// Off unless the person turns them on in Settings, because Writing Tools can
/// send the text to Apple's servers or to ChatGPT. Writing Tools need macOS 15.
struct WritingToolsSetting: ViewModifier {
    @AppStorage(IntelligenceSettings.allowWritingToolsKey) private var allow = false

    func body(content: Content) -> some View {
        if #available(macOS 15.0, *) {
            content.writingToolsBehavior(allow ? .automatic : .disabled)
        } else {
            content
        }
    }
}

extension View {
    func writingToolsSetting() -> some View { modifier(WritingToolsSetting()) }
}
