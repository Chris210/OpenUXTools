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
        /// Set when the copy has more slides than the deck.
        let growth: SlideGrowth?
    }

    struct Failure: LocalizedError {
        let message: String
        var errorDescription: String? { message }
    }

    /// Makes an accessible copy of the presentation at `url`.
    @MainActor
    static func makeAccessible(_ url: URL) async throws -> Output {
        let name = url.lastPathComponent

        // 1. Get a .pptx to work on, converting other formats on this Mac.
        let pptxURL: URL
        switch DeckOpening.route(for: url) {
        case .read: pptxURL = url
        case .convertWithKeynote: pptxURL = try await KeynoteConverter.convertToPowerPoint(url)
        case .convertWithLibreOffice: pptxURL = try await OfficeConverter.convertToPowerPoint(url)
        case .pdf: throw Failure(message: DeckOpening.Problem.pdf.message(for: name))
        case .macros: throw Failure(message: DeckOpening.Problem.macros.message(for: name))
        case .notAPresentation: throw Failure(message: DeckOpening.Problem.notAPresentation.message(for: name))
        }

        // A converted copy is made in a private temporary folder; it is not
        // needed once it has been read.
        defer {
            if pptxURL != url { try? FileManager.default.removeItem(at: pptxURL.deletingLastPathComponent()) }
        }

        let read = await DeckOpening.read(pptxURL)
        if let problem = DeckOpening.problem(with: read) { throw Failure(message: problem.message(for: name)) }
        guard let data = read else { throw Failure(message: DeckOpening.Problem.unreadable.message(for: name)) }

        // 2. The Automatic mode fixes, with the person's own settings.
        var settings = EngineSettings.defaults
        if let stored = UserDefaults.standard.data(forKey: "settings"),
           let value = try? JSONDecoder().decode(EngineSettings.self, from: stored) {
            settings = value
        }
        var catalogue = try await Engine.shared.catalogue()
        catalogue.level = settings.wcagLevel
        // The same profile as in the window.
        let stored = UserDefaults.standard.dictionary(forKey: "profile") as? [String: Bool] ?? [:]
        if !UserDefaults.standard.bool(forKey: ProfileAnswer.hasColourKey),
           let limits = ProfileSwitches(catalogue: catalogue, enabled: stored, settings: settings).limitsMissingColour() {
            settings = settings.applying(limits)
        }
        var enabled = ProfileSwitches(catalogue: catalogue, enabled: stored, settings: settings).completed()
        if let old = OldAutomaticChoices.saved(in: catalogue) {
            enabled = old.enabled
            settings = (ReviewLimits.load()?.own(settings) ?? settings).applying(old.limits ?? .init())
        }
        var options = RunOptions(enabled: enabled, settings: settings, excluded: [], reviewed: [],
                                 altText: [:], titles: [:], commentDate: RunOptions.commentDate(Date()))
        // The same items are counted as in the window.
        options.listed = ProfileSwitches(catalogue: catalogue, enabled: enabled, settings: settings).listed(answer: ProfileAnswer.last)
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
        let format = ExportFormat.starting(for: url)
        let outputName = CopyNames.suggested(for: url, ending: format.fileExtension)
        let pptxName = CopyNames.base(outputName) + ".pptx"
        let result = try await Engine.shared.apply(data, options: options, fileName: name, outputName: pptxName, date: AppModel.today)
        let fixed = result.fileData
        guard !fixed.isEmpty else {
            let detail = String(localized: "The fixed file was empty.")
            throw Failure(message: String(localized: "The accessible copy could not be saved: \(detail)"))
        }
        // Chosen just before the file is written: the same shortcut may be
        // running on another file whose copy has the same name.
        func destination() -> URL { CopyNames.unused(url.deletingLastPathComponent().appendingPathComponent(outputName)) }
        let saved: URL
        if format.needsKeynote || format.needsLibreOffice {
            saved = try await TemporaryFiles.withExportFolder { work in
                let converted = try await format.convert(fixed, named: pptxName, in: work)
                let place = destination()
                try FileManager.default.moveItem(at: converted, to: place)
                return place
            }
        } else {
            saved = destination()
            try fixed.write(to: saved, options: .atomic)
        }
        return Output(file: saved, changes: result.counts.changesApplied, needsReview: result.counts.needsReview, growth: SlideGrowth(result))
    }
}
