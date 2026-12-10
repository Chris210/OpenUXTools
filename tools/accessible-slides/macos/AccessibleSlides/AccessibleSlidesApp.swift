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
        // Icons on five key commands only, as the HIG asks ("sparingly and
        // with purpose"); every item in those groups has one, and the text
        // label is still what VoiceOver reads. Settings and Help use the same
        // symbols as the sidebar.
        .commands {
            CommandGroup(replacing: .appInfo) {
                Button { AppInfo.showAboutPanel() } label: {
                    Label("About Accessible Slides", systemImage: "info.circle")
                }
            }
            CommandGroup(replacing: .appSettings) {
                SettingsLink {
                    Label("Settings…", systemImage: "gearshape")
                }
                .keyboardShortcut(",")
            }
            CommandGroup(replacing: .newItem) {
                Button { model.chooseFile() } label: {
                    Label("Open…", systemImage: "folder")
                }
                .keyboardShortcut("o")
                Button { model.closeFile() } label: {
                    Label("Close File", systemImage: "xmark")
                }
                .keyboardShortcut("w", modifiers: [.command, .shift])
                .disabled(model.fileURL == nil)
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
    }
}
