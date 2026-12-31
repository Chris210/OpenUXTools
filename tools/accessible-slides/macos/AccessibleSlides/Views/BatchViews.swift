// SPDX-License-Identifier: GPL-3.0-or-later
// Who the copies of one presentation, or of a whole folder, are for (Review
// Each Change), then the list of copies made together, which both modes share.

import AppKit
import SwiftUI

/// Step 2 of Review Each Change. One presentation goes on to be reviewed with
/// every change its profiles need. A folder is copied straight away.
struct CopiesSetupView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.ouxTextScale) private var scale
    /// Nil when one presentation is open.
    let batch: Batch?
    @State private var isTargeted = false
    @State private var showsLeftOut = false

    private var all: [CopyProfile] { model.copyProfiles(with: model.ticked) }
    private var copies: [CopyProfile] { model.copies(for: model.ticked) }

    var body: some View {
        @Bindable var model = model
        VStack(alignment: .leading, spacing: OUX.space5) {
            PageHeading(
                // A folder has no more steps: its copies are made next.
                stepLabel: batch == nil ? ProStep.profiles.label : nil,
                title: String(localized: "Make accessible copies"),
                intro: batch == nil
                    ? String(localized: "Choose who the copies are for. You then review every change they need, and export a copy for each profile.")
                    : String(localized: "Choose who the copies are for and which files to use. Your originals stay as they are.")
            )
            ConvertedFromPDFNote()
            if let problem = batch?.problem {
                Callout(symbol: "exclamationmark.triangle", text: problem)
            }
            // One above the other where they do not fit side by side.
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 380 * scale), spacing: OUX.space4, alignment: .top)], alignment: .leading, spacing: OUX.space4) {
                section(String(localized: "Who are the copies for?")) {
                    ProfileTicks(ticked: $model.ticked)
                    Button { model.ticked = Set(all.flatMap(\.choices)) } label: { Text("Select All").controlText() }
                        .accessibilityIdentifier("select-all-profiles")
                        .controlSize(.large)
                        .disabled(model.ticked.isSuperset(of: all.flatMap(\.choices)))
                }
                VStack(alignment: .leading, spacing: OUX.space4) {
                    section(String(localized: "Copies to make: \(copies.count * (batch?.files.count ?? 1))")) {
                        copyList
                        PlaceMenu(ticked: $model.ticked)
                    }
                    if let batch { section(String(localized: "Which files?")) { fileList(batch) } }
                }
            }
            if batch != nil {
                Text("Choose Preview beside a copy to compare the slides, check what is left and export a new copy.")
                    .ouxFont(.body)
                    .foregroundStyle(OUX.textMuted)
            }
            if let batch {
                StepActions(nextTitle: String(localized: "Make Copies"),
                            nextDisabled: batch.isLooking || batch.files.isEmpty || copies.isEmpty,
                            back: model.closeBatch, next: { batch.start(for: copies) })
            } else {
                StepActions(nextTitle: String(localized: "Continue"), nextDisabled: copies.isEmpty,
                            isWorking: model.isBusy, workingTitle: String(localized: "Checking slides"),
                            back: { model.back() }, next: model.reviewTickedProfiles)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    /// Named before they are made, so the copy for everyone is no surprise at the end.
    @ViewBuilder private var copyList: some View {
        // The same gap as the ticks beside it, so the two lists keep in line.
        VStack(alignment: .leading, spacing: OUX.space3) {
            ForEach(copies) { copy in
                Label { Text(verbatim: copy.name) } icon: { Image(systemName: "doc").foregroundStyle(OUX.textMuted).accessibilityHidden(true) }
            }
        }
        .accessibilityElement(children: .combine)
        ProfileNotes(ticked: model.ticked)
    }

    private func section(_ title: String, @ViewBuilder content: () -> some View) -> some View {
        Card {
            VStack(alignment: .leading, spacing: OUX.space3) {
                GroupHeading(title: title)
                content()
            }
            .ouxFont(.body)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(OUX.space4)
        }
        .accessibilityElement(children: .contain)
    }

    // MARK: Files

    private func folders(_ batch: Batch) -> [URL] { batch.chosen.filter(FolderScan.isFolder) }

    private func fileList(_ batch: Batch) -> some View {
        VStack(alignment: .leading, spacing: OUX.space3) {
            ForEach(folders(batch), id: \.self) { path($0) }
            Button(action: model.chooseFile) { Text("Choose Files or a Folder…").controlText() }
                .controlSize(.large)
            if batch.isLooking {
                HStack(spacing: OUX.space2) {
                    ProgressView().controlSize(.small).accessibilityHidden(true)
                    Text("Looking for presentations…")
                }
            } else if !batch.chosen.isEmpty {
                foundFiles(batch)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .contentShape(Rectangle())
        .overlay {
            if isTargeted {
                RoundedRectangle(cornerRadius: OUX.radiusMedium).strokeBorder(OUX.accentText, lineWidth: 2).padding(-OUX.space2)
            }
        }
        // Dropping is never the only way (SC 2.5.7).
        .dropDestination(for: URL.self) { urls, _ in
            guard !urls.isEmpty else { return false }
            model.open(urls)
            return true
        } isTargeted: { isTargeted = $0 }
        .onChange(of: batch.isLooking) {
            if !batch.isLooking { model.announce(String(localized: "Presentations found: \(batch.found.files.count)")) }
        }
    }

    @ViewBuilder private func foundFiles(_ batch: Batch) -> some View {
        @Bindable var batch = batch
        if !folders(batch).isEmpty {
            Toggle("Include folders inside this one", isOn: $batch.includesSubfolders).toggleStyle(.squashCheckbox)
        }
        kinds(batch)
        if let place = batch.place {
            Divider()
            Text("Save copies in").fontWeight(.semibold)
            path(place.appendingPathComponent(CopyNames.folder))
            Button { if let place = AppModel.choosePlace(near: batch.place) { batch.savePlace = place } } label: { Text("Change…").controlText() }
                .controlSize(.large)
                .accessibilityLabel(Text(verbatim: "\(String(localized: "Change…")), \(String(localized: "Save copies in"))"))
        }
    }

    /// What was found, by kind of file.
    @ViewBuilder private func kinds(_ batch: Batch) -> some View {
        @Bindable var batch = batch
        Divider()
        Text("Presentations found: \(batch.found.files.count)").fontWeight(.semibold)
        ForEach(batch.types, id: \.type) { kind in
            // Product names, so not translated.
            Toggle(isOn: tick(kind.type, in: $batch.typesLeftOut, inverted: true)) {
                Text(verbatim: "\(name(of: kind.type)) (.\(kind.type)): \(kind.count.formatted())")
            }
            .toggleStyle(.squashCheckbox)
            .disabled(!kind.canOpen)
        }
        // Says which app is missing, so a greyed row is never a puzzle.
        if batch.types.contains(where: { !$0.canOpen }) { DropZone.formats }
        if !batch.found.leftOut.isEmpty {
            DisclosureGroup(isExpanded: $showsLeftOut) {
                VStack(alignment: .leading, spacing: OUX.space1) {
                    ForEach(batch.found.leftOut, id: \.self) { path($0) }
                }
                .ouxFont(.small)
                .frame(maxWidth: .infinity, alignment: .leading)
            } label: {
                Text("PDFs, files with macros and earlier copies are left out: \(batch.found.leftOut.count)")
            }
        }
    }

    private func name(of type: String) -> String {
        switch type {
        case "key": "Keynote"
        case "odp": "OpenDocument"
        case "dps", "dpt": "WPS Presentation"
        default: "PowerPoint"
        }
    }

    /// A path always reads left to right, in Arabic and Hebrew too.
    private func path(_ url: URL) -> some View {
        Text(verbatim: (url.path(percentEncoded: false) as NSString).abbreviatingWithTildeInPath)
            .environment(\.layoutDirection, .leftToRight)
            .fixedSize(horizontal: false, vertical: true)
    }
}

/// Every presentation with its copies: being made, saved or not saved.
struct BatchCopiesView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.ouxTextScale) private var scale
    let batch: Batch

    private var isRunning: Bool { batch.stage == .running }

    private var isOneCopy: Bool { batch.allCopies.count == 1 }

    private var title: String {
        if isRunning { return isOneCopy ? String(localized: "Making your copy") : String(localized: "Making your copies") }
        guard batch.savedCount == batch.allCopies.count else { return String(localized: "Some copies were not made") }
        if batch.needsPlace { return isOneCopy ? String(localized: "Your accessible copy is ready") : String(localized: "Your accessible copies are ready") }
        return isOneCopy ? String(localized: "Accessible copy saved") : String(localized: "Your copies are saved")
    }

    private var intro: String {
        // One copy has nothing to count.
        if isOneCopy, isRunning || batch.savedCount == 1 { return String(localized: "\(batch.items[0].file.url.lastPathComponent). Your original file is not changed.") }
        if batch.needsPlace { return String(localized: "Choose where to save the folder of copies.") }
        return isRunning ? String(localized: "Presentation \(batch.current) of \(batch.items.count). You can use other apps while EverySlide works.")
            : String(localized: "Copies saved: \(batch.savedCount) of \(batch.allCopies.count). Your originals have not changed.")
    }

    /// What needs a person comes first, once nothing is moving.
    private var items: [Batch.Item] {
        isRunning ? batch.items : batch.items.filter { !$0.problems.isEmpty } + batch.items.filter(\.problems.isEmpty)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space5) {
            PageHeading(title: title, intro: intro)
            if isRunning {
                ProgressView(value: batch.progress.fraction)
                    .progressViewStyle(.linear)
                    .animation(OUXMotion.glide, value: batch.progress.fraction)
                    // The words below say how far already.
                    .accessibilityHidden(true)
                TimeLeft(progress: batch.progress)
            } else if batch.failedCount > 0 {
                Button(action: batch.tryAgain) { Text("Try Again").controlText() }.controlSize(.large).disabled(model.isExporting)
            }
            ExportError()
            Card {
                LazyVStack(alignment: .leading, spacing: 0) {
                    ForEach(items) { item in
                        row(item)
                        if item.id != items.last?.id { CardDivider() }
                    }
                }
            }
            if !isRunning, batch.savedCount > 0 {
                VStack(alignment: .leading, spacing: OUX.space2) {
                    // Automatic has no list of files beforehand, so it is said here.
                    if !batch.found.leftOut.isEmpty { Text("PDFs, files with macros and earlier copies are left out: \(batch.found.leftOut.count)") }
                    if batch.types.contains(where: { !$0.canOpen }) { DropZone.formats }
                    Text("Suggested alt text and slide titles are left as comments on their slides for you to check.")
                    if !batch.needsPlace { Text("Choose Preview beside a copy to compare the slides, check what is left and export a new copy.") }
                }
                .ouxFont(.body)
                .foregroundStyle(OUX.textMuted)
            }
            if isRunning {
                StepActions(backTitle: String(localized: "Cancel"), nextTitle: String(localized: "Make Copies"),
                            isWorking: true, workingTitle: batch.isStopping ? String(localized: "Stopping…") : title,
                            back: batch.cancel, next: {})
            } else if batch.needsPlace {
                StepActions(backTitle: String(localized: "Cancel"),
                            nextTitle: isOneCopy ? String(localized: "Export Accessible Copy…") : String(localized: "Export Copies…"),
                            isWorking: model.isExporting, workingTitle: String(localized: "Exporting…"),
                            back: model.isExporting ? nil : model.closeBatch, next: model.saveCopies)
            } else {
                StepActions(backTitle: String(localized: "Show in Finder"), nextTitle: String(localized: "Done"),
                            back: batch.savedCount > 0 ? showInFinder : nil, next: model.closeBatch)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        // Said as it happens, as nothing moves the VoiceOver cursor (SC 4.1.3).
        .onChange(of: batch.current, initial: true) { if isRunning { model.announce(intro) } }
        .onChange(of: batch.stage) {
            model.announce(isRunning ? title : "\(title). \(intro)")
            // Asked straight away when all went well. The button is there for a second try.
            if batch.needsPlace, batch.savedCount == batch.allCopies.count { Task { model.saveCopies() } }
        }
        .onChange(of: batch.needsPlace) { if !isRunning, !batch.needsPlace { model.announce("\(title). \(intro)") } }
    }

    private func showInFinder() {
        if let folder = batch.folder { NSWorkspace.shared.activateFileViewerSelecting([folder]) }
    }

    @ViewBuilder private func row(_ item: Batch.Item) -> some View {
        let saved = isRunning || batch.needsPlace ? [] : item.copies.filter { if case .saved = $0.state { true } else { false } }
        Group {
            if saved.isEmpty {
                details(item)
            } else {
                TextWithControls(scale: scale, centred: true) {
                    details(item)
                    preview(saved, of: item.file.url)
                }
            }
        }
        .padding(OUX.space4)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    /// Several profiles change the slides differently, so the button asks which one to see.
    private func preview(_ copies: [Batch.Copy], of file: URL) -> some View {
        Group {
            if copies.count == 1 {
                Button { model.previewCopy(of: file, for: copies[0].id) } label: { Text("Preview").controlText() }
            } else {
                Menu {
                    ForEach(copies) { copy in
                        Button { model.previewCopy(of: file, for: copy.id) } label: { Text(verbatim: copy.profile.name).menuText() }
                    }
                } label: {
                    Text("Preview").controlText()
                }
            }
        }
        .controlSize(.large)
        .fixedSize()
        .accessibilityLabel(Text(verbatim: "\(String(localized: "Preview")), \(file.lastPathComponent)"))
        .accessibilityIdentifier("preview-copy")
    }

    private func details(_ item: Batch.Item) -> some View {
        VStack(alignment: .leading, spacing: OUX.space2) {
            VStack(alignment: .leading, spacing: 0) {
                Text(verbatim: item.file.url.lastPathComponent).ouxFont(.body, weight: .semibold)
                if !item.file.folder.isEmpty {
                    Text(verbatim: item.file.folder).ouxFont(.small).foregroundStyle(OUX.textMuted)
                }
            }
            WrapRow(spacing: OUX.space5) {
                ForEach(item.copies) { copy in state(of: copy) }
            }
            ForEach(item.problems, id: \.self) { problem in
                Text(LibreOfficeLink.text(problem)).ouxFont(.small).readableLinks()
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .accessibilityElement(children: .combine)
    }

    /// In words as well as a symbol and colour.
    private func state(of copy: Batch.Copy) -> some View {
        let (words, symbol, colour): (String, String, Color) = switch copy.state {
        case .waiting: isRunning ? (String(localized: "Waiting"), "clock", OUX.textMuted) : (String(localized: "Not made"), "minus.circle", OUX.textMuted)
        case .working: (String(localized: "In progress"), "arrow.triangle.2.circlepath", OUX.accentText)
        case .saved(let toCheck) where batch.asksAtEnd: ("\(String(localized: "Items to check")): \(toCheck.formatted())", "checkmark.circle", OUX.success)
        case .saved(let toCheck): (String(localized: "Saved. Items to check: \(toCheck)"), "checkmark.circle", OUX.success)
        case .failed: (String(localized: "Not saved"), "xmark.circle", OUX.danger)
        }
        return Label {
            Text(verbatim: copy.label == nil ? words : "\(copy.profile.name): \(words)").foregroundStyle(OUX.text)
        } icon: {
            Image(systemName: symbol).foregroundStyle(colour).accessibilityHidden(true)
        }
        .ouxFont(.body)
    }
}
