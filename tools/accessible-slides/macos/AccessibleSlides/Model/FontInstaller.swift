// SPDX-License-Identifier: GPL-3.0-or-later
// Tools › Install Accessible Fonts: makes every font EverySlide offers
// available to PowerPoint, Keynote and other apps on this Mac.
//
// Atkinson Hyperlegible Next and OpenDyslexic come with the app, under the SIL
// Open Font License, and are copied to the person's own Fonts folder (~/Library/Fonts),
// so no password or download is needed. Arial and Verdana come with macOS.
// Their licences do not let EverySlide include them, so if one is missing the
// app says so.
//
// The app draws its own text with the variable font file. PowerPoint works
// best with one file per style, so those are the files installed.

import Foundation

enum FontInstaller {
    /// The font files in the app, by family. Each file is named after the
    /// font's PostScript name. A font offered in the engine's FONT_CHOICES
    /// that is not here must come with macOS.
    static let included = [
        "Atkinson Hyperlegible Next": [
            "AtkinsonHyperlegibleNext-Regular", "AtkinsonHyperlegibleNext-Bold",
            "AtkinsonHyperlegibleNext-Italic", "AtkinsonHyperlegibleNext-BoldItalic",
        ],
        // The original files: the licence reserves the name for them.
        "OpenDyslexic": [
            "OpenDyslexic-Regular", "OpenDyslexic-Bold",
            "OpenDyslexic-Italic", "OpenDyslexic-BoldItalic",
        ],
    ]

    /// What happened to each family.
    struct Report: Equatable {
        var installed: [String] = []
        var alreadyThere: [String] = []
        /// Not on this Mac, and not ours to include.
        var notIncluded: [String] = []
        /// The files are in the Fonts folder, but macOS is not using them.
        var inactive: [String] = []
        var failed: [String] = []
        /// Why the first failure happened, in the system's words.
        var reason: String?

        var isComplete: Bool { notIncluded.isEmpty && inactive.isEmpty && failed.isEmpty }
    }

    /// True when every included font file is in a Fonts folder.
    static var isInstalled: Bool {
        let folders = [FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Library/Fonts").path, "/Library/Fonts"]
        return included.values.joined().allSatisfy { name in
            folders.contains { folder in ["ttf", "otf"].contains { FileManager.default.fileExists(atPath: "\(folder)/\(name).\($0)") } }
        }
    }

    /// Copies the missing files of each offered family to `folder`.
    /// - Parameters:
    ///   - families: families other apps can use now.
    ///   - names: PostScript names other apps can use now.
    ///   - source: finds a font file in the app by its name.
    /// A file already in the folder is never replaced: it may be one the
    /// person chose.
    /// With `replacing`, EverySlide's own files are all copied again.
    static func install(_ offered: [String], families: Set<String>, names: Set<String>, to folder: URL, replacing: Bool = false, source: (String) -> URL?) -> Report {
        var report = Report()
        for family in offered {
            guard let files = included[family] else {
                if families.contains(family) { report.alreadyThere.append(family) } else { report.notIncluded.append(family) }
                continue
            }
            let missing = replacing ? files : files.filter { !names.contains($0) }
            if missing.isEmpty { report.alreadyThere.append(family); continue }
            do {
                try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                for name in missing {
                    guard let file = source(name) else { throw CocoaError(.fileNoSuchFile) }
                    let target = folder.appendingPathComponent(file.lastPathComponent)
                    if !replacing, FileManager.default.fileExists(atPath: target.path) { continue }
                    try Data(contentsOf: file).write(to: target, options: .atomic)
                }
                report.installed.append(family)
            } catch {
                report.failed.append(family)
                if report.reason == nil { report.reason = error.localizedDescription }
            }
        }
        return report
    }

    /// Moves families that macOS has not started using from installed to inactive.
    static func confirm(_ report: Report, names: Set<String>) -> Report {
        var report = report
        report.inactive = report.installed.filter { !(included[$0] ?? []).allSatisfy(names.contains) }
        report.installed.removeAll(where: report.inactive.contains)
        return report
    }
}

#if canImport(AppKit)
import AppKit
import CoreText

extension FontInstaller {
    @MainActor private static var isRunning = false

    /// Installs what is missing, then says what happened, or only what went
    /// wrong.
    @MainActor
    static func run(offered: [String], onlySaysProblems: Bool = false, replacing: Bool = false, then: @escaping @MainActor () -> Void = {}) {
        guard !isRunning else { return }
        isRunning = true
        Task {
            let families = Set(NSFontManager.shared.availableFontFamilies)
            let report = await Task.detached(priority: .userInitiated) {
                await installAndConfirm(offered, families: families, replacing: replacing)
            }.value
            isRunning = false
            then()
            if !onlySaysProblems || !report.isComplete { show(report) }
        }
    }

    private static func installAndConfirm(_ offered: [String], families: Set<String>, replacing: Bool) async -> Report {
        let folder = FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Library/Fonts", isDirectory: true)
        let report = install(offered, families: families, names: namesForOtherApps(), to: folder, replacing: replacing) {
            Bundle.main.url(forResource: $0, withExtension: "ttf") ?? Bundle.main.url(forResource: $0, withExtension: "otf")
        }
        // macOS notices new files in the Fonts folder within a moment.
        var confirmed = confirm(report, names: namesForOtherApps())
        for _ in 0..<10 where !confirmed.inactive.isEmpty {
            try? await Task.sleep(for: .milliseconds(500))
            confirmed = confirm(report, names: namesForOtherApps())
        }
        return confirmed
    }

    /// PostScript names of the included fonts that other apps can use. The
    /// app's own copy is left out: it is registered for EverySlide only.
    /// Fonts turned off in Font Book are not listed by macOS.
    private static func namesForOtherApps() -> Set<String> {
        let ours = Set(included.values.joined())
        let app = Bundle.main.bundleURL.resolvingSymlinksInPath().path + "/"
        let urls = CTFontManagerCopyAvailableFontURLs() as? [URL] ?? []
        var names = Set<String>()
        // None of the included fonts come with macOS, so its folder is skipped.
        for url in Set(urls.map { URL(fileURLWithPath: $0.path) }) where !url.path.hasPrefix("/System/") && !url.resolvingSymlinksInPath().path.hasPrefix(app) {
            for descriptor in CTFontManagerCreateFontDescriptorsFromURL(url as CFURL) as? [CTFontDescriptor] ?? [] {
                if let name = CTFontDescriptorCopyAttribute(descriptor, kCTFontNameAttribute) as? String, ours.contains(name) { names.insert(name) }
            }
        }
        return names
    }

    @MainActor
    private static func show(_ report: Report) {
        func list(_ names: [String]) -> String { names.formatted(.list(type: .and)) }
        var lines: [String] = []
        if !report.installed.isEmpty {
            lines.append(String(localized: "Installed now: \(list(report.installed)). Quit and reopen PowerPoint, Keynote and any other open apps to see new fonts."))
        }
        if !report.alreadyThere.isEmpty {
            lines.append(String(localized: "Already on this Mac: \(list(report.alreadyThere))."))
        }
        if !report.inactive.isEmpty {
            lines.append(String(localized: "In your Fonts folder but not in use: \(list(report.inactive)). Check in Font Book for fonts that are turned off."))
        }
        if !report.notIncluded.isEmpty {
            lines.append(String(localized: "Not on this Mac: \(list(report.notIncluded)). The licence does not let EverySlide include these fonts. They normally come with macOS, so check in Font Book for fonts that are turned off."))
        }
        if !report.failed.isEmpty {
            lines.append(String(localized: "Could not be copied to your Fonts folder: \(list(report.failed)).") + (report.reason.map { " " + $0 } ?? ""))
        }

        let alert = NSAlert()
        if !report.isComplete {
            alert.alertStyle = .warning
            alert.messageText = String(localized: "Some accessible fonts are not installed")
        } else if report.installed.isEmpty {
            alert.messageText = String(localized: "All accessible fonts are already installed")
        } else {
            alert.messageText = String(localized: "All accessible fonts are now installed")
        }
        alert.informativeText = lines.joined(separator: "\n\n")
        alert.addButton(withTitle: String(localized: "OK"))
        let fontBook = NSWorkspace.shared.urlForApplication(withBundleIdentifier: "com.apple.FontBook")
        if !report.isComplete, fontBook != nil { alert.addButton(withTitle: String(localized: "Open Font Book")) }
        if alert.runModal() == .alertSecondButtonReturn, let fontBook {
            NSWorkspace.shared.openApplication(at: fontBook, configuration: NSWorkspace.OpenConfiguration())
        }
    }
}
#endif
