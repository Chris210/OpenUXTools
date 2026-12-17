// SPDX-License-Identifier: GPL-3.0-or-later
// Liquid Glass for EverySlide on macOS 26 and later (macOS 27 included).
//
// Where glass goes follows Apple's Human Interface Guidelines (Materials,
// Liquid Glass): glass is for the controls and navigation that float above
// the content, never for the content itself. So the floating controls are
// glass (the pinned Back and Continue buttons, the slide navigator, the mode
// switch, the search field, the conversion status), while cards, lists and
// running text stay on solid backgrounds, where their contrast is fixed.
//
// Every glass effect here has a solid fallback:
// - macOS 14 and 15 have no Liquid Glass, so they draw the solid version.
// - Reduce Transparency: the solid version, never see-through.
// - Increase Contrast: glass gains a 3:1 edge, and prominent (accent) glass
//   buttons become solid accent buttons, so white text on them keeps 4.5:1.
// - Reduce Motion: glass does not morph or stretch; the window's
//   `respectsReduceMotion()` drops the animation, so changes happen at once.

import SwiftUI

/// Whether this Mac draws Liquid Glass (macOS 26 and later).
enum OUXGlassAvailability {
    static var isAvailable: Bool {
        if #available(macOS 26.0, *) { return true }
        return false
    }
}

// MARK: - Glass surface

private struct GlassSurface<S: InsettableShape>: ViewModifier {
    let shape: S
    let tint: Color?
    let interactive: Bool
    let solidFill: Color
    let solidEdge: Color?
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency
    @Environment(\.colorSchemeContrast) private var contrast

    func body(content: Content) -> some View {
        if #available(macOS 26.0, *) {
            if reduceTransparency {
                solid(content)
            } else {
                content
                    .glassEffect(glass, in: shape)
                    .overlay {
                        if contrast == .increased {
                            shape.strokeBorder(OUX.border, lineWidth: 1).allowsHitTesting(false)
                        }
                    }
            }
        } else {
            solid(content)
        }
    }

    private func solid(_ content: Content) -> some View {
        content
            .background(shape.fill(solidFill))
            .overlay(shape.strokeBorder(solidEdge.map { AnyShapeStyle($0) } ?? AnyShapeStyle(OUX.edge), lineWidth: 1).allowsHitTesting(false))
    }

    @available(macOS 26.0, *)
    private var glass: Glass {
        var glass = Glass.regular
        if let tint { glass = glass.tint(tint) }
        if interactive { glass = glass.interactive() }
        return glass
    }
}

extension View {
    /// Liquid Glass behind this view, in `shape`, on macOS 26 and later. Solid
    /// (`solidFill` with an edge) on earlier systems and with Reduce
    /// Transparency. `interactive` makes the glass respond to the pointer, as
    /// system glass controls do. Use only for controls that float above content.
    func ouxGlass<S: InsettableShape>(
        _ shape: S,
        tint: Color? = nil,
        interactive: Bool = false,
        solidFill: Color = OUX.surface,
        solidEdge: Color? = nil
    ) -> some View {
        modifier(GlassSurface(shape: shape, tint: tint, interactive: interactive, solidFill: solidFill, solidEdge: solidEdge))
    }
}

// MARK: - Glass group

/// Groups glass shapes so they blend and morph into each other as they move,
/// appear and disappear (GlassEffectContainer). A plain group before macOS 26.
struct OUXGlassGroup<Content: View>: View {
    var spacing: CGFloat? = nil
    @ViewBuilder var content: Content

    var body: some View {
        if #available(macOS 26.0, *) {
            GlassEffectContainer(spacing: spacing) { content }
        } else {
            content
        }
    }
}

// MARK: - Floating buttons

private struct FloatingButtonStyle: ViewModifier {
    let prominent: Bool
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency
    @Environment(\.colorSchemeContrast) private var contrast

    func body(content: Content) -> some View {
        if #available(macOS 26.0, *) {
            if prominent {
                if reduceTransparency || contrast == .increased {
                    content.buttonStyle(.borderedProminent)
                } else {
                    content.buttonStyle(.glassProminent)
                }
            } else if reduceTransparency {
                content.buttonStyle(.bordered)
            } else {
                content.buttonStyle(.glass)
            }
        } else if prominent {
            content.buttonStyle(.borderedProminent)
        } else {
            content.buttonStyle(.bordered)
        }
    }
}

extension View {
    /// A button that floats above the content: glass on macOS 26 and later,
    /// accent-tinted glass when `prominent`. Solid bordered buttons on earlier
    /// systems, with Reduce Transparency, and (prominent only) with Increase
    /// Contrast, so the button's text always keeps its contrast.
    func ouxFloatingButton(prominent: Bool = false) -> some View {
        modifier(FloatingButtonStyle(prominent: prominent))
    }
}

// MARK: - Scroll edges

private struct SoftScrollEdges: ViewModifier {
    let edges: Edge.Set
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency

    func body(content: Content) -> some View {
        if #available(macOS 26.0, *) {
            // Soft: content fades and blurs as it passes under the floating
            // toolbar and button bar. Hard with Reduce Transparency: an
            // opaque backing and a crisp line.
            content.scrollEdgeEffectStyle(reduceTransparency ? .hard : .soft, for: edges)
        } else {
            content
        }
    }
}

extension View {
    /// macOS 26 and later: content fades softly under floating glass bars at
    /// these edges; a hard, opaque edge with Reduce Transparency.
    func ouxScrollEdges(_ edges: Edge.Set) -> some View {
        modifier(SoftScrollEdges(edges: edges))
    }
}

// MARK: - Page transitions

/// How a new step arrives: a short slide in from the side it comes from,
/// with a fade and a slight blur that clears, as macOS 27's own pages do.
/// The page it replaces simply fades. With Reduce Motion the window's guard
/// drops the animation, so the new page appears at once.
private struct PageArrival: ViewModifier {
    let offset: CGFloat
    let blur: CGFloat
    let opacity: Double

    func body(content: Content) -> some View {
        content
            .offset(x: offset)
            .blur(radius: blur)
            .opacity(opacity)
    }
}

extension AnyTransition {
    /// A step page arriving. `forward` is true when moving on, false when going back.
    static func page(forward: Bool, layoutDirection: LayoutDirection) -> AnyTransition {
        let lead: CGFloat = layoutDirection == .rightToLeft ? -1 : 1
        let distance: CGFloat = 36 * lead * (forward ? 1 : -1)
        return .asymmetric(
            insertion: .modifier(
                active: PageArrival(offset: distance, blur: 6, opacity: 0),
                identity: PageArrival(offset: 0, blur: 0, opacity: 1)
            ),
            removal: .opacity
        )
    }
}

extension OUXMotion {
    /// A page or screen taking over from the last one.
    static let page = Animation.smooth(duration: 0.38)
}

// MARK: - Hover rows

/// A whole-row button inside a card that highlights under the pointer and
/// while pressed, inset with rounded corners that follow the card's own, as
/// rows in macOS 27's lists and System Settings do. The highlight is a 6%
/// (8% pressed) tint of the text colour, so it works in light and dark mode;
/// with Increase Contrast it gains an edge. It never carries meaning alone.
struct HoverRowStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        HoverRow(configuration: configuration)
    }

    private struct HoverRow: View {
        let configuration: ButtonStyleConfiguration
        @State private var hovering = false
        @Environment(\.isEnabled) private var isEnabled

        var body: some View {
            let shape = RoundedRectangle(cornerRadius: max(OUX.radiusLarge - 6, 6))
            configuration.label
                .background {
                    shape
                        .fill(Color.primary.opacity(configuration.isPressed ? 0.08 : hovering && isEnabled ? 0.06 : 0))
                        .padding(4)
                }
                .contrastOutline(InsetRoundedRect(radius: max(OUX.radiusLarge - 6, 6), inset: 4), when: hovering && isEnabled)
                .onHover { hovering = $0 }
                .animation(OUXMotion.handoff, value: hovering)
        }
    }
}

/// A rounded rectangle drawn a few points inside its frame.
private struct InsetRoundedRect: InsettableShape {
    let radius: CGFloat
    var inset: CGFloat

    func path(in rect: CGRect) -> Path {
        RoundedRectangle(cornerRadius: radius).path(in: rect.insetBy(dx: inset, dy: inset))
    }

    func inset(by amount: CGFloat) -> InsetRoundedRect {
        InsetRoundedRect(radius: radius, inset: inset + amount)
    }
}
