// SPDX-License-Identifier: GPL-3.0-or-later
// "Before you share": what is left for a person to check in the copy. The same
// list is on Automatic's results, in Preview and on Export (Chris, 27 December
// 2026), so both modes count and say the same things.

import SwiftUI

struct ShareChecklist: View {
    @Environment(AppModel.self) private var model
    /// Automatic shows only what belongs to the profile (Chris, 27 December
    /// 2026). Review Each Change can open the rest.
    var offersOutside = false

    /// The list that is open.
    @State private var open: Line?
    /// What was left when this screen opened, so a line is ticked off when it
    /// is done instead of going away.
    @State private var listed: Set<Line> = []
    /// Read so that the note changes with Settings › Automatic.
    @AppStorage(AutomaticChoices.uncheckedKey) private var unchecked = "write"
    private var review: ReviewList { model.review }

    private enum Line: Identifiable {
        case missing, altText, titles, others, outside
        var id: Self { self }
        /// Those that count.
        static let listed: [Line] = [.missing, .altText, .titles, .others]
    }

    private func left(_ kind: Line) -> Int {
        switch kind {
        // An image whose description is still being written is not missing one yet.
        case .missing: model.altTextProgress == nil ? review.missingAltText : 0
        case .altText: review.suggested.count
        case .titles: review.titles.count
        case .others: review.otherCount
        case .outside: review.outside.count
        }
    }

    private func words(_ kind: Line) -> String {
        switch kind {
        case .missing: String(localized: "Add missing alt text: \(left(.missing))")
        case .altText: String(localized: "Check suggested alt text: \(left(.altText))")
        case .titles: String(localized: "Check suggested slide titles: \(left(.titles))")
        case .others: String(localized: "Check other items: \(left(.others))")
        case .outside: String(localized: "Show items outside this profile: \(left(.outside))")
        }
    }

    private func noteWhatIsLeft() { listed.formUnion(Line.listed.filter { left($0) > 0 }) }

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space3) {
            GroupHeading(title: String(localized: "Before you share"))
            Card {
                VStack(alignment: .leading, spacing: 0) {
                    if review.altTextIsOff {
                        ChecklistLine(kind: .note, words: String(localized: "Alternative text is turned off, so images with no alt text were left as they are."))
                    }
                    if let writing = model.altTextProgress {
                        ChecklistLine(kind: .note, words: String(localized: "Descriptions written so far: \(writing.done) of \(writing.total). You can start checking."))
                    }
                    ForEach(Line.listed.filter { listed.contains($0) || left($0) > 0 }) { kind in
                        ChecklistLine(
                            kind: .opens,
                            words: words(kind),
                            detail: kind == .others && left(kind) > 0 ? slideList(review.others.map { max($0.slide, 1) }) : "",
                            isDone: left(kind) == 0
                        ) {
                            open = kind
                        }
                        .disabled(model.isBusy)
                        .accessibilityIdentifier("checklist-\(kind)")
                    }
                    ChecklistLine(kind: .ticks, words: String(localized: "Check the file with a screen reader before you share it."), isDone: model.triedScreenReader) {
                        model.triedScreenReader.toggle()
                    }
                    .accessibilityIdentifier("checklist-screen-reader")
                }
                // With the line's own edge, the circles start where words in other boxes do.
                .padding(OUX.space2)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            Group {
                // What Settings › Automatic chose to do with unchecked suggestions.
                if review.suggestions > 0 {
                    Text(unchecked == "comments"
                         ? String(localized: "If you save now, unchecked suggestions are left as comments on their slides, not written into the file.")
                         : String(localized: "If you save now, unchecked suggestions are saved in the file as they are, with nothing to mark them."))
                }
                Text("Automatic fixes cannot prove that a presentation is fully accessible.")
                if !offersOutside, !review.outside.isEmpty {
                    Text("Other items are only those for the profile you chose. An accessibility report also lists problems outside it.")
                }
            }
            .ouxFont(.small).foregroundStyle(OUX.textMuted)
            .fixedSize(horizontal: false, vertical: true)
            if offersOutside, !review.outside.isEmpty {
                Button { open = .outside } label: { Text(verbatim: words(.outside)).controlText() }
                    .controlSize(.large)
                    .disabled(model.isBusy)
                    .accessibilityIdentifier("checklist-outside")
            }
        }
        .onAppear(perform: noteWhatIsLeft)
        .onChange(of: review.total) { noteWhatIsLeft() }
        .sheet(item: $open) { kind in
            switch kind {
            case .others: OtherChecksSheet(items: review.others)
            case .outside: OtherChecksSheet(title: String(localized: "Items outside this profile"), items: review.outside)
            default:
                ChecksSheet(
                    images: kind == .missing ? review.missing : kind == .altText ? review.suggested : [],
                    titleSlides: kind == .titles ? review.titles.map(String.init) : [],
                    alt: model.altText,
                    titles: model.titles
                )
            }
        }
    }
}

/// One thing to do before sharing. The whole line is the button, so the
/// circle, the words and the space beside them all work.
private struct ChecklistLine: View {
    enum Kind { case note, opens, ticks }
    let kind: Kind
    let words: String
    var detail = ""
    var isDone = false
    var action: () -> Void = {}
    @State private var hovering = false
    @Environment(\.isEnabled) private var isEnabled

    /// A line that opens a list has nothing left to open once it is done.
    private var isButton: Bool { kind == .ticks || (kind == .opens && !isDone) }

    var body: some View {
        if isButton {
            Button(action: action) { content.contentShape(shape) }
                .buttonStyle(.plain)
                .background(hovering && isEnabled ? AnyShapeStyle(OUX.stepHighlight) : AnyShapeStyle(.clear), in: shape)
                .onHover { hovering = $0 }
                .accessibilityValue(isDone ? Text("Done") : Text("To do"))
                .accessibilityAddTraits(kind == .ticks ? .isToggle : [])
        } else {
            content.accessibilityElement(children: .combine)
        }
    }

    private var shape: RoundedRectangle { RoundedRectangle(cornerRadius: OUX.radiusMedium) }

    /// A circle to do, a tick when done: the shape and the words say which,
    /// not the colour alone (WCAG 1.4.1).
    private var content: some View {
        HStack(alignment: .firstTextBaseline, spacing: OUX.space3) {
            Image(systemName: kind == .note ? "info.circle" : isDone ? "checkmark.circle.fill" : "circle")
                .foregroundStyle(isDone ? OUX.success : OUX.accentText)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 0) {
                Text(verbatim: words).ouxFont(.body)
                if isDone {
                    Text("Done").ouxFont(.small).foregroundStyle(OUX.success).accessibilityHidden(isButton)
                } else if !detail.isEmpty {
                    Text(verbatim: detail).ouxFont(.small).foregroundStyle(OUX.textMuted)
                }
            }
            .multilineTextAlignment(.leading)
            .fixedSize(horizontal: false, vertical: true)
            Spacer(minLength: 0)
            if kind == .opens, isButton {
                Image(systemName: "chevron.forward").foregroundStyle(OUX.textMuted).accessibilityHidden(true)
            }
        }
        .padding(OUX.space2)
        .frame(maxWidth: .infinity, minHeight: OUX.targetMinimum, alignment: .leading)
    }
}
