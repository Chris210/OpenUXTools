// SPDX-License-Identifier: GPL-3.0-or-later
// Open UX Tools design tokens for SwiftUI. Spacing, shape and type mirror
// packages/common/src/tokens.css so the Mac app matches the rest of the
// family. Colour does not: on the Mac every colour token maps to a macOS
// system colour (Apple's Human Interface Guidelines win here), so the app
// follows light and dark mode, the user's accent colour, Increase Contrast
// and Reduce Transparency automatically. A system colour is used unchanged
// wherever it already meets WCAG 2.2 AA; where it does not, it is moved
// towards black or white only as far as needed (see `Contrast` below).

import AppKit
import CoreText
import SwiftUI

enum OUX {
    // MARK: Colour (macOS system colours)

    /// Page background: the standard window background.
    static let background = Color(nsColor: .windowBackgroundColor)
    /// Cards and panels: the standard content background.
    static let surface = Color(nsColor: .controlBackgroundColor)
    /// Callouts and grouped boxes: the system fill used by grouped content.
    static let surfaceSunken = Color(nsColor: .quaternarySystemFill)
    static let text = Color(nsColor: .labelColor)
    /// Secondary label, kept at 4.5:1 or more on every app background.
    static let textMuted = Contrast.readable(.secondaryLabelColor)
    /// Borders that identify a control (WCAG 1.4.11 asks for 3:1).
    static let border = Contrast.readable(.tertiaryLabelColor, ratio: 3)
    /// Decorative dividers and card edges.
    static let borderSubtle = Color(nsColor: .separatorColor)
    /// The user's accent colour for text and icons, at 4.5:1 or more.
    static let accentText = Contrast.readable(.controlAccentColor)
    /// The user's accent colour as a fill behind white text, at 5:1 or more.
    static let accentFill = Contrast.fillBehindWhite(.controlAccentColor)
    /// A shadow on `accentFill`: a deep shade of the same colour, as black
    /// looks grey and dirty on a colour.
    static let accentShadow = Contrast.fillBehindWhite(.controlAccentColor, ratio: 14)
    /// The outline on a slide, inside a white ring. Two colours 9:1 apart
    /// always leave one of them 3:1 against any solid colour (W3C technique C40).
    static let markLine = Contrast.fillBehindWhite(.controlAccentColor, ratio: 9)
    static let success = Contrast.readable(.systemGreen)
    static let successFill = Contrast.fillBehindWhite(.systemGreen)
    static let warning = Contrast.readable(.systemOrange)
    static let danger = Contrast.readable(.systemRed)
    /// Pale backgrounds for notes: information, something to check, good news.
    /// Solid, so they look the same on a card and on the page.
    static let accentTint = Contrast.solid(.controlAccentColor, alpha: 0.10)
    static let warningTint = Contrast.solid(.systemOrange, alpha: 0.10)
    static let successTint = Contrast.solid(.systemGreen, alpha: 0.12)
    /// The logo tile and current-step number when the window is not in use.
    static let inactiveFill = Contrast.fillBehindWhite(.systemGray)
    /// The current-step highlight when the window is not in use: the
    /// system's own colour for a selection in an inactive window.
    static let inactiveHighlight = Color(nsColor: .unemphasizedSelectedContentBackgroundColor)

    // MARK: Spacing (4 pt base)

    static let space1: CGFloat = 4
    static let space2: CGFloat = 8
    static let space3: CGFloat = 12
    static let space4: CGFloat = 16
    static let space5: CGFloat = 24
    static let space6: CGFloat = 32
    static let space7: CGFloat = 48

    // MARK: Shape and interaction

    // macOS 26 and later draw rounder windows, controls and grouped boxes
    // (Liquid Glass), so the app's corners follow them there; earlier
    // systems keep the old, tighter corners so nothing looks out of place.
    static let radiusSmall: CGFloat = 4
    static var radiusMedium: CGFloat { if #available(macOS 26.0, *) { 12 } else { 8 } }
    static var radiusLarge: CGFloat { if #available(macOS 26.0, *) { 18 } else { 12 } }
    /// Controls are at least 44 × 44 pt (WCAG 2.2 SC 2.5.8 asks for 24 × 24).
    static let targetMinimum: CGFloat = 44
    /// About 60–70 characters at body size (BDA, 2023).
    static let measure: CGFloat = 680

    // MARK: Typography

    static let fontFamily = "Atkinson Hyperlegible Next"

    /// Registers the bundled fonts for this app only: Atkinson Hyperlegible
    /// Next, and OpenDyslexic for the example slide in setup.
    static func registerFonts() {
        let atkinson = Bundle.main.url(forResource: "AtkinsonHyperlegibleNext-Variable", withExtension: "ttf")
        for url in [atkinson].compactMap({ $0 }) + (Bundle.main.urls(forResourcesWithExtension: "otf", subdirectory: nil) ?? []) {
            _ = CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
        }
    }
}

// MARK: - Contrast

/// Keeps system colours at WCAG 2.2 AA contrast. Each colour is worked out
/// again whenever the appearance changes (light, dark, Increase Contrast),
/// so it always starts from the system colour the user would see.
enum Contrast {
    struct RGB { var r: CGFloat; var g: CGFloat; var b: CGFloat }

    /// A system colour for text or icons. It is returned unchanged when it
    /// reaches `ratio` on every background the app draws text on; otherwise
    /// it is mixed towards black (light mode) or white (dark mode) just
    /// far enough to reach it.
    static func readable(_ base: NSColor, ratio: CGFloat = 4.5) -> Color {
        Color(nsColor: NSColor(name: nil) { appearance in
            var result = base
            appearance.performAsCurrentDrawingAppearance {
                let backgrounds = pageBackgrounds()
                guard let window = backgrounds.first, let colour = rgb(base, over: window) else { return }
                if backgrounds.allSatisfy({ contrast(colour, $0) >= ratio }) { return }
                let target = isDark(appearance) ? RGB(r: 1, g: 1, b: 1) : RGB(r: 0, g: 0, b: 0)
                result = nsColor(adjust(colour, towards: target, until: { c in backgrounds.allSatisfy { contrast(c, $0) >= ratio } }))
            }
            return result
        })
    }

    /// A system colour used as a fill behind white text or symbols. It is
    /// returned unchanged when white on it reaches `ratio`; otherwise it is
    /// darkened just far enough. The usual 5:1 is above the 4.5:1 WCAG asks for,
    /// because Liquid Glass lightens the main button's fill a little.
    static func fillBehindWhite(_ base: NSColor, ratio: CGFloat = 5) -> Color {
        Color(nsColor: NSColor(name: nil) { appearance in
            var result = base
            appearance.performAsCurrentDrawingAppearance {
                let white = RGB(r: 1, g: 1, b: 1)
                guard let colour = rgb(base, over: white) else { return }
                if contrast(colour, white) >= ratio { return }
                result = nsColor(adjust(colour, towards: RGB(r: 0, g: 0, b: 0), until: { contrast($0, white) >= ratio }))
            }
            return result
        })
    }

    /// The solid colour a translucent tint gives over the window background:
    /// `base` at `alpha`, laid over the window background and made opaque.
    /// Used when Reduce Transparency is on, so a tint looks the same but
    /// nothing behind the window shows through it.
    static func solid(_ base: NSColor, alpha: CGFloat = 1) -> Color {
        Color(nsColor: NSColor(name: nil) { appearance in
            var result = base
            appearance.performAsCurrentDrawingAppearance {
                guard let window = rgb(.windowBackgroundColor, over: RGB(r: 1, g: 1, b: 1)),
                      let srgb = base.usingColorSpace(.sRGB),
                      let mixed = rgb(srgb.withAlphaComponent(srgb.alphaComponent * alpha), over: window)
                else { return }
                result = nsColor(mixed)
            }
            return result
        })
    }

    /// The opaque backgrounds text sits on, window background first.
    private static func pageBackgrounds() -> [RGB] {
        guard let window = rgb(.windowBackgroundColor, over: RGB(r: 1, g: 1, b: 1)) else { return [] }
        return [
            window,
            rgb(.controlBackgroundColor, over: window),
            rgb(.quaternarySystemFill, over: window),
            rgb(.unemphasizedSelectedContentBackgroundColor, over: window),
            // The current-step highlight in the sidebar.
            rgb(.controlAccentColor.withAlphaComponent(0.12), over: window),
        ].compactMap { $0 }
    }

    private static func isDark(_ appearance: NSAppearance) -> Bool {
        let match = appearance.bestMatch(from: [.aqua, .darkAqua, .accessibilityHighContrastAqua, .accessibilityHighContrastDarkAqua])
        return match == .darkAqua || match == .accessibilityHighContrastDarkAqua
    }

    private static func rgb(_ colour: NSColor, over background: RGB) -> RGB? {
        guard let c = colour.usingColorSpace(.sRGB) else { return nil }
        let a = c.alphaComponent
        return RGB(
            r: c.redComponent * a + background.r * (1 - a),
            g: c.greenComponent * a + background.g * (1 - a),
            b: c.blueComponent * a + background.b * (1 - a)
        )
    }

    private static func adjust(_ colour: RGB, towards target: RGB, until passes: (RGB) -> Bool) -> RGB {
        var t: CGFloat = 0
        var mixed = colour
        while t < 1, !passes(mixed) {
            t = min(1, t + 0.02)
            mixed = RGB(
                r: colour.r + (target.r - colour.r) * t,
                g: colour.g + (target.g - colour.g) * t,
                b: colour.b + (target.b - colour.b) * t
            )
        }
        return mixed
    }

    private static func nsColor(_ c: RGB) -> NSColor {
        NSColor(srgbRed: c.r, green: c.g, blue: c.b, alpha: 1)
    }

    /// WCAG 2.2 relative luminance.
    static func luminance(_ c: RGB) -> CGFloat {
        func channel(_ v: CGFloat) -> CGFloat { v <= 0.04045 ? v / 12.92 : pow((v + 0.055) / 1.055, 2.4) }
        return 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b)
    }

    /// WCAG 2.2 contrast ratio, 1 to 21.
    static func contrast(_ a: RGB, _ b: RGB) -> CGFloat {
        let la = luminance(a), lb = luminance(b)
        return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)
    }
}

// MARK: - Text styles

/// Text styles from the shared tokens (sizes in points at 100% text size).
enum TextStyle {
    case display, title, heading, bodyLarge, body, small, label

    var size: CGFloat {
        switch self {
        case .display: 36
        case .title: 28
        case .heading: 22
        case .bodyLarge: 18
        case .body: 16
        case .small: 14
        case .label: 16
        }
    }

    var weight: Font.Weight {
        switch self {
        case .display, .title, .heading: .bold
        case .label: .semibold
        default: .regular
        }
    }

    /// Added to the font's own line height, which is 1.3 in Atkinson
    /// Hyperlegible Next: 1.5 for running text (BDA, 2023), 1.3 for headings.
    var lineSpacingFactor: CGFloat {
        switch self {
        case .display, .title, .heading: 0
        default: 0.2
        }
    }
}

private struct TextScaleKey: EnvironmentKey {
    static let defaultValue: CGFloat = 1
}

extension EnvironmentValues {
    /// The app's own text size setting, 100% to 200% (WCAG 2.2 SC 1.4.4).
    var ouxTextScale: CGFloat {
        get { self[TextScaleKey.self] }
        set { self[TextScaleKey.self] = newValue }
    }
}

private struct OUXFontModifier: ViewModifier {
    let style: TextStyle
    var weight: Font.Weight?
    @Environment(\.ouxTextScale) private var scale
    // Bold Text: macOS has no such switch today, so this is normally
    // .regular. If the system ever asks for bold text, every style goes one
    // weight heavier.
    @Environment(\.legibilityWeight) private var legibilityWeight

    func body(content: Content) -> some View {
        let size = style.size * scale
        let base = weight ?? style.weight
        content
            .font(.custom(OUX.fontFamily, size: size).weight(legibilityWeight == .bold ? base.bolder : base))
            .lineSpacing(size * style.lineSpacingFactor)
    }
}

/// Text the system draws in its own font (button titles, text fields, menus,
/// Settings rows) at the app's text size. At 100% nothing is changed, so
/// controls keep the exact size macOS gives them.
private struct ControlTextSize: ViewModifier {
    @Environment(\.ouxTextScale) private var scale

    func body(content: Content) -> some View {
        content.transformEnvironment(\.font) { if scale > 1 { $0 = .system(size: NSFont.systemFontSize * scale) } }
    }
}

/// macOS draws buttons and menus in its own fixed font, whatever font the
/// window has. Only a font on the text itself, inside the button or menu, is
/// used, and a menu also needs a taller box.
private struct ControlText: View {
    let text: Text
    @Environment(\.ouxTextScale) private var scale

    var body: some View {
        scale > 1 ? text.font(.system(size: NSFont.systemFontSize * scale)) : text
    }
}

private struct MenuTextSize: ViewModifier {
    @Environment(\.ouxTextScale) private var scale
    @Environment(\.controlSize) private var controlSize

    func body(content: Content) -> some View {
        content.controlSize(scale > 1 ? .extraLarge : controlSize)
    }
}

/// Gives a window the text size from Settings › General.
private struct FollowsAppTextSize: ViewModifier {
    @AppStorage("textScale") private var textScale = 1.0

    func body(content: Content) -> some View {
        content
            .modifier(ControlTextSize())
            .environment(\.ouxTextScale, textScale)
    }
}

/// A note under a setting: the system's callout size, at the app's text
/// size, in the muted colour that keeps 4.5:1. (The system's secondary label
/// colour is about 4:1 on a light window, below WCAG 2.2 SC 1.4.3.)
private struct NoteStyle: ViewModifier {
    @Environment(\.ouxTextScale) private var scale

    func body(content: Content) -> some View {
        content
            .font(scale > 1 ? .system(size: NSFont.preferredFont(forTextStyle: .callout).pointSize * scale) : .callout)
            .foregroundStyle(OUX.textMuted)
    }
}

extension View {
    /// Every window uses this, so the text size in Settings changes all of them.
    func followsAppTextSize() -> some View { modifier(FollowsAppTextSize()) }

    /// The app's text size for a label inside a button, such as an icon and
    /// its title. For plain text use `Text.controlText()`.
    func controlLabel() -> some View { modifier(ControlTextSize()).wrapsInButton() }

    /// A label too long for its button wraps instead of ending in "…".
    fileprivate func wrapsInButton() -> some View {
        lineLimit(nil).multilineTextAlignment(.center).fixedSize(horizontal: false, vertical: true)
    }

    /// Makes room for larger text in a menu. Each choice in the menu needs
    /// `menuText()` as well.
    func menuTextSize() -> some View { modifier(MenuTextSize()) }

    /// A note under a setting or a control drawn in the system font.
    func noteStyle() -> some View { modifier(NoteStyle()) }

    /// Links take the window's tint, which is darkened to sit behind white
    /// text. As text on a dark window that is below 4.5:1, so links use the
    /// accent colour made for text instead (WCAG 2.2 SC 1.4.3).
    func readableLinks() -> some View { tint(OUX.accentText) }

    func ouxFont(_ style: TextStyle, weight: Font.Weight? = nil) -> some View {
        modifier(OUXFontModifier(style: style, weight: weight))
    }

    /// Keeps paragraphs to a readable line length, left aligned, never justified.
    func readableWidth() -> some View {
        frame(maxWidth: OUX.measure, alignment: .leading)
            .multilineTextAlignment(.leading)
    }
}

@MainActor
extension Text {
    /// Text inside a button, at the app's text size.
    func controlText() -> some View { ControlText(text: self).wrapsInButton() }

    /// A choice in a menu, at the app's text size.
    func menuText() -> some View { ControlText(text: self) }
}
