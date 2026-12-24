// SPDX-License-Identifier: GPL-3.0-or-later
// Layouts that make room for longer languages and larger text.
//
// Words such as "Neurodivergent-friendly" are far longer in German or Greek
// than in English, and the app's own text size goes up to 200% (WCAG 2.2
// SC 1.4.4). A row that only just fits in English then runs out of the
// window. These layouts move what does not fit onto its own line instead, so
// nothing is cut off and nothing needs sideways scrolling (SC 1.4.10).
//
// They are layouts, not `ViewThatFits`, because the same views are moved
// rather than swapped for a second copy. Keyboard focus, text being typed and
// an open search field therefore survive the change. SwiftUI mirrors them in
// right-to-left languages.

import SwiftUI

/// A row that continues on the next line when it runs out of width. An item
/// wider than the whole row is given the row's width, so its text wraps.
struct WrapRow: Layout {
    enum Packing {
        case leading, trailing, center
        /// The last item on a line goes to the trailing edge, the rest lead.
        case spread
    }

    var packing: Packing = .leading
    var spacing: CGFloat = OUX.space3
    var lineSpacing: CGFloat = OUX.space2

    private struct Line {
        var items: [(index: Int, size: CGSize)] = []
        var width: CGFloat = 0
        var height: CGFloat = 0
    }

    private func lines(in width: CGFloat, _ subviews: Subviews) -> [Line] {
        var lines: [Line] = []
        for index in subviews.indices {
            var size = subviews[index].sizeThatFits(.unspecified)
            if size.width > width { size = subviews[index].sizeThatFits(ProposedViewSize(width: width, height: nil)) }
            // Half a point of slack, so rounding never breaks a line that fits.
            if let last = lines.last, last.width + spacing + size.width <= width + 0.5 {
                lines[lines.count - 1].items.append((index, size))
                lines[lines.count - 1].width += spacing + size.width
                lines[lines.count - 1].height = max(last.height, size.height)
            } else {
                lines.append(Line(items: [(index, size)], width: size.width, height: size.height))
            }
        }
        return lines
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let available = proposal.width ?? .infinity
        let lines = lines(in: available, subviews)
        let content = lines.map(\.width).max() ?? 0
        let height = lines.map(\.height).reduce(0, +) + lineSpacing * CGFloat(max(0, lines.count - 1))
        // Only a row packed to the leading edge can be narrower than its space.
        let fills = packing != .leading && available.isFinite
        return CGSize(width: fills ? max(available, content) : content, height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        var y = bounds.minY
        for line in lines(in: bounds.width, subviews) {
            let spare = max(0, bounds.width - line.width)
            var x = bounds.minX
            switch packing {
            case .trailing: x += spare
            case .center: x += spare / 2
            case .leading, .spread: break
            }
            for (position, item) in line.items.enumerated() {
                if packing == .spread, position > 0, position == line.items.count - 1 { x += spare }
                subviews[item.index].place(
                    at: CGPoint(x: x, y: y + (line.height - item.size.height) / 2),
                    proposal: ProposedViewSize(item.size)
                )
                x += item.size.width + spacing
            }
            y += line.height + lineSpacing
        }
    }
}

/// A menu with its title beside it, or above it when both do not fit. The
/// system's own title sits in one fixed row, which runs out of a narrow
/// window. VoiceOver still reads the title as part of the menu.
struct TitledMenu<Menu: View>: View {
    let title: LocalizedStringKey
    @ViewBuilder var menu: Menu
    @Environment(\.ouxTextScale) private var scale

    var body: some View {
        WrapRow(spacing: OUX.space2, lineSpacing: OUX.space1) {
            Text(title).accessibilityHidden(true)
            // A menu cuts a long choice short instead of wrapping it, so
            // where the choice does not fit, its text is less enlarged.
            ViewThatFits(in: .horizontal) {
                sizedMenu
                sizedMenu.environment(\.ouxTextScale, min(scale, 1.5))
                sizedMenu.environment(\.ouxTextScale, 1)
            }
        }
    }

    private var sizedMenu: some View {
        menu
            .pickerStyle(.menu)
            .labelsHidden()
            .menuTextSize()
    }
}

/// Text with its controls at the trailing edge. When that would leave the
/// text less than `minimumText` wide, the controls go underneath instead.
/// Takes exactly two views: the text, then the controls.
struct TextWithControls: Layout {
    /// The app's text size (`ouxTextScale`), so large text gets more room.
    let scale: CGFloat
    /// Centres the controls beside the text, not on its first line.
    var centred = false
    var spacing: CGFloat = OUX.space4
    var lineSpacing: CGFloat = OUX.space2

    private var minimumText: CGFloat { max(260, 200 * scale) }

    private func isSideBySide(_ width: CGFloat, _ controls: CGSize) -> Bool {
        width - controls.width - spacing >= minimumText
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        guard subviews.count == 2 else { return .zero }
        let controls = subviews[1].sizeThatFits(.unspecified)
        let ideal = subviews[0].sizeThatFits(.unspecified).width + spacing + controls.width
        let width = proposal.width.map { $0.isFinite ? $0 : ideal } ?? ideal
        if isSideBySide(width, controls) {
            let text = subviews[0].dimensions(in: ProposedViewSize(width: width - controls.width - spacing, height: nil))
            let buttons = subviews[1].dimensions(in: .unspecified)
            if centred { return CGSize(width: width, height: max(text.height, buttons.height)) }
            let base = max(text[.firstTextBaseline], buttons[.firstTextBaseline])
            let height = max(base - text[.firstTextBaseline] + text.height, base - buttons[.firstTextBaseline] + buttons.height)
            return CGSize(width: width, height: height)
        }
        let text = subviews[0].sizeThatFits(ProposedViewSize(width: width, height: nil))
        let below = subviews[1].sizeThatFits(ProposedViewSize(width: width, height: nil))
        return CGSize(width: width, height: text.height + lineSpacing + below.height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        guard subviews.count == 2 else { return }
        let controls = subviews[1].sizeThatFits(.unspecified)
        if isSideBySide(bounds.width, controls) {
            let textProposal = ProposedViewSize(width: bounds.width - controls.width - spacing, height: nil)
            let text = subviews[0].dimensions(in: textProposal)
            let buttons = subviews[1].dimensions(in: .unspecified)
            let base = max(text[.firstTextBaseline], buttons[.firstTextBaseline])
            let textTop = centred ? (bounds.height - text.height) / 2 : base - text[.firstTextBaseline]
            let controlsTop = centred ? (bounds.height - buttons.height) / 2 : base - buttons[.firstTextBaseline]
            subviews[0].place(at: CGPoint(x: bounds.minX, y: bounds.minY + textTop), proposal: textProposal)
            subviews[1].place(
                at: CGPoint(x: bounds.maxX - controls.width, y: bounds.minY + controlsTop),
                proposal: ProposedViewSize(controls)
            )
        } else {
            let full = ProposedViewSize(width: bounds.width, height: nil)
            let text = subviews[0].sizeThatFits(full)
            subviews[0].place(at: bounds.origin, proposal: full)
            subviews[1].place(at: CGPoint(x: bounds.minX, y: bounds.minY + text.height + lineSpacing), proposal: full)
        }
    }
}
