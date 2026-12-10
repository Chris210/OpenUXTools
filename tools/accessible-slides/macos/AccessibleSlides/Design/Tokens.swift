// SPDX-License-Identifier: GPL-3.0-or-later
// Open UX Tools design tokens for SwiftUI. Values mirror
// packages/common/src/tokens.css so the Mac app matches the rest of the
// family. Where Apple's Human Interface Guidelines differ, Apple wins:
// the focus ring and the primary accent use the system accent colour.

import AppKit
import CoreText
import SwiftUI

enum OUX {
    // MARK: Colour (light / dark pairs from tokens.css)

    static let background = dynamic(light: 0xFAF8F3, dark: 0x16181C)
    static let surface = dynamic(light: 0xFFFFFF, dark: 0x1F2227)
    static let surfaceSunken = dynamic(light: 0xF1EEE6, dark: 0x111316)
    static let text = dynamic(light: 0x1D1F23, dark: 0xEBE8E1)
    static let textMuted = dynamic(light: 0x4D525A, dark: 0xB5B1A8)
    static let border = dynamic(light: 0x8A8F98, dark: 0x7D828B)
    static let borderSubtle = dynamic(light: 0xD9D5CC, dark: 0x34383F)
    static let success = dynamic(light: 0x1D6B3A, dark: 0x7FD19B)
    static let warning = dynamic(light: 0x8A5300, dark: 0xF2C46B)
    static let danger = dynamic(light: 0xB0262B, dark: 0xFF9B95)
    /// The logo tile and current-step number when the window is not in use.
    /// White on #6E6E73 is 5.07:1.
    static let inactiveFill = dynamic(light: 0x6E6E73, dark: 0x6E6E73)
    /// The current-step highlight when the window is not in use. Muted text
    /// on it is 6.43:1 (light) and about 5.3:1 (dark).
    static let inactiveHighlight = dynamic(light: 0xE8E8EA, dark: 0x3A3A3C)

    private static func dynamic(light: UInt32, dark: UInt32) -> Color {
        Color(nsColor: NSColor(name: nil) { appearance in
            let isDark = appearance.bestMatch(from: [.darkAqua, .aqua, .accessibilityHighContrastDarkAqua, .accessibilityHighContrastAqua])
                .map { $0 == .darkAqua || $0 == .accessibilityHighContrastDarkAqua } ?? false
            return NSColor(hex: isDark ? dark : light)
        })
    }

    // MARK: Spacing (4 pt base)

    static let space1: CGFloat = 4
    static let space2: CGFloat = 8
    static let space3: CGFloat = 12
    static let space4: CGFloat = 16
    static let space5: CGFloat = 24
    static let space6: CGFloat = 32
    static let space7: CGFloat = 48

    // MARK: Shape and interaction

    static let radiusSmall: CGFloat = 4
    static let radiusMedium: CGFloat = 8
    static let radiusLarge: CGFloat = 12
    /// Controls are at least 44 × 44 pt (WCAG 2.2 SC 2.5.8 asks for 24 × 24).
    static let targetMinimum: CGFloat = 44
    /// About 60–70 characters at body size (BDA, 2023).
    static let measure: CGFloat = 680

    // MARK: Typography

    static let fontFamily = "Atkinson Hyperlegible Next"

    /// Registers the bundled Atkinson Hyperlegible Next font for this app only.
    static func registerFonts() {
        guard let url = Bundle.main.url(forResource: "AtkinsonHyperlegibleNext-Variable", withExtension: "ttf") else { return }
        _ = CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
    }
}

extension NSColor {
    convenience init(hex: UInt32) {
        self.init(
            srgbRed: CGFloat((hex >> 16) & 0xFF) / 255,
            green: CGFloat((hex >> 8) & 0xFF) / 255,
            blue: CGFloat(hex & 0xFF) / 255,
            alpha: 1
        )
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

    /// 1.25 for headings, 1.5 or more for running text (BDA, 2023).
    var lineSpacingFactor: CGFloat {
        switch self {
        case .display, .title, .heading: 0.25
        default: 0.5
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

    func body(content: Content) -> some View {
        let size = style.size * scale
        content
            .font(.custom(OUX.fontFamily, size: size).weight(weight ?? style.weight))
            .lineSpacing(size * style.lineSpacingFactor)
    }
}

extension View {
    func ouxFont(_ style: TextStyle, weight: Font.Weight? = nil) -> some View {
        modifier(OUXFontModifier(style: style, weight: weight))
    }

    /// Keeps paragraphs to a readable line length, left aligned, never justified.
    func readableWidth() -> some View {
        frame(maxWidth: OUX.measure, alignment: .leading)
            .multilineTextAlignment(.leading)
    }
}
