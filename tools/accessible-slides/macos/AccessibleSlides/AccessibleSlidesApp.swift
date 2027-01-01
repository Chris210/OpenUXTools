// SPDX-License-Identifier: GPL-3.0-or-later
// EverySlide: checks PowerPoint decks against WCAG 2.2 and applies
// neurodivergent-friendly changes. Part of Open UX Tools.

import AppKit
import Combine
import Sparkle
import SwiftUI

/// Receives .pptx files opened from Finder (Open With) or dropped on the Dock icon.
final class AppDelegate: NSObject, NSApplicationDelegate {
    var openFiles: (([URL]) -> Void)? {
        didSet { if let openFiles, !pending.isEmpty { openFiles(pending); pending = [] } }
    }
    private var pending: [URL] = []
    /// Opens the file picker, as File › Open… (⌘O) does.
    var chooseFile: (() -> Void)?
    /// True while a copy is being saved, which can take minutes.
    var isExporting: (() -> Bool)?

    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        guard isExporting?() == true else { return .terminateNow }
        let alert = NSAlert()
        alert.alertStyle = .warning
        alert.messageText = String(localized: "Quit before your copy is saved?")
        alert.informativeText = String(localized: "If you quit now, the copy will be lost.")
        let quit = alert.addButton(withTitle: String(localized: "Quit Anyway"))
        quit.hasDestructiveAction = true
        // Return does nothing, so a stray key press never loses the copy.
        quit.keyEquivalent = ""
        // Set here, as AppKit only gives Esc to a button named "Cancel" in English.
        alert.addButton(withTitle: String(localized: "Cancel")).keyEquivalent = "\u{1b}"
        return alert.runModal() == .alertFirstButtonReturn ? .terminateNow : .terminateCancel
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        // Menu icons follow Settings › Menus; see MenuIcons.swift.
        MenuIcons.keepInStep()
        SlideSpeaker.chooseFirstVoice()
        // The Help menu's search field also finds Help topics.
        HelpSearch.register()
        #if DEBUG
        if Diagnostics.isRequested {
            DispatchQueue.main.asyncAfter(deadline: .now() + 4) { Diagnostics.run() }
        }
        #endif
    }

    /// The Dock icon's menu: Choose File… above the recent files macOS adds.
    func applicationDockMenu(_ sender: NSApplication) -> NSMenu? {
        let menu = NSMenu()
        let item = NSMenuItem(title: String(localized: "Choose File…"), action: #selector(chooseFromDock), keyEquivalent: "")
        item.target = self
        // With Show menu icons on: the same folder symbol as File › Open….
        MenuIcons.decorate(item, systemImage: "folder")
        menu.addItem(item)
        return menu
    }

    @MainActor @objc private func chooseFromDock() {
        NSApp.activate()
        chooseFile?()
    }

    func application(_ application: NSApplication, open urls: [URL]) {
        if let openFiles { openFiles(urls) } else { pending += urls }
    }
}

/// What the Tools menu has to offer again rather than for the first time.
@MainActor
private final class InstalledTools: ObservableObject {
    @Published private(set) var libreOffice = OfficeConverter.isAvailable
    @Published private(set) var fonts = FontInstaller.isInstalled
    private var activation: AnyCancellable?

    init() {
        // Either can be installed or removed while EverySlide is in the background.
        activation = NotificationCenter.default.publisher(for: NSApplication.didBecomeActiveNotification)
            .sink { [weak self] _ in MainActor.assumeIsolated { self?.refresh() } }
    }

    func refresh() {
        libreOffice = OfficeConverter.isAvailable
        fonts = FontInstaller.isInstalled
    }
}

/// Keep one Sparkle controller for the app, even when the main window closes.
@MainActor
private final class AppUpdater: ObservableObject {
    // Not started under the UI tests, so an update prompt cannot cover the window.
    private let controller = SPUStandardUpdaterController(
        startingUpdater: !UITestSupport.isActive, updaterDelegate: nil, userDriverDelegate: nil
    )
    @Published private(set) var canCheckForUpdates = false

    init() {
        controller.updater.publisher(for: \.canCheckForUpdates)
            .assign(to: &$canCheckForUpdates)
    }

    func checkForUpdates() {
        controller.checkForUpdates(nil)
    }
}

@main
struct AccessibleSlidesApp: App {
    // First, before anything reads a setting; see UITestSupport.swift.
    private let ownTestSettings: Void = UITestSupport.useOwnSettings()
    // Runs before AppModel reads any settings; see SandboxMigration.swift.
    private let importedOldSettings = SandboxMigration.importSandboxedSettings()
    @NSApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate
    @StateObject private var updates = AppUpdater()
    @StateObject private var installed = InstalledTools()
    @State private var model = AppModel()

    init() {
        OUX.registerFonts()
    }

    var body: some Scene {
        Window("EverySlide", id: "main") {
            // Controls take the user's accent colour. The main button darkens it
            // where white text needs that (see `prominentButton`).
            RootView()
                .writingToolsSetting()
                .environment(model)
                .opensHelpWhenRequested()
                .onAppear {
                    appDelegate.openFiles = { model.open($0) }
                    appDelegate.chooseFile = { model.chooseFile() }
                    appDelegate.isExporting = { model.isExporting || model.isMakingCopies }
                    // Debug builds only: the deck a UI test asked for.
                    if let url = UITestSupport.fileToOpen { model.open([url]) }
                    UITestSupport.runShortcut()
                }
        }
        .defaultSize(width: 1200, height: 860)
        // No title text in the toolbar (Chris's choice). The window keeps its
        // title, so VoiceOver and the Window menu still name it.
        .windowToolbarStyle(.unified(showsTitle: false))
        // Menu icons (Chris, 16 December 2026): hidden by default, as in
        // macOS 27; Settings › Menus › Show menu icons turns them on for
        // every item in each group (HIG, Menus › Icons: all or none in a
        // group). MenuItemLabel shows the icon only when that is on; the
        // title, VoiceOver name and string key are the same either way.
        // Settings… is the system's own item (from the Settings scene, with
        // ⌘,), so there is no second one here. The sidebar uses the same
        // "gear" symbol as that system item.
        .commands {
            CommandGroup(replacing: .appInfo) {
                Button { AppInfo.showAboutPanel() } label: {
                    MenuItemLabel("About EverySlide", systemImage: "info.circle")
                }
                Button(action: updates.checkForUpdates) {
                    MenuItemLabel("Check for Updates…", systemImage: "arrow.clockwise.circle")
                }
                    .disabled(!updates.canCheckForUpdates)
            }
            CommandGroup(replacing: .newItem) {
                Button { model.chooseFile() } label: {
                    MenuItemLabel("Open…", systemImage: "folder")
                }
                .keyboardShortcut("o")
                // The same list as the Dock menu. File names are shown as
                // they are, not translated.
                // Both groups in the submenu have icons too: each recent file
                // is a document, and Clear Menu empties the list.
                Menu {
                    ForEach(model.recentDocuments, id: \.self) { url in
                        Button { model.open([url]) } label: {
                            MenuItemLabel(verbatim: url.lastPathComponent, systemImage: "doc")
                        }
                    }
                    if !model.recentDocuments.isEmpty { Divider() }
                    Button { model.clearRecents() } label: {
                        MenuItemLabel("Clear Menu", systemImage: "xmark.circle")
                    }
                        .disabled(model.recentDocuments.isEmpty && model.recents.isEmpty)
                } label: {
                    MenuItemLabel("Open Recent", systemImage: "clock")
                }
                Button { model.closeKeepingAnswers() } label: {
                    MenuItemLabel("Close File", systemImage: "xmark")
                }
                .keyboardShortcut("w", modifiers: [.command, .shift])
                .disabled(model.fileURL == nil || model.saved != nil || model.isExporting)
                Divider()
                ExportCommand(model: model)
            }
            CommandGroup(after: .textEditing) { FindCommand() }
            // View menu: Show/Hide Sidebar (⌃⌘S), as the HIG's standard View
            // menu has, then the two modes with ⌘1 and ⌘2.
            SidebarCommands()
            CommandGroup(after: .sidebar) {
                Divider()
                // The same symbols as the app uses for "the app fixes it" and
                // "the app suggests, you check". They stay toggles, so
                // VoiceOver still reads which mode is on.
                Toggle(isOn: Binding(get: { model.mode == .automatic }, set: { if $0 { model.requestMode(.automatic) } })) {
                    MenuItemLabel("Automatic", systemImage: "wand.and.stars")
                }
                .keyboardShortcut("1")
                .disabled(model.isMakingCopies)
                Toggle(isOn: Binding(get: { model.mode == .pro }, set: { if $0 { model.requestMode(.pro) } })) {
                    MenuItemLabel("Review Each Change", systemImage: "person.crop.circle.badge.checkmark")
                }
                .keyboardShortcut("2")
                .disabled(model.isMakingCopies)
                Divider()
                Button { model.openRow(by: 1) } label: { MenuItemLabel("Next Item", systemImage: "chevron.down") }
                    .keyboardShortcut(.downArrow, modifiers: [.command, .option])
                    .disabled(!model.isReviewing)
                Button { model.openRow(by: -1) } label: { MenuItemLabel("Previous Item", systemImage: "chevron.up") }
                    .keyboardShortcut(.upArrow, modifiers: [.command, .option])
                    .disabled(!model.isReviewing)
                MarkAsCheckedCommand()
                Divider()
                SlideCommands(model: model)
            }
            // Tools menu (Chris, 16 December 2026), between View and Window.
            // Install LibreOffice opens its download page in the browser; it
            // is needed to open .ppt, .odp, WPS and PDF files and to save as
            // PDF or ODP. No ellipsis: it opens a web page, not a dialogue.
            // Install Accessible Fonts (Chris, 23 December 2026) makes every
            // font on Choose fixes available to other apps. No ellipsis: it
            // acts at once, then says what it did.
            // Download Slide Templates (Chris, 25 December 2026) downloads
            // the zip from the website, so the app does not grow and people
            // always get the current templates.
            CommandMenu("Tools") {
                Button { NSWorkspace.shared.open(OfficeConverter.downloadPage) } label: {
                    MenuItemLabel(installed.libreOffice ? "Reinstall LibreOffice" : "Install LibreOffice", systemImage: "arrow.down.circle")
                }
                Button {
                    FontInstaller.run(offered: model.catalogue?.fonts ?? [EngineSettings.defaults.font], replacing: installed.fonts) { installed.refresh() }
                } label: {
                    MenuItemLabel(installed.fonts ? "Reinstall Accessible Fonts" : "Install Accessible Fonts", systemImage: "textformat")
                }
                Button { NSWorkspace.shared.open(AppInfo.slideTemplates) } label: {
                    MenuItemLabel("Download Slide Templates", systemImage: "rectangle.on.rectangle")
                }
            }
            CommandGroup(replacing: .help) {
                HelpCommand()
            }
        }

        Window("Help and Sources", id: "help") {
            HelpView()
                .followsAppTextSize()
                .respectsReduceMotion()
                .environment(model)
        }
        .defaultSize(width: 720, height: 760)

        Settings {
            SettingsView()
                .followsAppTextSize()
                .writingToolsSetting()
                .respectsReduceMotion()
                .environment(model)
        }
        .commands {
            // Chris's order (1 January 2027). Share and Support are about the
            // app, not help with it, so they are here, not in the Help menu.
            // On this scene, as it adds Settings…: from the window's commands
            // these items would come above it.
            CommandGroup(after: .appSettings) {
                SetupCommand(model: model)
                Divider()
                // Opens a new email with no recipient for the person to send
                // to others. The app itself sends nothing.
                Button { AppInfo.shareByEmail() } label: {
                    MenuItemLabel("Share EverySlide…", systemImage: "square.and.arrow.up")
                }
                // Opens the Gumroad page, where people can pay what they like.
                Button { AppInfo.openSupportPage() } label: {
                    MenuItemLabel("Support EverySlide", systemImage: "heart")
                }
            }
        }
    }
}

private extension View {
    /// Opens Help when a topic is chosen from the Help menu's search field.
    func opensHelpWhenRequested() -> some View { modifier(OpensHelpWhenRequested()) }
}

private struct OpensHelpWhenRequested: ViewModifier {
    @Environment(\.openWindow) private var openWindow
    private let navigator = HelpNavigator.shared

    func body(content: Content) -> some View {
        content.onChange(of: navigator.requestedTopic) {
            if navigator.requestedTopic != nil { openWindow(id: "help") }
        }
    }
}

/// Shows the setup questions again, in the main window.
private struct SetupCommand: View {
    @Environment(\.openWindow) private var openWindow
    let model: AppModel

    var body: some View {
        Button {
            openWindow(id: "main")
            model.isSettingUp = true
        } label: {
            MenuItemLabel("Set Up EverySlide…", systemImage: "checklist")
        }
        // Not over another sheet, or while a copy is being made.
        .disabled(model.isBusy || model.isExporting || model.batch != nil || model.saved != nil || model.isAskingToStartAgain)
    }
}

/// Does what the main button on screen does when that exports.
private struct ExportCommand: View {
    let model: AppModel

    var body: some View {
        Button {
            if model.batch != nil { model.saveCopies() } else { Task { await model.export() } }
        } label: {
            MenuItemLabel("Export…", systemImage: "square.and.arrow.up")
        }
        .disabled(!model.canExport)
    }
}

/// What the page on screen offers the menu bar. Nil dims the menu item.
extension FocusedValues {
    @Entry var find: (@MainActor () -> Void)?
    @Entry var markAsChecked: (@MainActor () -> Void)?
}

private struct FindCommand: View {
    @FocusedValue(\.find) private var find

    var body: some View {
        Button { find?() } label: { MenuItemLabel("Find…", systemImage: "magnifyingglass") }
            .keyboardShortcut("f")
            .disabled(find == nil)
    }
}

private struct MarkAsCheckedCommand: View {
    @FocusedValue(\.markAsChecked) private var markAsChecked

    var body: some View {
        Button { markAsChecked?() } label: { MenuItemLabel("Mark as Checked", systemImage: "checkmark.circle") }
            .keyboardShortcut(.return)
            .disabled(markAsChecked == nil)
    }
}

private struct SlideCommands: View {
    let model: AppModel

    var body: some View {
        item("Next Slide", "chevron.forward", "]", to: model.previewSlide + 1)
        item("Previous Slide", "chevron.backward", "[", to: model.previewSlide - 1)
        item("First Slide", "chevron.backward.2", "[", [.command, .option], to: 1)
        item("Last Slide", "chevron.forward.2", "]", [.command, .option], to: model.slideCount)
    }

    private func item(_ title: LocalizedStringKey, _ symbol: String, _ key: KeyEquivalent, _ modifiers: EventModifiers = .command, to slide: Int) -> some View {
        Button { Task { await model.showSlide(slide) } } label: { MenuItemLabel(title, systemImage: symbol) }
            .keyboardShortcut(key, modifiers: modifiers)
            .disabled(!model.isShowingSlides || slide == model.previewSlide || !(1...max(1, model.slideCount)).contains(slide))
    }
}

private struct HelpCommand: View {
    @Environment(\.openWindow) private var openWindow

    var body: some View {
        Button { openWindow(id: "help") } label: {
            MenuItemLabel("EverySlide Help", systemImage: "questionmark.circle")
        }
            .keyboardShortcut("?")
        Button {
            if let url = URL(string: "https://chris210.github.io/OpenUXTools/updates/every-slide/#history") {
                NSWorkspace.shared.open(url)
            }
        } label: {
            MenuItemLabel("What’s New", systemImage: "sparkles")
        }
        Divider()
        // Opens Chris's Microsoft Forms feedback form in the default web
        // browser. The app itself sends nothing.
        Button { AppInfo.provideFeedback() } label: {
            MenuItemLabel("Provide Feedback…", systemImage: "text.bubble")
        }
    }
}
