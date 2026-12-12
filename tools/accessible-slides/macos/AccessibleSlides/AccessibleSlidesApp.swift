// SPDX-License-Identifier: GPL-3.0-or-later
// Accessible Slides: checks PowerPoint decks against WCAG 2.2 AA and applies
// neurodivergent-friendly changes. Part of Open UX Tools.

import AppKit
import SwiftUI

/// Receives .pptx files opened from Finder (Open With) or dropped on the Dock icon.
final class AppDelegate: NSObject, NSApplicationDelegate {
    var openFile: ((URL) -> Void)? {
        didSet { if let openFile { pending.forEach(openFile); pending = [] } }
    }
    private var pending: [URL] = []

    func applicationDidFinishLaunching(_ notification: Notification) {
        #if DEBUG
        if Diagnostics.isRequested {
            DispatchQueue.main.asyncAfter(deadline: .now() + 4) { Diagnostics.run() }
        }
        #endif
    }

    func application(_ application: NSApplication, open urls: [URL]) {
        guard let url = urls.first else { return }
        if let openFile { openFile(url) } else { pending.append(url) }
    }
}

@main
struct AccessibleSlidesApp: App {
    @NSApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate
    @State private var model = AppModel()

    init() {
        OUX.registerFonts()
    }

    var body: some Scene {
        Window("Accessible Slides", id: "main") {
            // Buttons and controls take the user's accent colour, darkened
            // only when white text on it would fall below 4.5:1. The focus
            // ring keeps the system's own accent colour.
            RootView()
                .tint(OUX.accentFill)
                .environment(model)
                .onAppear { appDelegate.openFile = { url in model.open(url) } }
        }
        .defaultSize(width: 1200, height: 860)
        // No title text in the toolbar (Chris's choice). The window keeps its
        // title, so VoiceOver and the Window menu still name it.
        .windowToolbarStyle(.unified(showsTitle: false))
        // Icons on a few key commands only, as the HIG asks ("sparingly and
        // with purpose"); the text label is still what VoiceOver reads.
        // Settings… is the system's own item (from the Settings scene, with
        // ⌘,), so there is no second one here. The sidebar uses the same
        // "gear" symbol as that system item.
        .commands {
            CommandGroup(replacing: .appInfo) {
                Button { AppInfo.showAboutPanel() } label: {
                    Label("About Accessible Slides", systemImage: "info.circle")
                }
            }
            CommandGroup(replacing: .newItem) {
                Button { model.chooseFile() } label: {
                    Label("Open…", systemImage: "folder")
                }
                .keyboardShortcut("o")
                // The same list as the Dock menu. File names are shown as
                // they are, not translated.
                Menu("Open Recent") {
                    ForEach(model.recentDocuments, id: \.self) { url in
                        Button(url.lastPathComponent) { model.open(url) }
                    }
                    if !model.recentDocuments.isEmpty { Divider() }
                    Button("Clear Menu") { model.clearRecents() }
                        .disabled(model.recentDocuments.isEmpty && model.recents.isEmpty)
                }
                Button { model.closeFile() } label: {
                    Label("Close File", systemImage: "xmark")
                }
                .keyboardShortcut("w", modifiers: [.command, .shift])
                .disabled(model.fileURL == nil)
            }
            // View menu: Show/Hide Sidebar (⌃⌘S), as the HIG's standard View
            // menu has, then the two modes with ⌘1 and ⌘2.
            SidebarCommands()
            CommandGroup(after: .sidebar) {
                Divider()
                Toggle(isOn: Binding(get: { model.mode == .automatic }, set: { if $0 { model.requestMode(.automatic) } })) {
                    Text("Automatic")
                }
                .keyboardShortcut("1")
                Toggle(isOn: Binding(get: { model.mode == .pro }, set: { if $0 { model.requestMode(.pro) } })) {
                    Text("Review Each Change")
                }
                .keyboardShortcut("2")
            }
            CommandGroup(replacing: .help) {
                HelpCommand()
            }
        }

        Window("Help and Sources", id: "help") {
            HelpView()
                .tint(OUX.accentFill)
                .environment(model)
        }
        .defaultSize(width: 720, height: 760)

        Settings {
            SettingsView()
                .tint(OUX.accentFill)
                .environment(model)
        }
    }
}

private struct HelpCommand: View {
    @Environment(\.openWindow) private var openWindow

    var body: some View {
        Button { openWindow(id: "help") } label: {
            Label("Accessible Slides Help", systemImage: "questionmark.circle")
        }
            .keyboardShortcut("?")
        Divider()
        // Opens a new email in the person's own mail app. The app itself
        // sends nothing; the person decides whether to send it.
        Button { AppInfo.provideFeedback() } label: {
            Label("Provide Feedback…", systemImage: "envelope")
        }
    }
}
