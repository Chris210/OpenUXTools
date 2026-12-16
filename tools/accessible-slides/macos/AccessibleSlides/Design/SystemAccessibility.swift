// SPDX-License-Identifier: GPL-3.0-or-later
// Follows the Mac's own accessibility settings (System Settings ›
// Accessibility › Display) inside the app's window. Every helper here leaves
// the default look exactly as it was: it only changes something when the
// person has turned the matching setting on.
//
// - Increase Contrast: card and panel edges use the 3:1 border colour, and
//   tinted highlights gain an outline (`OUX.edge`, `contrastOutline`).
// - Reduce Transparency: tints that are see-through over the sidebar's
//   material become solid colours (`OUXTint`), and the pinned button bar
//   gets a solid backing.
// - Differentiate Without Colour: states that colour alone told apart also
//   change shape (see the sidebar steps, the drop zone and links).
// - Reduce Motion: no SwiftUI animation runs anywhere in a window
//   (`respectsReduceMotion()`), on top of the checks at each animation.
//
// All of these environment values exist on macOS 10.15 or later, and the
// custom `ShapeStyle.resolve(in:)` on macOS 14, the app's deployment target,
// so nothing here needs an availability check.
//
// Bold Text and the system Text size: macOS has no Bold Text switch, and
// Apple does not give other apps the Accessibility › Display › Text size
// value. `ouxFont` still reads `legibilityWeight` in case Apple adds one.
// Text size is the app's own setting (Settings › Text size, 100% to 200%).

import AppKit
import SwiftUI

extension OUX {
    /// Card, panel and preview edges: the subtle separator normally, the
    /// 3:1 border colour when Increase Contrast is on.
    static let edge = OUXEdge()

    /// The sunken fill behind the sidebar's privacy box. The sidebar is a
    /// see-through material, so with Reduce Transparency on the fill is
    /// worked out as a solid colour instead.
    static let sidebarSunken = OUXTint(
        translucent: OUX.surfaceSunken,
        solid: Contrast.solid(.quaternarySystemFill)
    )

    /// The current step's highlight in the sidebar (the accent at 12%).
    static let stepHighlight = OUXTint(
        translucent: Color.accentColor.opacity(0.12),
        solid: Contrast.solid(.controlAccentColor, alpha: 0.12)
    )
}

/// A border colour that follows Increase Contrast.
struct OUXEdge: ShapeStyle {
    func resolve(in environment: EnvironmentValues) -> Color {
        environment.colorSchemeContrast == .increased ? OUX.border : OUX.borderSubtle
    }
}

/// A tint that is see-through by default and solid with Reduce
/// Transparency on. Both colours look the same over the window background,
/// so the only change is that nothing behind the window shows through.
struct OUXTint: ShapeStyle {
    let translucent: Color
    let solid: Color

    func resolve(in environment: EnvironmentValues) -> Color {
        environment.accessibilityReduceTransparency ? solid : translucent
    }
}

// MARK: - Increase Contrast

private struct ContrastOutline<S: InsettableShape>: ViewModifier {
    @Environment(\.colorSchemeContrast) private var contrast
    let shape: S
    let colour: Color
    let isActive: Bool

    func body(content: Content) -> some View {
        content.overlay {
            if isActive && contrast == .increased {
                shape.strokeBorder(colour, lineWidth: 1.5).allowsHitTesting(false)
            }
        }
    }
}

extension View {
    /// Draws an outline round a tinted shape, but only when Increase
    /// Contrast is on, so a pale highlight still has a clear edge.
    func contrastOutline<S: InsettableShape>(_ shape: S, colour: Color = OUX.border, when isActive: Bool = true) -> some View {
        modifier(ContrastOutline(shape: shape, colour: colour, isActive: isActive))
    }
}

// MARK: - Reduce Transparency

private struct SolidWithReduceTransparency: ViewModifier {
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency

    func body(content: Content) -> some View {
        content.background {
            if reduceTransparency {
                VStack(spacing: 0) {
                    Divider()
                    OUX.background
                }
                .ignoresSafeArea()
            }
        }
    }
}

extension View {
    /// Gives a bar a solid window-coloured backing and a top rule when
    /// Reduce Transparency is on. Without it, the system's own backing is used.
    func solidWithReduceTransparency() -> some View {
        modifier(SolidWithReduceTransparency())
    }
}

// MARK: - Reduce Motion

private struct ReduceMotionGuard: ViewModifier {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func body(content: Content) -> some View {
        // A safety net for every view in the window: with Reduce Motion on,
        // any animation (explicit withAnimation, an implicit .animation, or
        // a control's own, such as a disclosure triangle) is dropped, so
        // changes happen at once. Views that animate still check the
        // setting themselves; this catches anything added later.
        content.transaction { transaction in
            if reduceMotion {
                transaction.animation = nil
                transaction.disablesAnimations = true
            }
        }
    }
}

extension View {
    /// Turns off every SwiftUI animation below this view when Reduce Motion is on.
    func respectsReduceMotion() -> some View {
        modifier(ReduceMotionGuard())
    }
}

// MARK: - Bold Text

extension Font.Weight {
    /// One step heavier, for when the system asks for bold text.
    var bolder: Font.Weight {
        switch self {
        case .ultraLight: .light
        case .thin: .regular
        case .light: .medium
        case .regular, .medium: .semibold
        case .semibold: .bold
        case .bold: .heavy
        default: .black
        }
    }
}
