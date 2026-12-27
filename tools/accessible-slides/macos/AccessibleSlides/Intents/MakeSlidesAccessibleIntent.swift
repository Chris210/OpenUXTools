// SPDX-License-Identifier: GPL-3.0-or-later
// The Make Slides Accessible action. It appears in Shortcuts, Siri and
// Spotlight, and a shortcut that uses it can be turned into a Finder Quick
// Action. It runs Automatic mode with no window and returns the accessible
// copy, which is saved next to the original. Everything runs on this Mac.

import AppIntents

struct MakeSlidesAccessibleIntent: AppIntent {
    static let title: LocalizedStringResource = "Make Slides Accessible"
    static let description = IntentDescription(
        "Makes an accessible copy of a presentation with every Automatic Mode fix, and saves it next to the original. Suggested alt text and slide titles are left as comments on their slides for you to check. Everything runs on this Mac.",
        categoryName: "Accessibility"
    )
    /// Runs without bringing the app's window forward.
    static let openAppWhenRun = false

    @Parameter(
        title: "Presentation",
        description: "A PowerPoint, Keynote, OpenDocument or WPS presentation.",
        // The presentation types the app opens, as a literal list (App Intents
        // needs a constant). PDFs are left out: they have lost the structure
        // the fixes need. WPS files are covered by public.presentation.
        // Type identifiers, not UTTypes, so the action also works on macOS 14.
        supportedTypeIdentifiers: [
            "org.openxmlformats.presentationml.presentation",
            "com.microsoft.powerpoint.ppt",
            "com.apple.keynote.key",
            "org.oasis-open.opendocument.presentation",
            "public.presentation",
        ]
    )
    var presentation: IntentFile

    static var parameterSummary: some ParameterSummary {
        Summary("Make \(\.$presentation) accessible")
    }

    @MainActor
    func perform() async throws -> some IntentResult & ReturnsValue<IntentFile> & ProvidesDialog {
        // A file passed by Shortcuts or Finder has a location; one passed as
        // data (for example from another app) is written to a private
        // temporary folder first, and the copy is saved there.
        let source: URL
        var scoped = false
        if let url = presentation.fileURL {
            scoped = url.startAccessingSecurityScopedResource()
            source = url
        } else {
            let folder = FileManager.default.temporaryDirectory.appendingPathComponent("AccessibleSlidesShortcut-\(UUID().uuidString)", isDirectory: true)
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            source = folder.appendingPathComponent((presentation.filename as NSString).lastPathComponent)
            try presentation.data.write(to: source, options: .atomic)
        }
        defer { if scoped { source.stopAccessingSecurityScopedResource() } }

        let output = try await AutomaticPipeline.makeAccessible(source)
        let file = IntentFile(fileURL: output.file, filename: output.file.lastPathComponent)
        let name = output.file.lastPathComponent
        var spoken: String
        if output.needsReview == 0 {
            spoken = String(localized: "Saved \(name). Nothing needs your review.")
        } else if output.file.pathExtension == "pdf" {
            // A PDF has no slide comments.
            spoken = String(localized: "Saved \(name). Items to review: \(output.needsReview).")
        } else {
            spoken = String(localized: "Saved \(name). Items to review: \(output.needsReview). Suggested alt text and slide titles are left as comments on their slides for you to check.")
        }
        if let growth = output.growth { spoken += " " + growth.sentence }
        return .result(value: file, dialog: IntentDialog(stringLiteral: spoken))
    }
}

struct AccessibleSlidesShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: MakeSlidesAccessibleIntent(),
            phrases: [
                "Make slides accessible with \(.applicationName)",
                "Make a presentation accessible with \(.applicationName)",
            ],
            shortTitle: "Make Slides Accessible",
            systemImageName: "accessibility"
        )
    }
}
