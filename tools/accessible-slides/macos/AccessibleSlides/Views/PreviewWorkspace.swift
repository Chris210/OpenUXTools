// SPDX-License-Identifier: GPL-3.0-or-later
// Preview in Review Each Change: the slides, large, beside the one list of
// everything to review. Only the list scrolls. In a narrow window Before and
// After sit side by side above the list instead.

import SwiftUI

/// Where the keyboard is in the list and its editor.
enum ReviewFocus: Hashable { case list, field, main }

struct PreviewWorkspace: View {
    @Environment(AppModel.self) private var model
    @Environment(\.ouxTextScale) private var scale
    @State private var pane = ReviewPane.review
    /// Held here, so a narrower window keeps the keyboard in the same place.
    @FocusState private var focus: ReviewFocus?

    private var stillToReview: String? {
        let total = model.review.total
        return total > 0 ? "\(String(localized: "Still need your review")): \(total.formatted())" : nil
    }

    var body: some View {
        VStack(spacing: 0) {
            // Only while there is no copy yet: later ones are made while the
            // last one is still shown, and must not move the page.
            if model.preview == nil, model.isBusy, let done = model.conversionProgress {
                ConversionProgress(title: String(localized: "Making your copy"), done: done, detail: model.slideProgress)
                    .padding(.horizontal, OUX.space6)
                    .padding(.top, OUX.space3)
                    .transition(.opacity)
            }
            GeometryReader { geometry in
                layout(in: geometry.size).frame(width: geometry.size.width, height: geometry.size.height, alignment: .topLeading)
            }
            // macOS 26 and later pins this under the whole window; before
            // that it is a row of its own, always in view.
            StepActions(nextTitle: String(localized: "Continue to Export"), note: stillToReview,
                        nextIsDefault: focus != .list && focus != .field, focusNext: model.finishedReviews,
                        back: { model.back() }, next: { model.go(to: .export) })
                .padding(.horizontal, OUX.space6)
                .padding(.bottom, bottomPadding)
        }
        .animation(OUXMotion.glide, value: model.preview == nil)
        .task { if model.beforeSlideURL == nil { await model.showSlide(model.previewSlide, announcing: false) } }
        .onChange(of: model.finishedReviews) { focus = nil }
        // Next Item goes to the editor, unless the keyboard is in the list.
        .onChange(of: model.rowSteps) { if focus != .list { focusEditor() } }
        // A row opened while the keyboard is in the editor takes it along.
        .onChange(of: model.openRowID) { if focus == .field || focus == .main { focusEditor() } }
    }

    private var bottomPadding: CGFloat { if #available(macOS 26.0, *) { 0 } else { OUX.space3 } }

    /// The new row's field exists from the next update, so it is focused then.
    private func focusEditor() {
        Task { @MainActor in
            switch model.openRow {
            case .image, .title: focus = .field
            case .item, .wording: focus = .main
            case nil: focus = .list
            }
        }
    }

    @ViewBuilder private func layout(in size: CGSize) -> some View {
        let panel = 360 * min(scale, 1.4)
        let stage = size.width - panel - OUX.space6 - OUX.space5
        // What is left for the two slides after the heading and their labels.
        let slides = size.height - 230 * scale
        if stage >= 440, slides / 1.5 * model.slideAspect >= 280 {
            VStack(spacing: 0) {
                PreviewHeader()
                    .padding(.horizontal, OUX.space6)
                    .padding(.top, OUX.space3)
                HStack(spacing: 0) {
                    PreviewStage()
                        .padding(.leading, OUX.space6)
                        .padding(.trailing, OUX.space5)
                        .padding(.vertical, OUX.space4)
                    ReviewPanel(pane: $pane, focus: $focus, arrangement: .column, focusEditor: focusEditor)
                        .frame(width: panel)
                        .overlay(alignment: .leading) { PanelEdge() }
                }
            }
        } else {
            CompactPreview(size: size, pane: $pane, focus: $focus, focusEditor: focusEditor)
        }
    }
}

/// A hairline, with a 3:1 colour when Increase Contrast is on.
private struct PanelEdge: View {
    @Environment(\.colorSchemeContrast) private var contrast
    var body: some View { Rectangle().fill(contrast == .increased ? OUX.border : OUX.borderSubtle).frame(width: 1) }
}

/// Before and After side by side, with the list and its editor under them.
private struct CompactPreview: View {
    @Environment(AppModel.self) private var model
    @Environment(\.ouxTextScale) private var scale
    let size: CGSize
    @Binding var pane: ReviewPane
    var focus: FocusState<ReviewFocus?>.Binding
    let focusEditor: () -> Void

    var body: some View {
        // Left for the slides and the list, once the text has its share.
        let room = size.height - 215 * scale
        let sideBySide = size.width >= 600 && scale <= 1.4
        let fits = sideBySide && room >= 300
        let slides = PreviewSlides(maxSlideHeight: fits ? min(720, room * 0.42) : size.height * 0.4)
            .padding(.horizontal, OUX.space6)
            .padding(.vertical, OUX.space3)
            .frame(maxWidth: .infinity, alignment: .leading)
            .fixedSize(horizontal: false, vertical: true)
        if fits {
            VStack(spacing: 0) {
                slides
                Divider()
                ReviewPanel(pane: $pane, focus: focus, arrangement: .sideBySide, focusEditor: focusEditor)
            }
        } else {
            // A short window or large text leaves too little for both, so there
            // the slides scroll away and the list can fill the window.
            ScrollViewReader { proxy in
                ScrollView {
                    slides
                    Divider()
                    if sideBySide {
                        ReviewPanel(pane: $pane, focus: focus, arrangement: .sideBySide, focusEditor: focusEditor)
                            .frame(height: size.height)
                            .id("panel")
                    } else {
                        ReviewPanel(pane: $pane, focus: focus, arrangement: .stacked, focusEditor: focusEditor)
                    }
                }
                // What has the keyboard is never out of view, nor the item just opened.
                .onChange(of: focus.wrappedValue) { _, new in
                    if new == .field || new == .main { proxy.scrollTo(sideBySide ? "panel" : "editor") }
                }
                .onChange(of: model.rowSteps) { proxy.scrollTo(sideBySide ? "panel" : "editor") }
            }
        }
    }
}

// MARK: - The slides

/// After, large, then the line that says what is outlined, then Before.
private struct PreviewStage: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        StageLayout(aspect: model.slideAspect) {
            SlideLabel(isAfter: true, isStep: true)
            SlideBox(isAfter: true, isStep: true)
            OutlineLine()
            SlideLabel(isAfter: false, isStep: true)
            SlideBox(isAfter: false, isStep: true)
        }
        .slideSwipes()
    }
}

/// Both slides as large as the space allows: After as wide as it can be while
/// Before keeps at least half its size. Takes exactly the five views above.
private struct StageLayout: Layout {
    let aspect: CGFloat
    private let gap = OUX.space2

    private func heights(in size: CGSize, _ views: Subviews) -> (after: CGFloat, line: CGFloat, before: CGFloat, labels: [CGFloat]) {
        func height(_ index: Int, _ width: CGFloat) -> CGFloat { views[index].sizeThatFits(ProposedViewSize(width: width, height: nil)).height }
        let labels = [height(0, size.width), height(3, size.width)]
        func slides(_ line: CGFloat) -> (CGFloat, CGFloat) {
            let room = max(size.height - labels[0] - labels[1] - line - 2 * gap, 0)
            let after = min(size.width / aspect, room / 1.5)
            return (after, min(after, room - after))
        }
        // The line is as wide as After, so it can wrap once After is known.
        let first = height(2, size.width)
        let line = max(first, height(2, slides(first).0 * aspect))
        let (after, before) = slides(line)
        return (after, line, before, labels)
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        proposal.replacingUnspecifiedDimensions(by: CGSize(width: 440, height: 600))
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let (after, line, before, labels) = heights(in: bounds.size, subviews)
        var y = bounds.minY
        func place(_ index: Int, _ width: CGFloat, _ height: CGFloat, then space: CGFloat = 0) {
            subviews[index].place(at: CGPoint(x: bounds.minX, y: y), proposal: ProposedViewSize(width: width, height: height))
            y += height + space
        }
        place(0, bounds.width, labels[0], then: gap)
        place(1, after * aspect, after)
        place(2, after * aspect, line)
        place(3, bounds.width, labels[1], then: gap)
        place(4, before * aspect, before)
    }
}
