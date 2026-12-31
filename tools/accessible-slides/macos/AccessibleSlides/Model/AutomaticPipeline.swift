// SPDX-License-Identifier: GPL-3.0-or-later
// Automatic mode with no one checking each copy: used by the Make Slides
// Accessible action in Shortcuts, Siri, Spotlight and Finder Quick Actions, and
// for every copy that Automatic makes in the window (Batch). It applies every fix,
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
        let result: ApplyResult
    }

    struct Failure: LocalizedError {
        let message: String
        var errorDescription: String? { message }
    }

    /// The changes to make in one copy.
    struct Changes: Sendable {
        let enabled: [String: Bool]
        let settings: EngineSettings
        /// The checks whose findings a person is asked about.
        let listed: [String]
        /// The words in brackets in the copy's file name.
        var tag: String? = nil
    }

    /// A presentation that has been read, with suggestions that suit every copy of it.
    struct Prepared {
        let original: URL
        let data: Data
        let analysis: AnalysisResult
        let options: RunOptions
        let answers: DeckAnswers
        let answersKey: String?
        var isFromPDF: Bool { DeckOpening.route(for: original) == .pdf }
    }

    /// Makes an accessible copy of the presentation at `url`, beside it.
    @MainActor
    static func makeAccessible(_ url: URL) async throws -> Output {
        let changes = try await savedChanges()
        let prepared = try await prepare(url, with: changes)
        let format = ExportFormat.starting(for: url)
        return try await makeCopy(of: prepared, with: changes, format: format,
                                  at: url.deletingLastPathComponent().appendingPathComponent(CopyNames.suggested(for: url, profile: changes.tag, ending: format.fileExtension)))
    }

    /// Reads the presentation and writes the suggestions, once for all its copies.
    /// Checking finds the same things whatever is switched on, so any copy's `changes` will do.
    /// `inWindow` uses the answers a person has given for this presentation, and
    /// converts a PDF, as the window warns about that first.
    @MainActor
    static func prepare(_ url: URL, with changes: Changes, copies: Int = 1, inWindow: Bool = false, progress: AutomaticProgress = AutomaticProgress()) async throws -> Prepared {
        let name = url.lastPathComponent
        progress.stage = String(localized: "Checking slides")

        // 1. Get a .pptx to work on, converting other formats on this Mac.
        let pptxURL: URL
        switch DeckOpening.route(for: url) {
        case .read: pptxURL = url
        case .convertWithKeynote: pptxURL = try await KeynoteConverter.convertToPowerPoint(url)
        case .convertWithLibreOffice: pptxURL = try await OfficeConverter.convertToPowerPoint(url)
        case .pdf where inWindow: pptxURL = try await OfficeConverter.convertPDFToPowerPoint(url)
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

        // The UI tests open the same deck again and expect a fresh one.
        var answersKey: String?
        if inWindow, !UITestSupport.isActive {
            // A converted copy differs each time it is made, so the file the person chose is used.
            let chosen = pptxURL == url ? data : await DeckOpening.read(url)
            answersKey = await Task.detached { chosen.map(SavedAnswers.key) }.value
        }
        var answers = answersKey.flatMap(SavedAnswers.standard.load) ?? DeckAnswers()

        // No one reviews this copy before it is saved, so suggested alt text and
        // titles go into slide comments, never into the file as if checked.
        var options = RunOptions(enabled: changes.enabled, settings: changes.settings, excluded: [], reviewed: [],
                                 altText: [:], titles: [:], commentDate: RunOptions.commentDate(Date()))
        options.suggestAsComments = true
        options.use(answers)

        // 2. Check, then suggest titles and alt text (all unreviewed). Where
        // Natural Language finds slides clearly in one language, check again
        // with those so untagged text can be tagged.
        var analysis = try await Engine.shared.analyse(data, options: options)
        let hints = SlideLanguage.hints(for: analysis.slides ?? [])
        if !hints.isEmpty {
            options.languageHints = hints
        }
        let words = await AltTextSuggester.textInPictures(data, images: analysis.images)
        if !words.isEmpty { options.pictureText = words }
        let colours = await Thumbnail.colours(of: analysis.backdrops, in: data)
        if !colours.isEmpty { options.pictureColours = colours }
        if !words.isEmpty || !colours.isEmpty || SlideLanguage.canChange(analysis, hints: hints) {
            analysis = try await Engine.shared.analyse(data, options: options)
        }
        let slideText = Dictionary((analysis.slides ?? []).map { ($0.slide, $0.paragraphs) }, uniquingKeysWith: { first, _ in first })
        let slides = SlideContext.all(analysis.slides ?? [], hints: options.languageHints ?? [:])
        // The engine's titles, or better ones, for slides that have no answer yet.
        let isFromPDF = DeckOpening.route(for: url) == .pdf
        let printed = isFromPDF ? await DocumentReader.titles(inPDF: url, slides: analysis.slideCount) : [:]
        var titles: [TitleSuggestion] = []
        for title in analysis.titles {
            let kept = answers.titles[String(title.slide)]
            guard kept == nil || kept == TitleDecision(text: title.suggestion, reviewed: false) else { continue }
            answers.titles[String(title.slide)] = TitleDecision(text: printed[title.slide] ?? title.suggestion, reviewed: false)
            if printed[title.slide] == nil { titles.append(title) }
        }
        let images = analysis.images.filter { $0.needsAltText && answers.altText[$0.key] == nil }
        let (perTitle, perImage) = (OnDeviceIntelligence.titleSeconds, AltTextSuggester.seconds)
        progress.plan(writing: Double(titles.count) * perTitle + Double(images.count) * perImage, slides: analysis.slideCount, copies: copies)
        progress.stage = String(localized: "Preparing slide titles")
        await fewAtATime(titles) { title in
            await OnDeviceIntelligence.suggestTitle(paragraphs: slideText[title.slide] ?? [], language: slides[title.slide]?.language)
        } done: { title, better in
            if let better { answers.titles[String(title.slide)] = TitleDecision(text: better, reviewed: false) }
            progress.add(perTitle)
            return true
        }
        progress.stage = String(localized: "Writing alt text")
        let pictures = await Engine.shared.pictures(data, paths: images.compactMap(\.mediaPath))
        await fewAtATime(images) { image in
            await AltTextSuggester.suggestion(for: image, data: pictures.data(image.mediaPath), context: slides[image.slide])
        } done: { image, text in
            progress.add(perImage)
            // With no one to check them here, label-only guesses ("may show
            // indoor, furniture") are left out; the image is listed for review.
            if let text, !AltTextSuggester.isLabelGuess(text) {
                answers.altText[image.key] = AltTextDecision(text: text, decorative: false, reviewed: false)
            }
            return true
        }

        for (key, kept) in answers.altText where !kept.reviewed && AltTextSuggester.isLabelGuess(kept.text) { answers.altText[key] = nil }
        options.use(answers)
        progress.stage = String(localized: "Making your copy")
        return Prepared(original: url, data: data, analysis: analysis, options: options, answers: answers, answersKey: answersKey)
    }

    /// The Automatic mode fixes, with the person's own settings and the same profile as in the window.
    @MainActor
    private static func savedChanges() async throws -> Changes {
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
        // The same items are counted as in the window.
        let listed = ProfileSwitches(catalogue: catalogue, enabled: enabled, settings: settings).listed(answer: ProfileAnswer.last)
        let switches = ProfileSwitches(catalogue: catalogue, enabled: enabled, settings: settings)
        let savedProfiles = UserDefaults.standard.data(forKey: "savedProfiles").flatMap { try? JSONDecoder().decode([SavedProfile].self, from: $0) } ?? []
        let choice = switches.choice(saved: savedProfiles)
        let name = if case .saved(let id) = choice { savedProfiles.first { $0.id == id }?.name ?? "" } else { "" }
        let tag = CopyProfile(choices: [choice], name: name, catalogue: catalogue, enabled: enabled, settings: settings, answer: nil).fileTag
        return Changes(enabled: enabled, settings: settings, listed: listed, tag: tag)
    }

    /// Makes one copy and saves it at `place`, or beside it if that name is taken.
    @MainActor
    static func makeCopy(of prepared: Prepared, with changes: Changes, format: ExportFormat, at place: URL) async throws -> Output {
        var options = prepared.options
        options.enabled = changes.enabled
        options.settings = changes.settings
        options.listed = changes.listed
        let name = prepared.original.lastPathComponent
        let pptxName = CopyNames.base(place.lastPathComponent) + ".pptx"
        let result = try await Engine.shared.apply(prepared.data, options: options, fileName: name, outputName: pptxName, date: AppModel.today, convertedFrom: prepared.isFromPDF ? "pdf" : nil)
        let fixed = result.fileData
        guard !fixed.isEmpty else {
            let detail = String(localized: "The fixed file was empty.")
            throw Failure(message: String(localized: "The accessible copy could not be saved: \(detail)"))
        }
        // Chosen just before the file is written: the same shortcut may be
        // running on another file whose copy has the same name.
        func destination() -> URL { CopyNames.unused(place) }
        let saved: URL
        if format.needsKeynote || format.needsLibreOffice {
            saved = try await TemporaryFiles.withExportFolder { work in
                let converted = try await format.convert(fixed, named: pptxName, in: work)
                let free = destination()
                try FileManager.default.moveItem(at: converted, to: free)
                return free
            }
        } else {
            saved = destination()
            try fixed.write(to: saved, options: .atomic)
        }
        return Output(file: saved, changes: result.counts.changesApplied, needsReview: result.counts.needsReview, growth: SlideGrowth(result), result: result)
    }
}
