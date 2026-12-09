// SPDX-License-Identifier: GPL-3.0-or-later
// Accessible Slides: checks PowerPoint decks against WCAG 2.2 AA and applies
// neurodivergent-friendly changes. Part of Open UX Tools.

import SwiftUI

@main
struct AccessibleSlidesApp: App {
    @State private var model = AppModel()

    init() {
        OUX.registerFonts()
    }

    var body: some Scene {
        Window("Accessible Slides", id: "main") {
            RootView()
                .environment(model)
        }
        .defaultSize(width: 1200, height: 860)
        .commands {
            CommandGroup(replacing: .appInfo) {
                Button("About Accessible Slides") { AppInfo.showAboutPanel() }
            }
            CommandGroup(replacing: .newItem) {
                Button("Open…") { model.chooseFile() }
                    .keyboardShortcut("o")
                Button("Close File") { model.closeFile() }
                    .keyboardShortcut("w", modifiers: [.command, .shift])
                    .disabled(model.fileURL == nil)
            }
            CommandGroup(replacing: .help) {
                HelpCommand()
            }
        }

        Window("Help and Sources", id: "help") {
            HelpView()
                .environment(model)
        }
        .defaultSize(width: 720, height: 760)

        Settings {
            SettingsView()
                .environment(model)
        }
    }
}

private struct HelpCommand: View {
    @Environment(\.openWindow) private var openWindow

    var body: some View {
        Button("Accessible Slides Help") { openWindow(id: "help") }
            .keyboardShortcut("?")
    }
}
