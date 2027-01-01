// SPDX-License-Identifier: GPL-3.0-or-later
// Shared interaction patterns for the Open UX Tools family, agreed with
// Chris on 17 December 2026. The written rules, and where each one applies,
// are in docs/interaction-patterns.md at the top of the repository.
//
// - Toggle squash: switches and checkboxes squash while pressed, then spring back.
// - Hold to confirm: press and hold to delete, or click to be asked first.
// - Pill glide: the selected pill in a segmented control glides to the new choice.
// - Skeleton handoff: a placeholder shaped like the content fades into it.
// - Button to progress: a button that starts work shows that work inside itself.
// - Origin-aware: anything that opens grows out of the control that opened it.
// - Search expand: a search button widens into a search field.
//
// Every pattern keeps to the Mac's accessibility settings:
// - Reduce Motion: nothing squashes, glides, pulses or spins; changes
//   happen at once (and `respectsReduceMotion()` drops any animation left).
// - Increase Contrast: control edges use the 3:1 border colour.
// - Reduce Transparency: nothing here is see-through.
// - Keyboard: every control can be reached with Tab (with Keyboard
//   navigation on) and used with Space or Return; it shows a focus ring.
// - VoiceOver: each control reads as what it is (switch, checkbox, button,
//   radio-style choice), with its state.

import AppKit
import SwiftUI

// MARK: - Motion

/// The few animations the family uses, so every tool moves the same way.
enum OUXMotion {
    /// Press feedback: quick, with a small bounce.
    static let press = Animation.spring(response: 0.22, dampingFraction: 0.6)
    /// Something moving from one place to another (a switch knob, a pill, a field widening).
    static let glide = Animation.spring(response: 0.32, dampingFraction: 0.82)
    /// Real content taking over from a placeholder or a label changing.
    static let handoff = Animation.easeInOut(duration: 0.25)
    /// How long to hold a delete button. Long enough not to happen by
    /// accident, short enough not to feel like a wait.
    static let holdDuration: TimeInterval = 1.2
}

/// The system's keyboard focus ring colour.
private let focusRing = Color(nsColor: .keyboardFocusIndicatorColor)

// MARK: - Toggle squash

/// Switches and checkboxes that squash while pressed (the knob or box
/// flattens and widens, as if pushed) and spring back when let go.
///
/// Built on a button so the press can be seen, with a real Toggle given to
/// VoiceOver in its place, so it still reads as a switch or checkbox, on or off.
struct SquashToggleStyle: ToggleStyle {
    enum Kind { case switchControl, checkbox }
    var kind: Kind
    /// Hide the visible label (the toggle still has one for VoiceOver).
    var labelHidden = false

    func makeBody(configuration: Configuration) -> some View {
        SquashToggle(configuration: configuration, kind: kind, labelHidden: labelHidden)
    }
}

extension ToggleStyle where Self == SquashToggleStyle {
    /// A switch, label on the leading edge and switch on the trailing edge.
    static func squashSwitch(labelHidden: Bool = false) -> SquashToggleStyle {
        SquashToggleStyle(kind: .switchControl, labelHidden: labelHidden)
    }

    /// A checkbox, box first, then the label.
    static var squashCheckbox: SquashToggleStyle { SquashToggleStyle(kind: .checkbox) }
}

private struct SquashToggle: View {
    let configuration: ToggleStyleConfiguration
    let kind: SquashToggleStyle.Kind
    let labelHidden: Bool
    @FocusState private var focused: Bool

    var body: some View {
        Button {
            configuration.isOn.toggle()
        } label: {
            configuration.label
        }
        .buttonStyle(SquashControlStyle(kind: kind, isOn: configuration.isOn, labelHidden: labelHidden, isFocused: focused))
        .focused($focused)
        // The style draws its own ring round the switch or box only.
        .focusEffectDisabled()
        .accessibilityRepresentation {
            if kind == .checkbox {
                Toggle(isOn: configuration.$isOn) { configuration.label }.toggleStyle(.checkbox)
            } else {
                Toggle(isOn: configuration.$isOn) { configuration.label }.toggleStyle(.switch)
            }
        }
    }
}

private struct SquashControlStyle: ButtonStyle {
    let kind: SquashToggleStyle.Kind
    let isOn: Bool
    let labelHidden: Bool
    let isFocused: Bool

    func makeBody(configuration: Configuration) -> some View {
        SquashControlBody(kind: kind, isOn: isOn, isPressed: configuration.isPressed, labelHidden: labelHidden, isFocused: isFocused, label: configuration.label)
    }
}

private struct SquashControlBody: View {
    let kind: SquashToggleStyle.Kind
    let isOn: Bool
    let isPressed: Bool
    let labelHidden: Bool
    let isFocused: Bool
    let label: ButtonStyleConfiguration.Label
    @Environment(\.isEnabled) private var isEnabled

    var body: some View {
        Group {
            switch kind {
            case .switchControl:
                HStack(spacing: OUX.space3) {
                    if !labelHidden {
                        label.fixedSize(horizontal: false, vertical: true)
                        Spacer(minLength: OUX.space3)
                    }
                    SquashSwitch(isOn: isOn, isPressed: isPressed, isFocused: isFocused)
                }
            case .checkbox:
                HStack(alignment: .firstTextBaseline, spacing: OUX.space2) {
                    SquashCheckbox(isOn: isOn, isPressed: isPressed, isFocused: isFocused)
                    if !labelHidden {
                        label.fixedSize(horizontal: false, vertical: true)
                    }
                }
            }
        }
        .foregroundStyle(isEnabled ? OUX.text : OUX.textMuted)
        .contentShape(Rectangle())
    }
}

/// A switch the size of the macOS one. The knob stretches along the track
/// while pressed and glides to the other end when it changes.
private struct SquashSwitch: View {
    let isOn: Bool
    let isPressed: Bool
    let isFocused: Bool
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency

    private let width: CGFloat = 38
    private let height: CGFloat = 22
    private let inset: CGFloat = 2

    var body: some View {
        let knob = height - inset * 2
        let squash = isPressed && !reduceMotion
        // macOS 26 and later: while pressed, the knob swells past the track
        // into a clear glass lens, as the system's own Liquid Glass switches
        // do, then settles back into a solid white knob. Earlier systems and
        // Reduce Transparency keep the flat squash.
        let lens = squash && !reduceTransparency && OUXGlassAvailability.isAvailable
        let shadow = isOn ? OUX.accentShadow : Color.black
        ZStack(alignment: isOn ? .trailing : .leading) {
            // Off: a pale track with a 3:1 edge (WCAG 1.4.11). On: the
            // accent colour. The knob's side says the state without colour.
            Capsule().fill(isOn ? AnyShapeStyle(OUX.accentFill) : AnyShapeStyle(OUX.surfaceSunken))
            if !isOn { Capsule().strokeBorder(OUX.border, lineWidth: 1) }
            Capsule()
                .fill(Color.white.opacity(lens ? 0.3 : 1))
                .overlay(Capsule().strokeBorder(shadow.opacity(0.12), lineWidth: 0.5))
                .modifier(KnobLens(active: lens))
                .shadow(color: shadow.opacity(isOn ? 0.45 : 0.25), radius: lens ? 3 : 1, y: lens ? 1.5 : 0.5)
                .frame(
                    width: knob + (lens ? 12 : squash ? 6 : 0),
                    height: knob + (lens ? 6 : squash ? -2 : 0)
                )
                .padding(lens ? inset - 3 : inset)
        }
        .frame(width: width, height: height)
        .overlay {
            if isFocused {
                Capsule().strokeBorder(focusRing, lineWidth: 3).padding(-3.5)
            }
        }
        .modifier(FadedWhenDisabled())
        // Drawn 22 pt tall, as macOS does, but 24 pt to click (SC 2.5.8).
        .frame(minHeight: 24)
        .animation(reduceMotion ? nil : OUXMotion.glide, value: isOn)
        .animation(reduceMotion ? nil : OUXMotion.press, value: isPressed)
    }
}

/// Fades a control that can't be used as one picture. Without the group, each
/// part fades by itself and the track shows through the knob. The group is
/// left out of a working control, as Liquid Glass can't see past one.
private struct FadedWhenDisabled: ViewModifier {
    @Environment(\.isEnabled) private var isEnabled

    func body(content: Content) -> some View {
        if isEnabled { content } else { content.compositingGroup().opacity(0.45) }
    }
}

/// Turns the pressed switch knob into a clear Liquid Glass lens (macOS 26+).
private struct KnobLens: ViewModifier {
    let active: Bool

    func body(content: Content) -> some View {
        if #available(macOS 26.0, *) {
            // .identity keeps the same view when not pressed, so the knob
            // grows into the lens instead of being swapped for it.
            content.glassEffect(active ? .clear.interactive() : .identity, in: Capsule())
        } else {
            content
        }
    }
}

/// A checkbox that flattens and widens while pressed. It grows with the
/// app's text size and sits on the first line of its label.
private struct SquashCheckbox: View {
    let isOn: Bool
    let isPressed: Bool
    let isFocused: Bool
    @Environment(\.ouxTextScale) private var scale
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let size = 16 * scale
        let squash = isPressed && !reduceMotion
        RoundedRectangle(cornerRadius: 4)
            .fill(isOn ? AnyShapeStyle(OUX.accentFill) : AnyShapeStyle(OUX.surface))
            .overlay {
                if isOn {
                    Image(systemName: "checkmark")
                        .font(.system(size: size * 0.62, weight: .bold))
                        .foregroundStyle(Color.white)
                } else {
                    RoundedRectangle(cornerRadius: 4).strokeBorder(OUX.border, lineWidth: 1)
                }
            }
            .frame(width: size, height: size)
            .scaleEffect(x: squash ? 1.14 : 1, y: squash ? 0.84 : 1)
            .overlay {
                if isFocused {
                    RoundedRectangle(cornerRadius: 6).strokeBorder(focusRing, lineWidth: 3).padding(-3.5)
                }
            }
            .modifier(FadedWhenDisabled())
            .animation(reduceMotion ? nil : OUXMotion.press, value: isPressed)
            // Sits on the baseline of the label's first line, as a Mac checkbox does.
            .alignmentGuide(.firstTextBaseline) { [scale] d in d[.bottom] - 2 * scale }
    }
}

private struct SquashOnChange<Value: Equatable>: ViewModifier {
    let value: Value
    @State private var squashed = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func body(content: Content) -> some View {
        content
            .scaleEffect(x: squashed ? 1.05 : 1, y: squashed ? 0.92 : 1)
            .onChange(of: value) {
                guard !reduceMotion else { return }
                withAnimation(.easeOut(duration: 0.08)) {
                    squashed = true
                } completion: {
                    withAnimation(OUXMotion.press) { squashed = false }
                }
            }
    }
}

extension View {
    /// For toggles drawn as buttons (such as Mark as Checked): a short squash
    /// when the value changes, by click, keyboard or VoiceOver alike.
    func squashOnChange<Value: Equatable>(of value: Value) -> some View {
        modifier(SquashOnChange(value: value))
    }
}

// MARK: - Hold to confirm

/// A delete button that works when pressed and held. A fill runs across it
/// while held. A click, or letting go early, asks in the usual confirmation
/// dialogue instead, as do the keyboard and VoiceOver, because holding is
/// hard for some people (WCAG 2.1.1, 2.5.1).
struct HoldToConfirmButton: View {
    /// The button's words, already localised, such as "Remove Profile".
    let title: String
    /// The confirmation dialogue's title.
    let confirmTitle: String
    let action: () -> Void

    @State private var pressStart: Date?
    @State private var confirming = false
    @FocusState private var focused: Bool
    @Environment(\.colorSchemeContrast) private var contrast
    @Environment(\.isEnabled) private var isEnabled

    var body: some View {
        WrapRow {
            TimelineView(.animation(minimumInterval: 1.0 / 60, paused: pressStart == nil)) { context in
                face(progress: progress(at: context.date))
            }
            .contentShape(RoundedRectangle(cornerRadius: 6))
            .onLongPressGesture(minimumDuration: OUXMotion.holdDuration, maximumDistance: 24) {
                complete()
            } onPressingChanged: { pressing in
                // `complete` has cleared the start, or runs next and closes this.
                if !pressing, pressStart != nil { confirming = true }
                pressStart = pressing ? Date() : nil
            }
            .focusable(isEnabled)
            .focused($focused)
            .focusEffectDisabled()
            .onKeyPress(.space) { confirming = true; return .handled }
            .onKeyPress(.return) { confirming = true; return .handled }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(title)
            .accessibilityAddTraits(.isButton)
            .accessibilityHint(Text("Asks you to confirm first."))
            .accessibilityAction { confirming = true }
            .help(Text("Click, or press and hold, to remove."))

            Text("Click, or press and hold, to remove.")
                .noteStyle()
                .accessibilityHidden(true)
        }
        .confirmationDialog(confirmTitle, isPresented: $confirming, titleVisibility: .visible) {
            Button(title, role: .destructive, action: action)
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("This can’t be undone.")
        }
    }

    private func progress(at date: Date) -> CGFloat {
        guard let pressStart else { return 0 }
        return CGFloat(min(1, date.timeIntervalSince(pressStart) / OUXMotion.holdDuration))
    }

    private func face(progress: CGFloat) -> some View {
        Text(title)
            .foregroundStyle(isEnabled ? OUX.danger : OUX.textMuted)
            .padding(.horizontal, OUX.space3)
            .frame(minHeight: 28)
            // The fill is a progress bar, not movement across the screen, so
            // it runs with Reduce Motion on too: it is the only sign of how
            // long is left.
            .background(alignment: .leading) {
                GeometryReader { geometry in
                    Rectangle()
                        .fill(OUX.danger.opacity(0.2))
                        .frame(width: geometry.size.width * progress)
                }
            }
            .background(OUX.surface)
            .clipShape(RoundedRectangle(cornerRadius: 6))
            .overlay(
                RoundedRectangle(cornerRadius: 6)
                    .strokeBorder(contrast == .increased ? OUX.danger : OUX.border, lineWidth: 1)
            )
            .overlay {
                if focused {
                    RoundedRectangle(cornerRadius: 8).strokeBorder(focusRing, lineWidth: 3).padding(-3.5)
                }
            }
    }

    private func complete() {
        pressStart = nil
        confirming = false
        // A firm tick on a Force Touch trackpad says it is done.
        NSHapticFeedbackManager.defaultPerformer.perform(.levelChange, performanceTime: .now)
        action()
    }
}

// MARK: - Tap pill glide

/// A segmented control whose selected pill glides to the choice clicked.
/// Arrow keys move the choice when it has keyboard focus; VoiceOver reads
/// each choice as a button, with the chosen one marked as selected.
/// Where the choices do not fit side by side (longer languages, larger text,
/// a narrow window) they stack, and long names wrap.
struct PillPicker<Value: Hashable>: View {
    struct Option: Identifiable {
        let value: Value
        let title: String
        var id: Value { value }
    }

    /// What the choice is about, for VoiceOver (already localised).
    let label: String
    @Binding var selection: Value
    let options: [Option]
    /// In the window's toolbar. On macOS 26 and later the toolbar already
    /// gives the control its glass capsule, so it draws no track of its own.
    var inToolbar = false

    @Namespace private var namespace
    /// The pill stretches along its path while it glides, then settles, like
    /// a drop of liquid (Liquid Glass). Off with Reduce Motion.
    @State private var stretching = false
    @FocusState private var focused: Value?
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.colorSchemeContrast) private var contrast
    @Environment(\.layoutDirection) private var layoutDirection

    var body: some View {
        Group {
            if inToolbar {
                row
            } else {
                ViewThatFits(in: .horizontal) {
                    row
                    column
                }
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label)
    }

    private var row: some View {
        HStack(spacing: 2) {
            ForEach(options) { option in segment(option) }
        }
        .padding(3)
        .modifier(PillTrack(shape: AnyInsettableShape(Capsule()), inToolbar: inToolbar))
        .fixedSize()
    }

    private var column: some View {
        VStack(spacing: 2) {
            ForEach(options) { option in segment(option, stacked: true) }
        }
        .padding(3)
        .modifier(PillTrack(shape: AnyInsettableShape(RoundedRectangle(cornerRadius: 18)), inToolbar: false))
    }

    private func segment(_ option: Option, stacked: Bool = false) -> some View {
        let isSelected = option.value == selection
        return Button {
            choose(option.value)
        } label: {
            // The bold copy, hidden, keeps each segment the same width
            // whether it is chosen or not, so nothing shifts as the pill moves.
            Text(option.title)
                .ouxFont(.body, weight: .semibold)
                .hidden()
                .overlay {
                    Text(option.title)
                        .ouxFont(.body, weight: isSelected ? .semibold : .regular)
                        .foregroundStyle(isSelected ? Color.white : OUX.text)
                }
                .lineLimit(stacked ? nil : 1)
                .multilineTextAlignment(.center)
                .padding(.horizontal, OUX.space4)
                .padding(.vertical, stacked ? OUX.space1 : 0)
                .frame(maxWidth: stacked ? .infinity : nil, minHeight: 30)
                .background {
                    if isSelected {
                        Capsule()
                            .fill(OUX.accentFill)
                            .overlay {
                                if contrast == .increased {
                                    Capsule().strokeBorder(OUX.text, lineWidth: 1)
                                }
                            }
                            .matchedGeometryEffect(id: "pill", in: namespace)
                            .scaleEffect(x: stretching ? 1.06 : 1, y: stretching ? 0.95 : 1)
                    }
                }
                .overlay {
                    if focused == option.value {
                        Capsule().strokeBorder(focusRing, lineWidth: 3)
                    }
                }
                .contentShape(Capsule())
        }
        .buttonStyle(.plain)
        .focused($focused, equals: option.value)
        .focusEffectDisabled()
        .onKeyPress(.leftArrow) { move(layoutDirection == .rightToLeft ? 1 : -1); return .handled }
        .onKeyPress(.rightArrow) { move(layoutDirection == .rightToLeft ? -1 : 1); return .handled }
        .onKeyPress(.upArrow) { guard stacked else { return .ignored }; move(-1); return .handled }
        .onKeyPress(.downArrow) { guard stacked else { return .ignored }; move(1); return .handled }
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }

    private func choose(_ value: Value) {
        guard value != selection else { return }
        withAnimation(reduceMotion ? nil : OUXMotion.glide) { selection = value }
        guard !reduceMotion else { return }
        withAnimation(.easeOut(duration: 0.12)) {
            stretching = true
        } completion: {
            withAnimation(OUXMotion.glide) { stretching = false }
        }
    }

    private func move(_ step: Int) {
        guard let index = options.firstIndex(where: { $0.value == selection }) else { return }
        let next = min(max(index + step, 0), options.count - 1)
        choose(options[next].value)
        focused = options[next].value
    }
}

/// The track behind the pills. macOS 26 and later: Liquid Glass, or nothing
/// in the toolbar (the toolbar's own glass holds it). Earlier systems and
/// Reduce Transparency: the solid sunken track.
private struct PillTrack: ViewModifier {
    let shape: AnyInsettableShape
    let inToolbar: Bool

    func body(content: Content) -> some View {
        if inToolbar && OUXGlassAvailability.isAvailable {
            content
        } else {
            content.ouxGlass(shape, interactive: true, solidFill: OUX.surfaceSunken)
        }
    }
}

/// A capsule for a row of pills, a rounded rectangle for a stack of them.
private struct AnyInsettableShape: InsettableShape {
    private let draw: @Sendable (CGRect) -> Path
    private var amount: CGFloat = 0

    init<S: InsettableShape>(_ shape: S) { draw = { shape.path(in: $0) } }

    func path(in rect: CGRect) -> Path { draw(rect.insetBy(dx: amount, dy: amount)) }

    func inset(by amount: CGFloat) -> AnyInsettableShape {
        var copy = self
        copy.amount += amount
        return copy
    }
}

// MARK: - Skeleton handoff

/// Shows a placeholder shaped like the content while it loads, then fades
/// the content in over it. With Reduce Motion the swap happens at once and
/// the placeholder does not pulse.
struct SkeletonHandoff<Content: View, Placeholder: View>: View {
    let isLoading: Bool
    /// Read by VoiceOver while loading (already localised).
    let loadingLabel: String
    @ViewBuilder var content: Content
    @ViewBuilder var placeholder: Placeholder
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        ZStack {
            if isLoading {
                placeholder
                    .skeletonPulse()
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel(loadingLabel)
                    .transition(.opacity)
            } else {
                content.transition(.opacity)
            }
        }
        .animation(reduceMotion ? nil : OUXMotion.handoff, value: isLoading)
    }
}

/// One grey bar of a placeholder.
struct SkeletonBar: View {
    var width: CGFloat? = nil
    var height: CGFloat = 12

    var body: some View {
        RoundedRectangle(cornerRadius: height / 2)
            .fill(Color(nsColor: .tertiarySystemFill))
            .frame(width: width, height: height)
            .frame(maxWidth: width == nil ? .infinity : nil, alignment: .leading)
    }
}

/// A placeholder row: a title bar and two lines, like a change or issue row.
struct SkeletonRow: View {
    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space2) {
            SkeletonBar(width: 220, height: 16)
            SkeletonBar()
            SkeletonBar(width: 320)
        }
        .padding(.horizontal, OUX.space5)
        .padding(.vertical, OUX.space4)
    }
}

/// A placeholder slide: a title and a few lines of text.
struct SlideSkeleton: View {
    var body: some View {
        GeometryReader { geometry in
            let w = geometry.size.width
            VStack(alignment: .leading, spacing: max(8, w * 0.03)) {
                SkeletonBar(width: w * 0.55, height: max(14, w * 0.05))
                Spacer().frame(height: w * 0.02)
                SkeletonBar(width: w * 0.8, height: max(8, w * 0.025))
                SkeletonBar(width: w * 0.72, height: max(8, w * 0.025))
                SkeletonBar(width: w * 0.76, height: max(8, w * 0.025))
                Spacer(minLength: 0)
            }
            .padding(w * 0.07)
        }
        .background(OUX.surface)
    }
}

private struct Pulse: ViewModifier {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    @ViewBuilder
    func body(content: Content) -> some View {
        if reduceMotion {
            content
        } else {
            // Every bar pulses in step, from the same clock: a slow, gentle
            // change of strength, not movement.
            TimelineView(.animation(minimumInterval: 1.0 / 30)) { context in
                let t = context.date.timeIntervalSinceReferenceDate
                content.opacity(0.65 + 0.35 * (0.5 + 0.5 * cos(t * .pi)))
            }
        }
    }
}

extension View {
    /// A slow pulse for placeholders, so they read as loading. Off with Reduce Motion.
    func skeletonPulse() -> some View { modifier(Pulse()) }
}

// MARK: - Button to progress

/// A button label that becomes a progress label while the work it started
/// runs: a small spinner and words such as "Exporting…". It keeps the same
/// width, so the button does not jump. With Reduce Motion the spinner is an
/// hourglass that does not move.
struct WorkingLabel: View {
    let title: String
    let workingTitle: String
    let isWorking: Bool
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        ZStack {
            Text(title).controlText().opacity(isWorking ? 0 : 1)
            HStack(spacing: OUX.space2) {
                Group {
                    if isWorking { Spinner() } else { Color.clear }
                }
                .frame(width: 13, height: 13)
                Text(workingTitle).controlText()
            }
            .opacity(isWorking ? 1 : 0)
        }
        .animation(reduceMotion ? nil : OUXMotion.handoff, value: isWorking)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(isWorking ? workingTitle : title)
    }
}

private struct Spinner: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        if reduceMotion {
            Image(systemName: "hourglass").imageScale(.small)
        } else {
            TimelineView(.animation) { context in
                let turn = context.date.timeIntervalSinceReferenceDate.truncatingRemainder(dividingBy: 0.9) / 0.9
                Circle()
                    .trim(from: 0, to: 0.72)
                    .stroke(.foreground, style: StrokeStyle(lineWidth: 2, lineCap: .round))
                    .rotationEffect(.degrees(turn * 360))
            }
        }
    }
}

// MARK: - Origin-aware

extension AnyTransition {
    /// Grows out of (and shrinks back into) the control that opened it, from
    /// the given anchor, instead of appearing from nowhere. With Reduce
    /// Motion the window's guard drops the movement, so it just appears.
    static func originAware(_ anchor: UnitPoint) -> AnyTransition {
        .scale(scale: 0.9, anchor: anchor).combined(with: .opacity)
    }
}

// MARK: - Search expand

/// A search button that widens into a search field from where it sits.
/// ⌘F opens it and puts the cursor in it; Esc clears it and closes it.
struct ExpandingSearchField: View {
    @Binding var text: String
    /// The field's placeholder and accessible name (already localised).
    let prompt: String
    @State private var expanded = false
    @FocusState private var fieldFocused: Bool
    @FocusState private var buttonFocused: Bool
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.ouxTextScale) private var scale

    var body: some View {
        HStack(spacing: OUX.space1) {
            Button(action: toggle) {
                Image(systemName: "magnifyingglass")
                    .foregroundStyle(OUX.textMuted)
                    .frame(width: 28, height: 28)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .focused($buttonFocused)
            .accessibilityLabel(Text("Search"))
            .help(Text("Search (⌘F)"))

            if expanded {
                TextField(prompt, text: $text)
                    .textFieldStyle(.plain)
                    .ouxFont(.body)
                    .focused($fieldFocused)
                    .frame(width: 220 * min(scale, 1.5))
                    .onExitCommand(perform: close)
                    .transition(.originAware(.leading))
                if !text.isEmpty {
                    Button {
                        text = ""
                        fieldFocused = true
                    } label: {
                        Image(systemName: "xmark.circle.fill").foregroundStyle(OUX.textMuted)
                            // At least 24 by 24 pt to click (WCAG 2.2 SC 2.5.8).
                            .frame(width: 24, height: 24)
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(Text("Clear search"))
                    .help(Text("Clear search"))
                }
            }
        }
        .padding(.leading, 2)
        .padding(.trailing, expanded ? OUX.space2 : 2)
        .frame(minHeight: 32)
        // A floating control, so Liquid Glass on macOS 26 and later. Solid
        // with a 3:1 control edge (WCAG 1.4.11) before that and with Reduce
        // Transparency; glass gains the same edge with Increase Contrast.
        .ouxGlass(Capsule(), interactive: true, solidFill: OUX.surface, solidEdge: OUX.border)
        .overlay {
            if fieldFocused || buttonFocused {
                Capsule().strokeBorder(focusRing, lineWidth: 3).padding(-3)
            }
        }
        .animation(reduceMotion ? nil : OUXMotion.glide, value: expanded)
        // Edit › Find…, which has the shortcut (⌘F).
        .focusedSceneValue(\.find, toggle)
    }

    private func toggle() {
        if expanded {
            if text.isEmpty { close() } else { fieldFocused = true }
        } else {
            expanded = true
            // The field exists from the next update, so focus it then.
            Task { @MainActor in fieldFocused = true }
        }
    }

    private func close() {
        text = ""
        expanded = false
        buttonFocused = true
    }
}
