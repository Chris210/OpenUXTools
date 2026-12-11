// SPDX-License-Identifier: GPL-3.0-or-later
// The Make Slides Accessible action. It appears in Shortcuts, Siri and
// Spotlight, and a shortcut that uses it can be turned into a Finder Quick
// Action. It runs Automatic mode with no window and returns the accessible
// copy, which is saved next to the original. Everything runs on this Mac.

import AppIntents
import UniformTypeIdentifiers

struct MakeSlidesAccessibleIntent: AppIntent {
    static let title: LocalizedStringResource = "Make Slides Accessible"
    static let description = IntentDescription(
        "Makes an accessible copy of a presentation with every Automatic Mode fix, and saves it next to the original. Suggested alt text and slide titles are marked for you to review. Everything runs on this Mac.",
        categoryName: "Accessibility"
    )
    /// Runs without bringing the app's window forward.
    static let openAppWhenRun = false

    @Parameter(
        title: "Presentation",
        description: "A PowerPoint, Keynote, OpenDocument or WPS presentation.",
        supportedContentTypes: MakeSlidesAccessibleIntent.fileTypes
    )
    var presentation: IntentFile

    /// The same presentation types the app opens. PDFs are left out: they have
    /// lost the structure the fixes need.
    static let fileTypes: [UTType] = {
        var types: [UTType] = []
        for identifier in ["org.openxmlformats.presentationml.presentation", "com.microsoft.powerpoint.ppt", "com.apple.keynote.key", "org.oasis-open.opendocument.presentation"] {
            if let type = UTType(identifier) { types.append(type) }
        }
        for ext in ["pptx", "ppt", "key", "odp", "dps", "dpt"] {
            if let type = UTType(filenameExtension: ext), !types.contains(type) { types.append(type) }
        }
        return types
    }()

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
            source = folder.appendingPathComponent(presentation.filename)
            try presentation.data.write(to: source, options: .atomic)
        }
        defer { if scoped { source.stopAccessingSecurityScopedResource() } }

        let output = try await AutomaticPipeline.makeAccessible(source)
        let file = IntentFile(fileURL: output.file, filename: output.file.lastPathComponent)
        let name = output.file.lastPathComponent
        let dialog: IntentDialog
        if output.needsReview == 0 {
            dialog = IntentDialog("Saved \(name). Nothing needs your review.")
        } else {
            dialog = IntentDialog("Saved \(name). Items to review: \(output.needsReview). Open it in Accessible Slides or PowerPoint to check them.")
        }
        return .result(value: file, dialog: dialog)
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
