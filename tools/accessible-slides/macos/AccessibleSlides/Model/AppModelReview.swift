// SPDX-License-Identifier: GPL-3.0-or-later
// The one list in Preview: which item is open, what an answer does, and what
// the After slide outlines for it.

import SwiftUI

/// What is on screen in After. Set together with the slide itself, so an
/// outline is never drawn on another slide or part.
struct ShownSlide: Equatable {
    let slide: Int
    /// From 1.
    let part: Int
    let areas: [String: [SlideArea]]?
}

/// What a row's circle says.
enum ReviewState {
    case toDo, checked, fixed, undone

    var symbol: String {
        switch self {
        case .toDo: "circle"
        case .checked, .fixed: "checkmark.circle.fill"
        case .undone: "minus.circle"
        }
    }

    var label: String {
        switch self {
        case .toDo: String(localized: "To do")
        case .checked: String(localized: "Checked")
        case .fixed: String(localized: "Done")
        case .undone: String(localized: "Off")
        }
    }
}

extension AppModel {
    // MARK: The list

    var reviewPage: ReviewPage {
        ReviewPage(
            all: ReviewRow.all(images: analysis?.images ?? [], titles: titles.keys.compactMap { Int($0) }, items: preview?.items ?? [], undone: excluded,
                               wording: plainEnglish, checks: catalogue?.checks.map(\.id) ?? [], altTextOn: isOn("alt-text"), titlesOn: isOn("slide-titles")),
            index: ReviewIndex(review), filter: reviewFilter, listed: listedRows)
    }

    /// The one in the editor.
    var openRow: ReviewRow? { openRowID.flatMap { id in reviewPage.all.first { $0.id == id } } }

    var isReviewing: Bool { mode == .pro && step == .preview }

    /// Keeps what is in the list now in the list.
    func noteListed() {
        if isReviewing { listedRows = reviewPage.noted(listedRows) }
    }

    /// Lists what matches the choice now. Finished rows leave, but the open one stays.
    func startList() {
        listedRows = [:]
        if let openRowID, let row = reviewPage.all.first(where: { $0.id == openRowID }) { listedRows[row.id] = 0 }
        noteListed()
    }

    /// A choice in the Show menu, or a line on Export.
    func show(_ filter: ReviewFilter) {
        finishTyping()
        reviewFilter = filter
        openRowID = nil
        startList()
        openFirstRow()
    }

    /// Opens the first row with something to check, if none is open.
    func openFirstRow() {
        let page = reviewPage
        guard !page.all.contains(where: { $0.id == openRowID }), let row = page.next(after: nil) ?? page.rows.first else { return }
        open(row, announcing: false)
    }

    /// Opens a row, and shows its slide. For a split slide, that is the part
    /// with its first outline.
    func open(_ row: ReviewRow, announcing: Bool = true) {
        if openRowID != row.id { finishTyping() }
        openRowID = row.id
        // The list moves to a row only when it is opened, not when the slide changes.
        rowOpens += 1
        let parts = (preview?.areas?[row.areaKey] ?? []).map { $0.part + 1 }
        let isHere = row.slide == previewSlide
        guard !isHere || !(parts.isEmpty || parts.contains(previewPart)) else { return }
        Task { await showSlide(row.slide, part: parts.first ?? 1, announcing: announcing && !isHere) }
    }

    /// When a slide is shown, its first row to check opens, unless one of its rows is open.
    func openRow(onSlide slide: Int) {
        guard isReviewing else { return }
        let page = reviewPage
        if page.all.contains(where: { $0.id == openRowID && $0.slide == slide }) { return }
        openRowID = page.first(onSlide: slide)?.id
    }

    /// The row above or below the open one.
    func openRow(by step: Int) {
        let rows = reviewPage.rows
        if let index = rows.firstIndex(where: { $0.id == openRowID }) {
            guard rows.indices.contains(index + step) else { return }
            open(rows[index + step])
        } else {
            openNextRow()
        }
        rowSteps += 1
    }

    /// The next one to check, which may be one that was skipped.
    func openNextRow() {
        let page = reviewPage
        if let row = openRowID == nil ? page.next(afterSlide: previewSlide) : page.next(after: openRowID) { open(row) }
    }

    // MARK: Answers

    func state(of row: ReviewRow, in page: ReviewPage) -> ReviewState {
        switch row {
        case .image, .title: return page.index.left(row, in: .all) > 0 ? .toDo : .checked
        case .item(let item):
            if excluded.contains(item.id) { return .undone }
            if reviewed.contains(item.tick) { return .checked }
            // Redone, and the copy has not been made again yet.
            return item.status == .fixed || item.status == .excluded ? .fixed : .toDo
        case .wording(let wording): return isReplaced(wording) ? .fixed : .toDo
        }
    }

    /// There is something to use: words, or a mark that the picture is decorative.
    func canCheck(_ row: ReviewRow) -> Bool {
        switch row {
        case .image(let image, _): altText[image.key].map { $0.decorative || !$0.text.isBlank } ?? false
        case .title(let slide): !(titles["\(slide)"]?.text ?? "").isBlank
        case .item(let item): item.checkId != "captions" || !videosToCaption(on: item.slide).contains { captionProblems[$0.key] != nil }
        case .wording: false
        }
    }

    /// Alt text and ticks do not change how a slide looks, so the copy is not
    /// made again for them until it is needed (see `ensurePreview`).
    func setChecked(_ row: ReviewRow, _ on: Bool) {
        switch row {
        case .image(let image, _):
            undoable(name(of: "alt-text")) { altText[image.key]?.reviewed = on }
        case .title(let slide):
            undoable(name(of: "slide-titles")) { titles["\(slide)"]?.reviewed = on }
            buildPreviewSoon()
        case .item(let item):
            undoable(name(of: item.checkId)) {
                if on { reviewed.insert(item.tick) } else { reviewed.remove(item.tick) }
                if item.checkId == "captions" { setCaptionsChecked(on, slide: item.slide) }
            }
            // This copy was made with the tick, so it does not say how much is left.
            if !on, item.left == 0 { buildPreviewSoon() }
        case .wording: break
        }
    }

    /// The person has checked the open row: on to the next, or finished.
    func checkAndGoOn() {
        let page = reviewPage
        guard let row = openRow, canCheck(row) else { return }
        let next = page.next(after: row.id)
        setChecked(row, true)
        if let next {
            open(next, announcing: false)
            announce(String(localized: "Checked. \(reviewPage.left) left."))
        } else {
            finishedReviews += 1
            announce(String(localized: "Everything in this list is checked."))
        }
    }

    // MARK: Bigger changes, only when a person chooses them

    /// Takes up the offer made with an item, or takes it back.
    func toggleOffer(_ item: Item) {
        undoable(name(of: item.checkId)) { offers.formSymmetricDifference([item.id]) }
        announce(String(localized: "Done"))
        buildPreviewSoon()
    }

    /// The columns with no name in tables on a slide.
    func missingHeadings(on slide: Int) -> [TableHeading] { (analysis?.headings ?? []).filter { $0.slide == slide } }

    func heading(_ gap: TableHeading) -> String { headingDrafts[gap.key] ?? headings[gap.key] ?? "" }

    func typeHeading(_ text: String, for gap: TableHeading) {
        guard text != heading(gap) else { return }
        headingDrafts[gap.key] = text
        writtenHeadings.remove(gap.key)
    }

    /// A row only becomes a header row when every column of its table has a
    /// name. Another table can be left as it is.
    func canUseHeadings(on slide: Int) -> Bool {
        let tables = Dictionary(grouping: missingHeadings(on: slide), by: \.table).values.map { $0.map { !heading($0).isBlank } }
        return tables.contains { $0.contains(true) } && tables.allSatisfy { Set($0).count == 1 }
    }

    func useHeadings(on slide: Int) {
        guard canUseHeadings(on: slide) else { return }
        undoable(name(of: "table-headers")) {
            for gap in missingHeadings(on: slide) { headings[gap.key] = heading(gap).isBlank ? nil : heading(gap) }
        }
        for gap in missingHeadings(on: slide) { headingDrafts[gap.key] = nil }
        writtenHeadings.subtract(missingHeadings(on: slide).map(\.key))
        announce(String(localized: "Done"))
        buildPreviewSoon()
    }

    /// Drafts the missing headings with Apple Intelligence, if the person has
    /// turned it on. They wait in the boxes until the person uses them.
    func draftHeadings(_ result: AnalysisResult) async {
        guard OnDeviceIntelligence.isOn else { return }
        let slides = SlideContext.all(result.slides ?? [], hints: languageHints)
        for gap in result.headings where heading(gap).isEmpty {
            let text = await OnDeviceIntelligence.suggestHeading(for: gap, language: slides[gap.slide]?.language)
            // Another file may have been opened, or the person may have written one, meanwhile.
            if Task.isCancelled { return }
            if let text, heading(gap).isEmpty {
                headingDrafts[gap.key] = text
                writtenHeadings.insert(gap.key)
            }
        }
    }

    // MARK: Names

    func title(of row: ReviewRow) -> String {
        switch row {
        case .image(let image, let number): "\(name(of: "alt-text")) · \(image.kindLabel) \(number)"
        case .title: name(of: "slide-titles")
        case .item(let item): name(of: item.checkId)
        case .wording: name(of: "long-sentences")
        }
    }

    func place(of row: ReviewRow) -> String {
        if case .item(let item) = row, item.slide == 0 { return String(localized: "Whole presentation") }
        return String(localized: "Slide \(row.slide)")
    }

    // MARK: The outline on After

    /// The areas to outline on the slide in After, the words under it, and
    /// the same with the place for VoiceOver.
    var outline: (areas: [SlideArea], words: String, spoken: String) {
        guard let shown, let areas = shown.areas, let row = openRow, row.slide == shown.slide else { return ([], "", "") }
        let title = title(of: row)
        func only(_ words: String) -> ([SlideArea], String, String) { ([], words, words) }
        if case .item(let item) = row, excluded.contains(item.id) { return only(String(localized: "Undone: \(title)")) }
        guard let all = areas[row.areaKey] else { return only(String(localized: "Not visible on the slide: \(title)")) }
        if all.isEmpty { return only(String(localized: "Place not known: \(title)")) }
        let here = all.filter { $0.part == shown.part - 1 }
        guard let first = here.first else { return only(String(localized: "Not visible on the slide: \(title)")) }
        if here.count > 1 {
            let words = String(localized: "Outlined in \(here.count) places: \(title)")
            return (here, words, words)
        }
        let words = String(localized: "Outlined: \(title)")
        return (here, words, first.placeName.isEmpty ? words : "\(words), \(first.placeName)")
    }
}

private extension String {
    var isBlank: Bool { trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
}

extension ImageInfo {
    var kindLabel: String {
        switch kind {
        case "chart": String(localized: "Chart")
        case "diagram": String(localized: "Diagram")
        case "video": String(localized: "Video")
        case "equation": String(localized: "Equation")
        default: String(localized: "Picture")
        }
    }
}

private extension SlideArea {
    /// Empty for one that covers the slide, which has no place on it.
    var placeName: String {
        if w > 0.9, h > 0.9 { return "" }
        return switch MarkLayout.third(self) {
        case (0, 0): String(localized: "top left of the slide")
        case (1, 0): String(localized: "top of the slide")
        case (2, 0): String(localized: "top right of the slide")
        case (0, 1): String(localized: "left of the slide")
        case (2, 1): String(localized: "right of the slide")
        case (0, 2): String(localized: "bottom left of the slide")
        case (1, 2): String(localized: "bottom of the slide")
        case (2, 2): String(localized: "bottom right of the slide")
        default: String(localized: "middle of the slide")
        }
    }
}
