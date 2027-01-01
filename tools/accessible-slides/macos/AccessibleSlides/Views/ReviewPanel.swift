// SPDX-License-Identifier: GPL-3.0-or-later
// The one list in Preview: everything to review, by slide, and an editor for
// the open item that stays in one place.

import SwiftUI

enum ReviewPane: Hashable { case review, readingOrder }

struct ReviewPanel: View {
    /// Where the editor goes: under the list, beside it, or under it in a page that scrolls.
    enum Arrangement { case column, sideBySide, stacked }

    @Environment(AppModel.self) private var model
    @Environment(\.ouxTextScale) private var scale
    @Binding var pane: ReviewPane
    var focus: FocusState<ReviewFocus?>.Binding
    let arrangement: Arrangement
    let focusEditor: () -> Void

    var body: some View {
        // Worked out once, as every part below reads it.
        let page = model.reviewPage
        let row = page.all.first { $0.id == model.openRowID }
        switch arrangement {
        case .column:
            GeometryReader { geometry in
                VStack(spacing: 0) {
                    list(page)
                    if pane == .review {
                        Divider()
                        editor(row, page, maxHeight: max(geometry.size.height * 0.6 - 90 * scale, 90))
                    }
                }
            }
        case .sideBySide:
            GeometryReader { geometry in
                HStack(spacing: 0) {
                    list(page)
                    if pane == .review {
                        Divider()
                        editor(row, page, maxHeight: max(geometry.size.height - 90 * scale, 90))
                            .frame(maxHeight: .infinity, alignment: .top)
                            .background(OUX.surfaceSunken)
                            .frame(width: geometry.size.width / 2)
                    }
                }
            }
        case .stacked:
            VStack(spacing: 0) {
                list(page, height: 260 * scale)
                if pane == .review {
                    Divider()
                    editor(row, page, maxHeight: .infinity).id("editor")
                }
            }
        }
    }

    // MARK: The list

    private func list(_ page: ReviewPage, height: CGFloat? = nil) -> some View {
        VStack(spacing: 0) {
            VStack(alignment: .leading, spacing: arrangement == .sideBySide ? OUX.space2 : OUX.space3) {
                PillPicker(label: String(localized: "Review"), selection: $pane, options: [
                    .init(value: .review, title: String(localized: "Review")),
                    .init(value: .readingOrder, title: model.name(of: "reading-order")),
                ])
                if pane == .review { filter(page) }
            }
            .padding(.horizontal, OUX.space4)
            // Beside the editor the rows need the height.
            .padding(.vertical, arrangement == .sideBySide ? OUX.space2 : OUX.space4)
            .frame(maxWidth: .infinity, alignment: .leading)
            // The order shown is the copy's, which may be from before the last answers.
            .onChange(of: pane) { if pane == .readingOrder { Task { await model.ensurePreview() } } }
            Divider()
            switch pane {
            case .review:
                ReviewRows(page: page, focus: focus, focusEditor: focusEditor).frame(height: height)
            case .readingOrder:
                if height == nil {
                    ScrollView { ReadingOrderPanel().padding(OUX.space4) }
                } else {
                    ReadingOrderPanel().padding(OUX.space4)
                }
            }
        }
    }

    private func filter(_ page: ReviewPage) -> some View {
        WrapRow(packing: .spread) {
            TitledMenu(title: "Show") {
                Menu {
                    ForEach(choices(page)) { choice in
                        let count = page.index.count(of: choice, in: page.all)
                        Toggle(isOn: Binding(get: { page.filter == choice }, set: { _ in model.show(choice) })) {
                            Text(verbatim: "\(name(choice)) (\(count.formatted()))").menuText()
                        }
                        .disabled(count == 0)
                    }
                } label: {
                    Text(verbatim: name(page.filter)).menuText()
                }
                .accessibilityLabel(Text(verbatim: "\(String(localized: "Show")), \(name(page.filter))"))
                .accessibilityIdentifier("review-filter")
            }
            if page.total > 0 {
                Text("\(page.total - page.left) of \(page.total) checked")
                    .ouxFont(.small).monospacedDigit().foregroundStyle(OUX.textMuted)
                    .contentTransition(.numericText(value: Double(page.left)))
                    .animation(OUXMotion.handoff, value: page.left)
                    .accessibilityIdentifier("review-count")
            }
        }
    }

    /// Those with nothing in them stay in the menu, dimmed, but two are listed only when there are any.
    private func choices(_ page: ReviewPage) -> [ReviewFilter] {
        ReviewFilter.allCases.filter { ![.wording, .outside].contains($0) || $0 == page.filter || page.index.count(of: $0, in: page.all) > 0 }
    }

    private func name(_ filter: ReviewFilter) -> String {
        switch filter {
        case .everything: String(localized: "Everything to review")
        case .missing: String(localized: "Missing alt text")
        case .suggested: String(localized: "Suggested alt text")
        case .titles: model.name(of: "slide-titles")
        case .others: String(localized: "Other items")
        case .all: String(localized: "All changes")
        case .wording: String(localized: "Plain-English suggestions")
        case .outside: String(localized: "Items outside this profile")
        }
    }

    // MARK: The editor

    @ViewBuilder private func editor(_ row: ReviewRow?, _ page: ReviewPage, maxHeight: CGFloat) -> some View {
        if let row {
            ReviewEditor(row: row, page: page, maxHeight: maxHeight, focus: focus, focusEditor: focusEditor)
                .id(row.id)
                .transition(.opacity)
                .background(OUX.surfaceSunken)
        } else if model.preview != nil, !page.rows.isEmpty {
            VStack(alignment: .leading, spacing: OUX.space3) {
                Text("Nothing to review on this slide.").ouxFont(.body).foregroundStyle(OUX.textMuted)
                if page.left > 0 {
                    Button { model.openNextRow(); focusEditor() } label: { Text("Go to Next Item").controlText() }.controlSize(.large)
                }
            }
            .padding(OUX.space4)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(OUX.surfaceSunken)
        }
    }
}

// MARK: - Rows

private struct ReviewRows: View {
    @Environment(AppModel.self) private var model
    let page: ReviewPage
    var focus: FocusState<ReviewFocus?>.Binding
    let focusEditor: () -> Void

    private var sections: [(slide: Int, rows: [ReviewRow])] {
        Dictionary(grouping: page.rows, by: \.slide).sorted { $0.key < $1.key }.map { ($0.key, $0.value) }
    }

    var body: some View {
        ScrollViewReader { proxy in
            List(selection: Binding(get: { model.openRowID }, set: { id in
                if id != model.openRowID, let row = page.rows.first(where: { $0.id == id }) { model.open(row) }
            })) {
                ReviewNotes().selectionDisabled().listRowSeparator(.hidden)
                if model.preview == nil, model.isBusy {
                    SkeletonRow().skeletonPulse()
                        .accessibilityElement(children: .ignore)
                        .accessibilityLabel(Text("Preparing the preview…"))
                        .selectionDisabled().listRowSeparator(.hidden)
                } else if page.rows.isEmpty {
                    empty.selectionDisabled().listRowSeparator(.hidden)
                }
                ForEach(sections, id: \.slide) { section in
                    Section {
                        ForEach(section.rows) { row in
                            ReviewRowLine(title: title(of: row), place: model.place(of: row), state: model.state(of: row, in: page), note: note(row))
                                .accessibilityIdentifier("review-row-\(row.id)")
                                .listRowSeparator(.hidden)
                                .tag(row.id)
                        }
                    } header: {
                        Text("Slide \(section.slide)").ouxFont(.small, weight: .bold).foregroundStyle(OUX.textMuted)
                            .accessibilityAddTraits(.isHeader)
                    }
                }
            }
            .listStyle(.inset)
            .focused(focus, equals: .list)
            .onKeyPress(.return) { focusEditor(); return .handled }
            .onAppear { if let id = model.openRowID { proxy.scrollTo(id) } }
            .onChange(of: model.rowOpens) { if let id = model.openRowID { proxy.scrollTo(id) } }
        }
    }

    private var empty: some View {
        VStack(alignment: .leading, spacing: OUX.space3) {
            Text("Nothing needs your review.").ouxFont(.body).foregroundStyle(OUX.textMuted)
            if page.filter != .all {
                Button { model.show(.all) } label: { Text("Show All Changes").controlText() }.controlSize(.large)
            }
        }
        .padding(.vertical, OUX.space2)
    }

    /// Plain-English suggestions share a name, so their own words tell them apart.
    private func title(of row: ReviewRow) -> String {
        if case .wording(let wording) = row { wording.original } else { model.title(of: row) }
    }

    private func note(_ row: ReviewRow) -> String? {
        if page.index.isMissing(row) { return String(localized: "Missing") }
        let left = page.index.left(row, in: .all)
        return left > 1 ? String(localized: "\(left) to check") : nil
    }
}

private struct ReviewRowLine: View {
    let title: String
    let place: String
    let state: ReviewState
    let note: String?
    /// White on the selected row, where green would not be readable.
    @Environment(\.backgroundProminence) private var prominence

    var body: some View {
        // Primary and secondary, not the app's own colours, as they turn
        // white on the selected row.
        HStack(alignment: .firstTextBaseline, spacing: OUX.space2) {
            Image(systemName: state.symbol)
                .contentTransition(.symbolEffect(.replace))
                .foregroundStyle(prominence == .increased ? AnyShapeStyle(.primary) : state == .toDo || state == .undone ? AnyShapeStyle(OUX.textMuted) : AnyShapeStyle(OUX.success))
            Text(verbatim: title).lineLimit(2).foregroundStyle(.primary)
            Spacer(minLength: OUX.space2)
            if let note {
                Text(verbatim: note).ouxFont(.small).foregroundStyle(prominence == .increased ? AnyShapeStyle(.primary) : AnyShapeStyle(OUX.textMuted))
            }
        }
        .ouxFont(.body)
        .frame(minHeight: 28)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(verbatim: [title, place, note].compactMap { $0 }.joined(separator: ", ")))
        .accessibilityValue(Text(verbatim: state.label))
    }
}

/// What a person should know about the whole copy. It scrolls with the list.
private struct ReviewNotes: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        // Said here too: an empty After box alone does not say why.
        if let error = model.errorMessage {
            VStack(alignment: .leading, spacing: OUX.space2) {
                Text(LibreOfficeLink.text(error)).ouxFont(.body).foregroundStyle(OUX.danger).readableLinks().textSelection(.enabled)
                Button { Task { await model.buildPreview() } } label: { Text("Try Again").controlText() }
                    .controlSize(.large)
                    .disabled(model.isBusy)
            }
        }
        if model.convertedFromPDF { ConvertedFromPDFNote() }
        if model.growth != nil { GrowthNote() }
        if let writing = model.writing { SuggestionProgress(writing: writing) }
    }
}

// MARK: - Editor

private struct ReviewEditor: View {
    @Environment(AppModel.self) private var model
    let row: ReviewRow
    let page: ReviewPage
    let maxHeight: CGFloat
    var focus: FocusState<ReviewFocus?>.Binding
    let focusEditor: () -> Void

    private var state: ReviewState { model.state(of: row, in: page) }
    private var isLast: Bool { page.next(after: row.id) == nil }
    /// The visible label first (SC 2.5.3), then what it is about.
    private func label(_ action: String) -> Text { Text(verbatim: "\(action), \(model.title(of: row)), \(model.place(of: row))") }

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space3) {
            if maxHeight.isFinite {
                FittedScroll(maxHeight: maxHeight) { content }
            } else {
                content
            }
            buttons.controlSize(.large)
        }
        .padding(OUX.space4)
        .frame(maxWidth: .infinity, alignment: .leading)
        .onDisappear { model.finishTyping() }
    }

    private var content: some View {
        VStack(alignment: .leading, spacing: OUX.space2) {
            Text(verbatim: model.title(of: row)).ouxFont(.bodyLarge, weight: .bold).accessibilityAddTraits(.isHeader)
            Text(verbatim: model.place(of: row)).ouxFont(.small).foregroundStyle(OUX.textMuted)
            switch row {
            case .image(let image, let number): AltTextField(image: image, name: "\(image.kindLabel) \(number)", focus: focus)
            case .title(let slide): TitleField(slide: "\(slide)", focus: focus)
            case .item(let item):
                Text(item.detail.regionalSpelling).ouxFont(.body)
                // Nothing was changed, so this says what a person can do.
                if item.status == .flag, let check = model.catalogue?.check(item.checkId) {
                    Text(check.displayDescription).ouxFont(.small).foregroundStyle(OUX.textMuted)
                }
                if item.checkId == "table-headers", state != .undone { HeadingFields(slide: item.slide, focus: focus) }
                if item.checkId == "captions", state != .undone {
                    let videos = model.videosToCaption(on: item.slide)
                    ForEach(videos) { CaptionsField(video: $0, number: videos.firstIndex(of: $0)! + 1, focus: focus) }
                }
                if item.checkId == "speaking-prompts", state != .undone { SpeakingPromptsField(item: item, focus: focus) }
            case .wording(let wording):
                Text("Made on this Mac by Apple Intelligence. Replace Text puts one into your accessible copy. Your original file does not change.")
                    .ouxFont(.small).foregroundStyle(OUX.textMuted)
                Text(wording.original).ouxFont(.small).foregroundStyle(OUX.textMuted)
                Text(wording.suggestion).ouxFont(.body).textSelection(.enabled)
            }
        }
        .fixedSize(horizontal: false, vertical: true)
        .frame(maxWidth: .infinity, alignment: .leading)
        // Room for the text field's focus ring, which the scroll view would cut off.
        .padding(4)
    }

    @ViewBuilder private var buttons: some View {
        WrapRow(spacing: OUX.space2) {
            switch row {
            case .image, .title:
                if state == .checked {
                    checked
                } else {
                    main(isLast ? String(localized: "Use and Finish") : String(localized: "Use and Go to Next"))
                    skip
                }
            case .item(let item):
                switch state {
                case .checked:
                    checked
                    if item.status != .flag { undo(item) }
                case .toDo where item.status == .needsReview:
                    main(isLast ? String(localized: "Keep") : String(localized: "Keep and Go to Next"))
                    undo(item)
                case .toDo:
                    main(isLast ? String(localized: "Mark as Checked") : String(localized: "Mark Checked and Go to Next"))
                    skip
                case .fixed, .undone:
                    undo(item).focused(focus, equals: .main)
                }
                if let offer = item.offer, state != .undone { take(offer, item) }
            case .wording(let wording):
                Button { model.replaceText(wording) } label: {
                    // One button that changes its name, so focus stays on it.
                    Text(model.isReplaced(wording) ? "Undo" : "Replace Text").controlText()
                }
                .focused(focus, equals: .main)
            }
        }
    }

    private func main(_ title: String) -> some View {
        let check: @MainActor () -> Void = {
            model.checkAndGoOn()
            if !isLast { focusEditor() }
        }
        return Button(action: check) { Text(verbatim: title).controlText() }
            .prominentButton()
            // View › Mark as Checked, which has the shortcut (⌘Return).
            .focusedSceneValue(\.markAsChecked, model.canCheck(row) ? check : nil)
            .focused(focus, equals: .main)
            .disabled(!model.canCheck(row))
            .accessibilityLabel(label(title))
            .accessibilityHint(model.canCheck(row) ? "" : hint)
            .accessibilityIdentifier("review-main")
    }

    private var hint: String {
        if case .image = row { String(localized: "Write alt text, or mark the picture as decorative.") } else { "" }
    }

    @ViewBuilder private var skip: some View {
        if !isLast {
            Button { model.openNextRow(); focusEditor() } label: { Text("Skip for Now").controlText() }
                .accessibilityIdentifier("review-skip")
        }
    }

    private var checked: some View {
        CheckedToggle(isChecked: true, canCheck: true, what: "\(model.title(of: row)), \(model.place(of: row))") { model.setChecked(row, $0) }
            .focused(focus, equals: .main)
    }

    /// One button that changes its name, so focus stays on it.
    private func take(_ offer: Offer, _ item: Item) -> some View {
        let isTaken = model.offers.contains(item.id)
        let name = switch offer {
        case .panel: isTaken ? String(localized: "Remove the Panel") : String(localized: "Put a Panel Behind the Words")
        case .repeat: isTaken ? String(localized: "Merge the Cells Again") : String(localized: "Repeat in Each Row")
        }
        return Button { model.toggleOffer(item) } label: { Text(verbatim: name).controlText() }
            .accessibilityLabel(label(name))
            .accessibilityIdentifier("review-offer")
    }

    private func undo(_ item: Item) -> some View {
        let isUndone = model.excluded.contains(item.id)
        // One button that changes its name, not two that swap, so keyboard
        // and VoiceOver focus stay on it (SC 2.4.3).
        return Button { model.toggleExcluded(item.id) } label: { Text(isUndone ? "Redo" : "Undo").controlText() }
            .accessibilityLabel(label(isUndone ? String(localized: "Redo") : String(localized: "Undo")))
            .accessibilityIdentifier("review-undo")
    }
}

private extension View {
    /// Return adds a line, as Option-Return does in any Mac text field.
    func returnAddsLine() -> some View {
        onKeyPress(.return, phases: .down) { press in
            guard press.modifiers.isEmpty else { return .ignored }
            return NSApp.sendAction(#selector(NSResponder.insertNewlineIgnoringFieldEditor(_:)), to: nil, from: nil) ? .handled : .ignored
        }
    }
}

/// Captions for one video: written on this Mac, typed, or read from a file.
private struct CaptionsField: View {
    @Environment(AppModel.self) private var model
    let video: ImageInfo
    let number: Int
    var focus: FocusState<ReviewFocus?>.Binding

    private var name: String { "\(video.kindLabel) \(number)" }
    private var text: String { model.captions[video.key]?.text ?? "" }
    private var isWriting: Bool { model.captionsBeingWritten == video.key }

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space2) {
            Text(verbatim: name).ouxFont(.body, weight: .semibold).accessibilityAddTraits(.isHeader)
            WrapRow(spacing: OUX.space2) {
                if CaptionWriter.isAvailable {
                    Button { isWriting ? model.stopWritingCaptions() : model.writeCaptions(for: video) } label: {
                        Text(isWriting ? "Stop" : "Write Captions").controlText()
                    }
                    .disabled(model.captionsBeingWritten != nil && !isWriting)
                    .accessibilityIdentifier("write-captions")
                }
                Button { model.chooseCaptions(for: video) } label: { Text("Choose Caption File…").controlText() }
                Button { model.play(video) } label: { Text("Play Video").controlText() }
            }
            .controlSize(.large)
            if isWriting {
                HStack(spacing: OUX.space2) {
                    ProgressView().controlSize(.small).accessibilityHidden(true)
                    Text("Writing captions…").ouxFont(.small)
                }
            }
            if let note = model.captionNote, note.key == video.key { Text(note.text).ouxFont(.small).foregroundStyle(OUX.danger) }
            TextField("Captions for slide \(video.slide), \(name)", text: Binding(get: { text }, set: { model.typeCaptions($0, for: video) }),
                      prompt: Text(verbatim: "00:00:01.000 --> 00:00:04.000"), axis: .vertical)
                .lineLimit(4...10)
                .textFieldStyle(.roundedBorder)
                .monospacedDigit()
                .returnAddsLine()
                .focused(focus, equals: .field)
                .disabled(isWriting)
                .onChange(of: focus.wrappedValue) { if focus.wrappedValue != .field { model.finishTyping() } }
                .task(id: text) { await model.checkCaptions(text, of: video) }
                .accessibilityIdentifier("captions")
            if let line = model.captionProblems[video.key] {
                Text("Line \(line) has no time that can be used. Write each time like this: 00:00:01.000 --> 00:00:04.000")
                    .ouxFont(.small).foregroundStyle(OUX.danger)
            }
            Text("Captions written on this Mac can be wrong. Play the video and correct them before you mark them as checked. The first time, macOS may download a speech model from Apple. The video stays on this Mac.")
                .ouxFont(.small).foregroundStyle(OUX.textMuted)
        }
    }
}

/// Names for the columns that have none, in the tables on one slide.
private struct HeadingFields: View {
    @Environment(AppModel.self) private var model
    let slide: Int
    var focus: FocusState<ReviewFocus?>.Binding

    var body: some View {
        let gaps = model.missingHeadings(on: slide)
        if let first = gaps.first {
            let isOneTable = gaps.allSatisfy { $0.table == first.table }
            ForEach(gaps, id: \.key) { gap in
                let name = isOneTable ? String(localized: "Heading for column \(gap.column)") : String(localized: "Heading for column \(gap.column) of table \(gap.table)")
                let help = gap.values.isEmpty ? String(localized: "This column is empty.") : String(localized: "In this column: \(gap.values.prefix(3).formatted(.list(type: .and, width: .narrow)))")
                VStack(alignment: .leading, spacing: OUX.space1) {
                    Text(verbatim: name).ouxFont(.body, weight: .semibold).accessibilityHidden(true)
                    field(gap, name, help, isFirst: gap == first)
                    Text(verbatim: help).ouxFont(.small).foregroundStyle(OUX.textMuted).accessibilityHidden(true)
                }
            }
            if gaps.contains(where: { model.writtenHeadings.contains($0.key) }) {
                Text("Written on this Mac by Apple Intelligence. Check each heading before you use it.").ouxFont(.small).foregroundStyle(OUX.textMuted)
            }
            Button { model.useHeadings(on: slide) } label: { Text("Use These Headings").controlText() }
                .controlSize(.large)
                .disabled(!model.canUseHeadings(on: slide))
                .accessibilityHint(model.canUseHeadings(on: slide) ? "" : String(localized: "Write a heading for each column listed here."))
                .accessibilityIdentifier("use-headings")
        }
    }

    @ViewBuilder private func field(_ gap: TableHeading, _ name: String, _ help: String, isFirst: Bool) -> some View {
        let field = TextField(text: Binding(get: { model.heading(gap) }, set: { model.typeHeading($0, for: gap) })) { Text(verbatim: name) }
            .labelsHidden()
            .textFieldStyle(.roundedBorder)
            .accessibilityHint(Text(verbatim: help))
            .accessibilityIdentifier("heading-\(gap.column)")
        if isFirst { field.focused(focus, equals: .field) } else { field }
    }
}

private struct AltTextField: View {
    @Environment(AppModel.self) private var model
    let image: ImageInfo
    /// The same name as in the list.
    let name: String
    var focus: FocusState<ReviewFocus?>.Binding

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
    private var isEmpty: Bool { !decision.decorative && decision.text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }

    var body: some View {
        TextField("Alt text for slide \(image.slide), \(name)", text: text, axis: .vertical)
            .lineLimit(2...5)
            .textFieldStyle(.roundedBorder)
            .disabled(decision.decorative)
            .focused(focus, equals: .field)
            .returnAddsLine()
            .onChange(of: focus.wrappedValue) { if focus.wrappedValue != .field { model.finishTyping() } }
        Text(isEmpty
             ? (model.altTextProgress != nil && model.altText[image.key] == nil
                ? String(localized: "A description is still being written. You can write your own now.")
                : String(localized: "Write alt text, or mark the picture as decorative."))
             : String(localized: "Describe what the image is for, not every detail."))
            .ouxFont(.small).foregroundStyle(OUX.textMuted)
        Toggle("Decorative image (screen readers skip it)", isOn: Binding(
            get: { decision.decorative },
            // A different answer, so the old tick no longer covers it.
            set: { on in
                var new = decision
                new.decorative = on
                new.reviewed = false
                model.undoable(model.name(of: "alt-text")) { model.altText[image.key] = new }
            }
        ))
        .toggleStyle(.squashCheckbox)
        // Last, so in a small window the words are in view before the button that uses them.
        if let thumbnail = model.thumbnails[image.key] {
            Image(nsImage: thumbnail).resizable().scaledToFit()
                .frame(maxWidth: 160, maxHeight: 80, alignment: .leading)
                .accessibilityHidden(true)
        }
    }
}

private struct TitleField: View {
    @Environment(AppModel.self) private var model
    let slide: String
    var focus: FocusState<ReviewFocus?>.Binding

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
        TextField("Title for slide \(slide)", text: text)
            .textFieldStyle(.roundedBorder)
            .focused(focus, equals: .field)
            .onChange(of: focus.wrappedValue) { if focus.wrappedValue != .field { model.finishTyping() } }
        Text("Added titles sit just above the slide, so screen readers find them but the layout does not change.")
            .ouxFont(.small).foregroundStyle(OUX.textMuted)
    }
}

/// The prompts for one slide, one on each line.
private struct SpeakingPromptsField: View {
    @Environment(AppModel.self) private var model
    let item: Item
    var focus: FocusState<ReviewFocus?>.Binding

    private var isWorking: Bool { model.promptTask != nil }

    var body: some View {
        TextField("Speaking prompts for slide \(item.slide)", text: Binding(get: { model.prompts(for: item) }, set: { model.typePrompts($0, for: item) }),
                  prompt: Text(verbatim: item.suggestion ?? ""), axis: .vertical)
            .lineLimit(3...10)
            .textFieldStyle(.roundedBorder)
            .returnAddsLine()
            .focused(focus, equals: .field)
            .onChange(of: focus.wrappedValue) { if focus.wrappedValue != .field { model.finishTyping() } }
            // Alt text checked since the copy was made changes the prompts.
            .onAppear { model.buildPreviewSoon() }
            .accessibilityIdentifier("speaking-prompts")
        Text("Write each prompt on its own line. They go at the top of this slide’s speaker notes, above your own.")
            .ouxFont(.small).foregroundStyle(OUX.textMuted)
        // Only a description can be reworded. A plain reminder has no colon.
        if OnDeviceIntelligence.isOn, model.prompts(for: item).contains(": ") {
            Button { model.rewordPrompts(for: item) } label: {
                WorkingLabel(title: String(localized: "Make Easier to Say"), workingTitle: String(localized: "Rewording…"), isWorking: isWorking)
            }
            .controlSize(.large)
            .disabled(isWorking)
            .accessibilityIdentifier("reword-prompts")
            Text(model.promptProblem == item.id ? AppModel.promptFailure
                 : String(localized: "Apple Intelligence rewords your descriptions on this Mac. Check that each one still says what the slide shows."))
                .ouxFont(.small).foregroundStyle(model.promptProblem == item.id ? OUX.danger : OUX.textMuted)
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
        .controlSize(.large)
        .squashOnChange(of: isChecked)
        .disabled(!isChecked && !canCheck)
        // Visible label starts the accessible name (SC 2.5.3).
        .accessibilityLabel("\(isChecked ? String(localized: "Checked") : String(localized: "Mark as Checked")), \(what)")
        .accessibilityHint(isChecked ? "Click to mark it as not checked." : "")
        .help(isChecked ? "Click again to mark as not checked" : "Mark as checked")
    }
}
