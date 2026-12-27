// SPDX-License-Identifier: GPL-3.0-or-later
// Alt text and slide titles, one at a time: a list of what there is to check
// on the leading side and the open one, large, beside it. Used by both modes.

import SwiftUI

struct ChecksSheet: View {
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @Environment(\.ouxTextScale) private var scale
    /// What there was to check when the sheet opened, so nothing leaves the
    /// list while it is being worked on.
    @State private var checks: [Check]
    // Edits are kept here, so Cancel leaves the preview and export unchanged.
    @State private var alt: [String: AltTextDecision]
    @State private var titles: [String: TitleDecision]
    /// The checks the person has answered or typed in, by id. Suggestions
    /// still being written are added to the others as they arrive.
    @State private var touched: Set<String> = []
    @State private var current: String
    @FocusState private var textFocused: Bool

    private enum Check: Identifiable {
        case image(ImageInfo), title(String)

        var id: String {
            switch self {
            case .image(let image): "image-\(image.key)"
            case .title(let slide): "title-\(slide)"
            }
        }
        var slide: Int {
            switch self {
            case .image(let image): image.slide
            case .title(let slide): Int(slide) ?? 0
            }
        }
        var shortName: String {
            switch self {
            case .image(let image): String(localized: "Slide \(image.slide)")
            case .title: name
            }
        }
        var name: String {
            switch self {
            case .image(let image): String(localized: "Slide \(image.slide) · \(image.name)")
            case .title(let slide): String(localized: "Slide \(slide) title")
            }
        }
    }

    /// `images` and `titleSlides` are the ones not checked yet. Images with
    /// no alt text at all come first.
    init(images: [ImageInfo], titleSlides: [String], alt: [String: AltTextDecision], titles: [String: TitleDecision]) {
        func isMissing(_ image: ImageInfo) -> Bool { alt[image.key].map { !$0.decorative && $0.text.isBlank } ?? true }
        let checks = (images.filter(isMissing) + images.filter { !isMissing($0) }).map(Check.image)
            + titleSlides.sorted { (Int($0) ?? 0) < (Int($1) ?? 0) }.map(Check.title)
        _checks = State(initialValue: checks)
        _alt = State(initialValue: alt)
        _titles = State(initialValue: titles)
        _current = State(initialValue: checks.first?.id ?? "")
    }

    private var index: Int { checks.firstIndex { $0.id == current } ?? 0 }
    private var doneCount: Int { checks.filter(isDone).count }

    private func isDone(_ check: Check) -> Bool {
        switch check {
        case .image(let image): alt[image.key]?.reviewed == true
        case .title(let slide): titles[slide]?.reviewed == true
        }
    }

    /// There is something to use: words, or a mark that the image is decorative.
    private func canUse(_ check: Check) -> Bool {
        switch check {
        case .image(let image): alt[image.key].map { $0.decorative || !$0.text.isBlank } ?? false
        case .title(let slide): !(titles[slide]?.text ?? "").isBlank
        }
    }

    /// The next one still to do after this one, going round to the start.
    private var nextToDo: Check? {
        (checks.dropFirst(index + 1) + checks.prefix(index)).first { !isDone($0) }
    }

    var body: some View {
        VStack(spacing: 0) {
            VStack(alignment: .leading, spacing: OUX.space2) {
                Text("Alt text and slide titles").ouxFont(.heading).accessibilityAddTraits(.isHeader)
                if !isLargeText { intro }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(OUX.space5)
            Divider()
            HStack(alignment: .top, spacing: 0) {
                list.frame(width: 220 * min(scale, 1.4))
                Divider()
                ScrollView {
                    if checks.indices.contains(index) {
                        VStack(alignment: .leading, spacing: OUX.space5) {
                            detail(checks[index])
                            if isLargeText { intro }
                        }
                        .id(current)
                        .padding(OUX.space5)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    }
                }
            }
            Divider()
            buttons.padding(OUX.space4)
        }
        .frame(minWidth: 860, idealWidth: 1040, minHeight: 600, idealHeight: 700)
        .onAppear { textFocused = true }
        .onChange(of: model.altText) { _, new in
            for case .image(let image) in checks where !touched.contains(Check.image(image).id) { alt[image.key] = new[image.key] }
        }
        .onChange(of: model.titles) { _, new in
            for case .title(let slide) in checks where !touched.contains(Check.title(slide).id) { titles[slide] = new[slide] }
        }
        // The next slide is made ready while this one is checked.
        .task(id: current) { if let nextToDo { _ = await model.originalSlide(nextToDo.slide) } }
    }

    /// Large text needs the height for the field, so the introduction goes
    /// under it and the picture is smaller.
    private var isLargeText: Bool { scale > 1.3 }
    private var pictureHeight: CGFloat { isLargeText ? 160 : 250 }

    private var intro: some View {
        Text("Add missing descriptions or check the suggestions. You can leave items for later.")
            .ouxFont(.body).foregroundStyle(OUX.textMuted)
            .fixedSize(horizontal: false, vertical: true)
    }

    // MARK: The list

    private var list: some View {
        ScrollViewReader { proxy in
            ScrollView {
                LazyVStack(spacing: OUX.space2) {
                    ForEach(checks) { check in row(check).id(check.id) }
                }
                .padding(OUX.space4)
            }
            .onChange(of: current, initial: true) { proxy.scrollTo(current) }
        }
    }

    private func row(_ check: Check) -> some View {
        let isCurrent = check.id == current
        let shape = RoundedRectangle(cornerRadius: OUX.radiusMedium)
        return Button { open(check) } label: {
            HStack(spacing: OUX.space3) {
                thumbnail(check)
                    .frame(width: 56, height: 40)
                    .clipShape(RoundedRectangle(cornerRadius: OUX.radiusSmall))
                VStack(alignment: .leading, spacing: 0) {
                    Text(verbatim: check.shortName).ouxFont(.body, weight: .semibold)
                    // A tick as well as green, so colour is not the only sign.
                    if isDone(check) {
                        Label("Done", systemImage: "checkmark").foregroundStyle(OUX.success)
                    } else {
                        Text("To do").foregroundStyle(OUX.textMuted)
                    }
                }
                .ouxFont(.small)
                Spacer(minLength: 0)
            }
            .padding(OUX.space2)
            .frame(maxWidth: .infinity, minHeight: OUX.targetMinimum, alignment: .leading)
            .background(shape.fill(isCurrent ? AnyShapeStyle(OUX.stepHighlight) : AnyShapeStyle(OUX.surface)))
            .overlay(shape.strokeBorder(isCurrent ? AnyShapeStyle(OUX.accentText) : AnyShapeStyle(OUX.edge), lineWidth: isCurrent ? 1.5 : 1))
            .contentShape(shape)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(Text(verbatim: check.name))
        .accessibilityValue(isDone(check) ? String(localized: "Done") : String(localized: "To do"))
        .accessibilityAddTraits(isCurrent ? .isSelected : [])
    }

    @ViewBuilder
    private func thumbnail(_ check: Check) -> some View {
        switch check {
        case .image(let image):
            if let small = model.thumbnails[image.key] {
                Image(nsImage: small).resizable().scaledToFill()
            } else {
                symbol(image.kind == "chart" ? "chart.bar" : "photo")
            }
        case .title:
            symbol("textformat")
        }
    }

    private func symbol(_ name: String) -> some View {
        Image(systemName: name)
            .foregroundStyle(OUX.textMuted)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(OUX.surfaceSunken)
    }

    // MARK: The open one

    @ViewBuilder
    private func detail(_ check: Check) -> some View {
        VStack(alignment: .leading, spacing: OUX.space3) {
            Text(verbatim: check.name).ouxFont(.bodyLarge, weight: .bold).accessibilityAddTraits(.isHeader)
            switch check {
            case .image(let image): imageDetail(image)
            case .title(let slide): titleDetail(slide)
            }
        }
    }

    @ViewBuilder
    private func imageDetail(_ image: ImageInfo) -> some View {
        let key = image.key
        let value = alt[key] ?? AltTextDecision(text: "", decorative: false, reviewed: false)
        PictureOnSlide(image: image, height: pictureHeight)
        TextField("Alt text for slide \(image.slide), \(image.name)", text: Binding(
            get: { value.text },
            // New words have not been checked yet.
            set: { answer(image, AltTextDecision(text: $0, decorative: false, reviewed: false)) }
        ), axis: .vertical)
            .lineLimit(2...5)
            .textFieldStyle(.roundedBorder)
            .focused($textFocused)
            .disabled(value.decorative)
        Text(model.altTextProgress != nil && alt[key] == nil
             ? String(localized: "A description is still being written. You can write your own now.")
             : String(localized: "Describe what the image is for, not every detail."))
            .ouxFont(.small).foregroundStyle(OUX.textMuted)
        Toggle("Decorative image (screen readers skip it)", isOn: Binding(
            get: { value.decorative },
            set: { answer(image, AltTextDecision(text: value.text, decorative: $0, reviewed: $0)) }
        ))
        .toggleStyle(.squashCheckbox)
    }

    @ViewBuilder
    private func titleDetail(_ slide: String) -> some View {
        WholeSlide(number: Int(slide) ?? 1, height: pictureHeight)
        TextField("Title for slide \(slide)", text: Binding(
            get: { titles[slide]?.text ?? "" },
            set: {
                touched.insert(Check.title(slide).id)
                titles[slide] = TitleDecision(text: $0, reviewed: false)
            }
        ))
        .textFieldStyle(.roundedBorder)
        .focused($textFocused)
        Text("Added titles sit just above the slide, so screen readers find them but the layout does not change.")
            .ouxFont(.small).foregroundStyle(OUX.textMuted)
            .fixedSize(horizontal: false, vertical: true)
    }

    private func answer(_ image: ImageInfo, _ decision: AltTextDecision) {
        // A text field can set the words it already shows.
        if alt[image.key]?.text ?? "" == decision.text, alt[image.key]?.decorative ?? false == decision.decorative { return }
        touched.insert(Check.image(image).id)
        alt[image.key] = decision
    }

    // MARK: Buttons

    private var buttons: some View {
        WrapRow(packing: .trailing) {
            Text("\(doneCount) of \(checks.count) checked")
                .ouxFont(.small).monospacedDigit().foregroundStyle(OUX.textMuted)
            Button { dismiss() } label: { Text("Cancel").controlText() }
                .keyboardShortcut(.cancelAction)
            Button(action: saveAndClose) { Text("Save and Close").controlText() }
            if let nextToDo {
                Button { open(nextToDo) } label: { Text("Skip for Now").controlText() }
            }
            Button(action: use) {
                Text(nextToDo == nil ? String(localized: "Use and Finish") : String(localized: "Use and Go to Next")).controlText()
            }
            .prominentButton()
            .keyboardShortcut(.defaultAction)
            .disabled(!checks.indices.contains(index) || !canUse(checks[index]))
        }
        .controlSize(.large)
    }

    private func open(_ check: Check) {
        current = check.id
        // The field exists from the next update, so focus it then.
        Task { @MainActor in textFocused = true }
        model.announce(check.name)
    }

    /// The person has checked this one: on to the next, or finish.
    private func use() {
        let next = nextToDo
        touched.insert(checks[index].id)
        switch checks[index] {
        case .image(let image): alt[image.key]?.reviewed = true
        case .title(let slide): titles[slide]?.reviewed = true
        }
        if let next { open(next) } else { saveAndClose() }
    }

    private func saveAndClose() {
        model.undoable(String(localized: "Alt text and slide titles")) { save() }
        dismiss()
        Task { await model.buildPreview() }
    }

    private func save() {
        for check in checks where touched.contains(check.id) {
            switch check {
            case .image(let image):
                guard var value = alt[image.key] else { continue }
                value.text = value.decorative ? "" : value.text.trimmingCharacters(in: .whitespacesAndNewlines)
                // Emptied on purpose: the suggestion was wrong, so it must
                // not be saved. The image counts as missing alt text.
                model.altText[image.key] = value.decorative || !value.text.isEmpty ? value : nil
            case .title(let slide):
                guard let value = titles[slide] else { continue }
                if value.text.isBlank {
                    // Every slide needs a title, so the app's own one returns.
                    let own = model.analysis?.titles.first { String($0.slide) == slide }?.suggestion ?? ""
                    model.titles[slide] = TitleDecision(text: own, reviewed: false)
                } else {
                    model.titles[slide] = value
                }
            }
        }
    }
}

private extension String {
    var isBlank: Bool { trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
}

/// The picture beside the slide it is on, as in the web version, because alt
/// text says what a picture is for there. A chart or diagram is not a picture
/// in the file, so only its slide shows, larger.
private struct PictureOnSlide: View {
    @Environment(AppModel.self) private var model
    let image: ImageInfo
    let height: CGFloat
    @State private var picture: NSImage?
    @State private var isMissing = false

    var body: some View {
        if isMissing || image.mediaPath == nil {
            WholeSlide(number: image.slide, height: height)
        } else {
            HStack(alignment: .top, spacing: OUX.space4) {
                captioned(String(localized: "The image")) {
                    Group {
                        // The small copy from the lists shows until the sharp
                        // one has been read from the deck.
                        if let shown = picture ?? model.thumbnails[image.key] {
                            Image(nsImage: shown).resizable().scaledToFit()
                        } else {
                            Color.clear
                        }
                    }
                    .padding(OUX.space3)
                    .frame(maxWidth: .infinity)
                    .frame(height: height)
                    .background(OUX.surfaceSunken, in: RoundedRectangle(cornerRadius: OUX.radiusMedium))
                }
                captioned(String(localized: "Slide \(image.slide)")) {
                    WholeSlide(number: image.slide, height: height)
                }
                // The slide holds more, so it gets the room it needs first.
                .layoutPriority(1)
            }
            .accessibilityHidden(true)
            .task {
                picture = await model.largePicture(for: image)
                isMissing = picture == nil && model.thumbnails[image.key] == nil
            }
        }
    }

    private func captioned(_ caption: String, @ViewBuilder _ content: () -> some View) -> some View {
        VStack(alignment: .leading, spacing: OUX.space1) {
            content()
            Text(verbatim: caption).ouxFont(.small).foregroundStyle(OUX.textMuted)
        }
    }
}

/// The original slide, as large as fits the width and height it is given.
private struct WholeSlide: View {
    @Environment(AppModel.self) private var model
    let number: Int
    let height: CGFloat
    /// The slide in the copy, not the original one.
    var inCopy = false
    @State private var url: URL?
    @State private var aspect: CGFloat = 16.0 / 9.0

    var body: some View {
        // The box has the slide's own shape, so its edge is the slide's edge.
        let shape = RoundedRectangle(cornerRadius: OUX.radiusMedium)
        QuickLookView(url: url)
            .aspectRatio(aspect, contentMode: .fit)
            .frame(maxWidth: height * aspect, maxHeight: height)
            .background(OUX.surfaceSunken)
            .clipShape(shape)
            .overlay(shape.strokeBorder(OUX.border))
            .accessibilityHidden(true)
            .task {
                guard let slide = inCopy ? await model.copiedSlide(number) : await model.originalSlide(number) else { return }
                if let own = await Task.detached(operation: { SlideSize.aspect(ofPresentationAt: slide) }).value { aspect = own }
                url = slide
            }
    }
}

/// Everything else that Automatic leaves for a person, a slide at a time: the
/// slides with something to check on the leading side, and the open one, as it
/// is in the copy, with a box to tick for each thing.
struct OtherChecksSheet: View {
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @Environment(\.ouxTextScale) private var scale
    let title: String
    /// What there was to check when the sheet opened, so nothing leaves the
    /// list while it is being worked on.
    @State private var items: [Item]
    // Ticks are kept here, so Cancel changes nothing.
    @State private var ticked: Set<String> = []
    @State private var current: Int

    init(title: String = String(localized: "Other items to check"), items: [Item]) {
        self.title = title
        let sorted = items.sorted { ($0.slide, $0.checkId) < ($1.slide, $1.checkId) }
        _items = State(initialValue: sorted)
        _current = State(initialValue: sorted.first.map(Self.slide(of:)) ?? 1)
    }

    /// The whole deck's (slide 0) are listed with slide 1.
    private static func slide(of item: Item) -> Int { max(item.slide, 1) }

    private var slides: [Int] { Array(Set(items.map(Self.slide(of:)))).sorted() }
    private func items(on slide: Int) -> [Item] { items.filter { Self.slide(of: $0) == slide } }
    private func isDone(_ slide: Int) -> Bool { items(on: slide).allSatisfy { ticked.contains($0.id) } }
    /// Counted as every other screen counts them. Those outside the profile
    /// are in no total, so each is one.
    private func count(_ items: [Item]) -> Int { items.reduce(0) { $0 + max($1.left, 1) } }
    /// The next slide still to do after this one, going round to the start.
    private var next: Int? {
        let others = slides.filter { $0 != current && !isDone($0) }
        return others.first { $0 > current } ?? others.first
    }

    var body: some View {
        VStack(spacing: 0) {
            VStack(alignment: .leading, spacing: OUX.space2) {
                Text(verbatim: title).ouxFont(.heading).accessibilityAddTraits(.isHeader)
                Text("Tick each one when you have looked at it. To change something, edit your saved copy.")
                    .ouxFont(.body).foregroundStyle(OUX.textMuted)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(OUX.space5)
            Divider()
            HStack(alignment: .top, spacing: 0) {
                list.frame(width: 180 * min(scale, 1.4))
                Divider()
                ScrollView {
                    detail
                        .id(current)
                        .padding(OUX.space5)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
            }
            Divider()
            buttons.padding(OUX.space4)
        }
        .frame(minWidth: 860, idealWidth: 1040, minHeight: 600, idealHeight: 700)
        // The next slide is made ready while this one is checked.
        .task(id: current) { if let next { _ = await model.copiedSlide(next) } }
    }

    private var list: some View {
        ScrollViewReader { proxy in
            ScrollView {
                LazyVStack(spacing: OUX.space2) {
                    ForEach(slides, id: \.self) { slide in row(slide).id(slide) }
                }
                .padding(OUX.space4)
            }
            .onChange(of: current) { proxy.scrollTo(current) }
        }
    }

    private func row(_ slide: Int) -> some View {
        let isCurrent = slide == current
        let shape = RoundedRectangle(cornerRadius: OUX.radiusMedium)
        return Button { open(slide) } label: {
            VStack(alignment: .leading, spacing: 0) {
                Text("Slide \(slide)").ouxFont(.body, weight: .semibold)
                // A tick as well as green, so colour is not the only sign.
                Group {
                    if isDone(slide) {
                        Label("Done", systemImage: "checkmark").foregroundStyle(OUX.success)
                    } else {
                        Text("To do").foregroundStyle(OUX.textMuted)
                    }
                }
                .ouxFont(.small)
            }
            .padding(.horizontal, OUX.space3)
            .padding(.vertical, OUX.space2)
            .frame(maxWidth: .infinity, minHeight: OUX.targetMinimum, alignment: .leading)
            .background(shape.fill(isCurrent ? AnyShapeStyle(OUX.stepHighlight) : AnyShapeStyle(OUX.surface)))
            .overlay(shape.strokeBorder(isCurrent ? AnyShapeStyle(OUX.accentText) : AnyShapeStyle(OUX.edge), lineWidth: isCurrent ? 1.5 : 1))
            .contentShape(shape)
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isCurrent ? .isSelected : [])
    }

    private var detail: some View {
        VStack(alignment: .leading, spacing: OUX.space4) {
            WrapRow(spacing: OUX.space2, lineSpacing: 0) {
                Text("Slide \(current)").ouxFont(.bodyLarge, weight: .bold).accessibilityAddTraits(.isHeader)
                Text("Your accessible copy").ouxFont(.small).foregroundStyle(OUX.textMuted)
            }
            WholeSlide(number: current, height: scale > 1.3 ? 180 : 300, inCopy: true)
            ForEach(items(on: current)) { item in
                Toggle(isOn: Binding(
                    get: { ticked.contains(item.id) },
                    set: { on in if on { ticked.insert(item.id) } else { ticked.remove(item.id) } }
                )) {
                    VStack(alignment: .leading, spacing: OUX.space1) {
                        Text(verbatim: title(of: item)).ouxFont(.body, weight: .semibold)
                        Text(item.detail.regionalSpelling).ouxFont(.small).foregroundStyle(OUX.textMuted)
                    }
                    .multilineTextAlignment(.leading)
                }
                .toggleStyle(.squashCheckbox)
            }
        }
    }

    private func title(of item: Item) -> String {
        let name = model.name(of: item.checkId)
        return item.slide == 0 ? "\(String(localized: "Whole presentation")) · \(name)" : name
    }

    private var buttons: some View {
        WrapRow(packing: .trailing) {
            Text("\(count(items.filter { ticked.contains($0.id) })) of \(count(items)) checked")
                .ouxFont(.small).monospacedDigit().foregroundStyle(OUX.textMuted)
            Button { dismiss() } label: { Text("Cancel").controlText() }
                .keyboardShortcut(.cancelAction)
            if let next {
                saveButton
                Button { open(next) } label: { Text("Next Slide").controlText() }
                    .prominentButton()
                    .keyboardShortcut(.defaultAction)
            } else {
                saveButton
                    .prominentButton()
                    .keyboardShortcut(.defaultAction)
            }
        }
        .controlSize(.large)
    }

    private var saveButton: some View {
        Button {
            model.tickOff(items.filter { ticked.contains($0.id) })
            dismiss()
        } label: { Text("Save and Close").controlText() }
            .accessibilityIdentifier("others-save")
    }

    private func open(_ slide: Int) {
        current = slide
        model.announce(String(localized: "Slide \(slide)"))
    }
}
