// SPDX-License-Identifier: GPL-3.0-or-later
// Automatic mode with no window: used by the Make Slides Accessible action in
// Shortcuts, Siri, Spotlight and Finder Quick Actions. It applies every fix,
// writes suggested alt text and slide titles marked "needs your review", and
// saves the accessible copy next to the original in the same format that
// Automatic mode uses. The original is never changed. Nothing leaves the Mac.

import Foundation

enum AutomaticPipeline {
    struct Output {
        let file: URL
        let changes: Int
        let needsReview: Int
    }

    struct Failure: LocalizedError {
        let message: String
        var errorDescription: String? { message }
    }

    /// Makes an accessible copy of the presentation at `url`.
    @MainActor
    static func makeAccessible(_ url: URL) async throws -> Output {
        let name = url.lastPathComponent
        let ext = url.pathExtension.lowercased()

        // 1. Get a .pptx to work on, converting other formats on this Mac.
        // A PowerPoint show (.ppsx) or template (.potx) is read as it is, as
        // the app's window does; the copy is saved as an ordinary .pptx.
        let pptxURL: URL
        switch ext {
        case "pptx", "ppsx", "potx":
            pptxURL = url
        case "key":
            pptxURL = try await KeynoteConverter.convertToPowerPoint(url)
        case "ppt", "odp", "dps", "dpt":
            pptxURL = try await OfficeConverter.convertToPowerPoint(url)
        case "pptm", "ppsm", "potm":
            throw Failure(message: String(localized: "\(name) contains macros, which this app does not change or keep. In PowerPoint, choose File > Save As and pick PowerPoint Presentation (.pptx), then choose the new file here."))
        case "pdf":
            throw Failure(message: String(localized: "\(name) is a PDF. A PDF has lost the structure this app needs to fix, such as slide titles and reading order. Choose the original PowerPoint (.pptx or .ppt), Keynote or OpenDocument (.odp) file instead."))
        default:
            throw Failure(message: String(localized: "\(name) is not a presentation. Choose a PowerPoint (.pptx) file."))
        }

        // A converted copy is made in a private temporary folder; it is not
        // needed once it has been read.
        defer {
            if pptxURL != url { try? FileManager.default.removeItem(at: pptxURL.deletingLastPathComponent()) }
        }

        let read = await Task.detached(priority: .userInitiated) { () -> Data? in
            var data: Data?
            var coordinationError: NSError?
            NSFileCoordinator(filePresenter: nil).coordinate(readingItemAt: pptxURL, options: [], error: &coordinationError) { readable in
                data = try? DeckFile.read(readable)
            }
            return data ?? (try? DeckFile.read(pptxURL))
        }.value
        guard let data = read else {
            throw Failure(message: String(localized: "\(name) could not be read. Check that it is not open in another app, and that it has finished downloading if it is stored in iCloud Drive or OneDrive."))
        }
        let signature = [UInt8](data.prefix(4))
        if signature == [0xD0, 0xCF, 0x11, 0xE0] {
            throw Failure(message: String(localized: "\(name) is password-protected or saved in the old PowerPoint format. Remove the password, or in PowerPoint choose File > Save As > PowerPoint Presentation (.pptx), then choose the new file here."))
        }
        guard signature == [0x50, 0x4B, 0x03, 0x04] else {
            throw Failure(message: String(localized: "\(name) does not look like a PowerPoint (.pptx) file. It may be damaged. Try opening it in PowerPoint and saving it again."))
        }

        // 2. The Automatic mode fixes, with the person's own settings.
        var settings = EngineSettings.defaults
        if let stored = UserDefaults.standard.data(forKey: "settings"),
           let value = try? JSONDecoder().decode(EngineSettings.self, from: stored) {
            // Without the limits of a preset chosen in Review Each Change.
            settings = ReviewLimits.load()?.own(value) ?? value
        }
        var catalogue = try await Engine.shared.catalogue()
        catalogue.level = settings.wcagLevel
        // The same preset and changes as Automatic in the window (Settings › Automatic).
        var options = RunOptions(enabled: AutomaticChoices.enabled(in: catalogue),
                                 settings: AutomaticChoices.settings(settings, in: catalogue), excluded: [], reviewed: [],
                                 altText: [:], titles: [:], commentDate: commentDate())
        // No one reviews this copy before it is saved, so suggested alt text and
        // titles go into slide comments, never into the file as if checked.
        options.suggestAsComments = true

        // 3. Check, then suggest titles and alt text (all unreviewed). Where
        // Natural Language finds slides clearly in one language, check again
        // with those so untagged text can be tagged.
        var analysis = try await Engine.shared.analyse(data, options: options)
        let hints = SlideLanguage.hints(for: analysis.slides ?? [])
        if !hints.isEmpty {
            options.languageHints = hints
        }
        let words = await AltTextSuggester.textInPictures(data, images: analysis.images)
        if !words.isEmpty { options.pictureText = words }
        if !words.isEmpty || SlideLanguage.canChange(analysis, hints: hints) {
            analysis = try await Engine.shared.analyse(data, options: options)
        }
        let slideText = Dictionary((analysis.slides ?? []).map { ($0.slide, $0.paragraphs) }, uniquingKeysWith: { first, _ in first })
        let slides = SlideContext.all(analysis.slides ?? [], hints: options.languageHints ?? [:])
        for title in analysis.titles {
            var text = title.suggestion
            if let paragraphs = slideText[title.slide], let better = await OnDeviceIntelligence.suggestTitle(paragraphs: paragraphs, language: slides[title.slide]?.language) {
                text = better
            }
            options.titles[String(title.slide)] = TitleDecision(text: text, reviewed: false)
        }
        let images = analysis.images.filter(\.needsAltText)
        let pictures = await Engine.shared.pictures(data, paths: images.compactMap(\.mediaPath))
        for image in images {
            let text = await AltTextSuggester.suggestion(for: image, data: pictures.data(image.mediaPath), context: slides[image.slide])
            // With no one to check them here, label-only guesses ("may show
            // indoor, furniture") are left out; the image is listed for review.
            if let text, !AltTextSuggester.isLabelGuess(text) {
                options.altText[image.key] = AltTextDecision(text: text, decorative: false, reviewed: false)
            }
        }

        // 4. Apply and save next to the original.
        let format = AppModel.automaticFormat(for: url)
        let outputName = AppModel.defaultOutputName(for: url, format: format)
        let pptxName = AppModel.baseName(outputName) + ".pptx"
        let result = try await Engine.shared.apply(data, options: options, fileName: name, outputName: pptxName, date: AppModel.today)
        let fixed = result.fileData
        guard !fixed.isEmpty else {
            let detail = String(localized: "The fixed file was empty.")
            throw Failure(message: String(localized: "The accessible copy could not be saved: \(detail)"))
        }
        // Chosen just before the file is written: the same shortcut may be
        // running on another file whose copy has the same name.
        func destination() -> URL { AppModel.unusedURL(url.deletingLastPathComponent().appendingPathComponent(outputName)) }
        let saved: URL
        if format.needsKeynote || format.needsLibreOffice {
            let work = FileManager.default.temporaryDirectory.appendingPathComponent("AccessibleSlidesExport-\(UUID().uuidString)", isDirectory: true)
            try FileManager.default.createDirectory(at: work, withIntermediateDirectories: true)
            defer { try? FileManager.default.removeItem(at: work) }
            let pptx = work.appendingPathComponent(pptxName)
            try fixed.write(to: pptx, options: .atomic)
            let converted = format.needsKeynote
                ? try await KeynoteConverter.convertToKeynote(pptx)
                : try await OfficeConverter.convert(pptx, to: format)
            saved = destination()
            try FileManager.default.moveItem(at: converted, to: saved)
        } else {
            saved = destination()
            try fixed.write(to: saved, options: .atomic)
        }
        return Output(file: saved, changes: result.counts.changesApplied, needsReview: result.counts.needsReview)
    }

    private static func commentDate() -> String {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = "yyyy-MM-dd'T'HH:mm:ss.SSS"
        return formatter.string(from: Date())
    }
}
