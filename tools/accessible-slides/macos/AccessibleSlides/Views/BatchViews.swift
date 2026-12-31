// SPDX-License-Identifier: GPL-3.0-or-later
// Automatic's copies: choosing the files and profiles, then the list of copies
// while they are made and when they are finished. One presentation and a whole
// folder take the same steps.

import AppKit
import SwiftUI

struct BatchSetupView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.ouxTextScale) private var scale
    @Bindable var batch: Batch
    @State private var isTargeted = false
    @State private var showsLeftOut = false

    /// The ticked profiles that still exist.
    private var profiles: [CopyProfile] { model.copyProfiles.filter { batch.profiles.contains($0.id) } }

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space5) {
            PageHeading(
                title: String(localized: "Make accessible copies"),
                intro: String(localized: "Choose who the copies are for and which files to use. Your originals stay as they are.")
            )
            if let problem = batch.problem {
                Callout(symbol: "exclamationmark.triangle", text: problem)
            }
            // One above the other where they do not fit side by side.
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 380 * scale), spacing: OUX.space4, alignment: .top)], alignment: .leading, spacing: OUX.space4) {
                section(String(localized: "Who are the copies for?")) { profileList }
                section(String(localized: "Which files?")) { fileList }
            }
            Text("Suggested alt text and slide titles are left as comments on their slides for you to check.")
                .ouxFont(.body)
                .foregroundStyle(OUX.textMuted)
            StepActions(
                nextTitle: String(localized: "Make Copies"),
                nextDisabled: batch.isLooking || batch.files.isEmpty || profiles.isEmpty,
                note: String(localized: "Copies to make: \(batch.files.count * profiles.count)"),
                back: model.closeBatch,
                next: { batch.start(for: profiles) }
            )
        }
        .frame(maxWidth: .infinity, alignment: .leading)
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

    // MARK: Profiles

    @ViewBuilder private var profileList: some View {
        let all = model.copyProfiles
        ForEach(all) { profile in
            Toggle(isOn: tick(profile.id, in: $batch.profiles)) {
                HStack(spacing: OUX.space2) {
                    Text(verbatim: profile.name)
                    if let colour = background(of: profile) {
                        Circle().fill(colour).strokeBorder(OUX.border)
                            .frame(width: 16, height: 16)
                            .accessibilityHidden(true)
                    }
                }
            }
            .toggleStyle(.squashCheckbox)
        }
        Button { batch.profiles = Set(all.map(\.id)) } label: { Text("Select All").controlText() }
            .accessibilityIdentifier("select-all-profiles")
            .controlSize(.large)
            .disabled(profiles.count == all.count)
        if all.contains(where: { background(of: $0) != nil }) {
            Text("A circle shows the background colour that the profile gives every slide.")
                .ouxFont(.small).foregroundStyle(OUX.textMuted)
        }
    }

    private func background(of profile: CopyProfile) -> Color? {
        guard let check = profile.catalogue.check("background-colour"), profile.enabled[check.id] ?? check.defaultOn,
              let rgb = SlideBackground(rawValue: profile.settings.backgroundColour)?.rgb else { return nil }
        return Color(red: rgb.r, green: rgb.g, blue: rgb.b)
    }

    private func tick<Value: Hashable>(_ value: Value, in set: Binding<Set<Value>>, inverted: Bool = false) -> Binding<Bool> {
        Binding(get: { set.wrappedValue.contains(value) != inverted },
                set: { if $0 != inverted { set.wrappedValue.insert(value) } else { set.wrappedValue.remove(value) } })
    }

    // MARK: Files

    private var folders: [URL] { batch.chosen.filter(FolderScan.isFolder) }

    /// One presentation on its own is named. There is nothing to count or untick.
    private var onlyFile: URL? {
        batch.chosen.count == 1 && folders.isEmpty && batch.files.count == 1 ? batch.chosen.first : nil
    }

    @ViewBuilder private var fileList: some View {
        VStack(alignment: .leading, spacing: OUX.space3) {
            if batch.chosen.isEmpty { Text("Drop presentations or a folder here") }
            ForEach(onlyFile.map { [$0] } ?? folders, id: \.self) { path($0) }
            Button(action: model.chooseFile) { Text("Choose Files or a Folder…").controlText() }
                .controlSize(.large)
            if batch.isLooking {
                HStack(spacing: OUX.space2) {
                    ProgressView().controlSize(.small).accessibilityHidden(true)
                    Text("Looking for presentations…")
                }
            } else if !batch.chosen.isEmpty {
                foundFiles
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

    @ViewBuilder private var foundFiles: some View {
        if !folders.isEmpty {
            Toggle("Include folders inside this one", isOn: $batch.includesSubfolders).toggleStyle(.squashCheckbox)
        }
        if onlyFile == nil { kinds }
        if let place = batch.place {
            Divider()
            Text("Save copies in").fontWeight(.semibold)
            path(place.appendingPathComponent(CopyNames.folder))
            Button { choosePlace() } label: { Text("Change…").controlText() }
                .controlSize(.large)
                .accessibilityLabel(Text(verbatim: "\(String(localized: "Change…")), \(String(localized: "Save copies in"))"))
        }
    }

    /// What was found, by kind of file.
    @ViewBuilder private var kinds: some View {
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

    private func choosePlace() {
        let panel = NSOpenPanel()
        panel.canChooseFiles = false
        panel.canChooseDirectories = true
        panel.canCreateDirectories = true
        panel.directoryURL = batch.place
        panel.prompt = String(localized: "Choose")
        if panel.runModal() == .OK { batch.savePlace = panel.url }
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
        return isOneCopy ? String(localized: "Accessible copy saved") : String(localized: "Your copies are saved")
    }

    private var intro: String {
        // One copy has nothing to count.
        if isOneCopy, isRunning || batch.savedCount == 1 { return String(localized: "\(batch.items[0].file.url.lastPathComponent). Your original file is not changed.") }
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
                // One copy has no steps to count, so its bar only shows that work goes on.
                ProgressView(value: isOneCopy ? nil : Double(batch.savedCount + batch.failedCount), total: Double(max(batch.allCopies.count, 1)))
                    .progressViewStyle(.linear)
                    .accessibilityLabel(title)
            } else if batch.failedCount > 0 {
                Button(action: batch.tryAgain) { Text("Try Again").controlText() }.controlSize(.large)
            }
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
                    Text("Suggested alt text and slide titles are left as comments on their slides for you to check.")
                    Text("Choose Preview beside a copy to compare the slides, check what is left and export a new copy.")
                }
                .ouxFont(.body)
                .foregroundStyle(OUX.textMuted)
            }
            if isRunning {
                StepActions(backTitle: String(localized: "Cancel"), nextTitle: String(localized: "Make Copies"),
                            isWorking: true, workingTitle: batch.isStopping ? String(localized: "Stopping…") : title,
                            back: batch.cancel, next: {})
            } else {
                StepActions(backTitle: String(localized: "Show in Finder"), nextTitle: String(localized: "Done"),
                            back: batch.savedCount > 0 ? showInFinder : nil, next: model.closeBatch)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        // Said as it happens, as nothing moves the VoiceOver cursor (SC 4.1.3).
        .onChange(of: batch.current, initial: true) { if isRunning { model.announce(intro) } }
        .onChange(of: batch.stage) { model.announce(isRunning ? title : "\(title). \(intro)") }
    }

    private func showInFinder() {
        if let folder = batch.folder { NSWorkspace.shared.activateFileViewerSelecting([folder]) }
    }

    @ViewBuilder private func row(_ item: Batch.Item) -> some View {
        let saved = isRunning ? [] : item.copies.filter { if case .saved = $0.state { true } else { false } }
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
