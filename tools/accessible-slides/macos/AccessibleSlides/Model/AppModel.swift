// SPDX-License-Identifier: GPL-3.0-or-later
// App state. Pro mode is the five-step flow (Import, Choose profiles, Choose
// fixes, Preview, Export). Automatic mode applies every fix with no decisions.
// The original file is never overwritten.

import AppKit
import Observation
import SwiftUI
import UniformTypeIdentifiers

enum Mode: String, CaseIterable, Identifiable {
    case automatic, pro
    var id: String { rawValue }
    var label: String { self == .automatic ? String(localized: "Automatic") : String(localized: "Review Each Change") }
}

enum ProStep: Int, CaseIterable, Identifiable, Comparable {
    case importFile, profiles, chooseFixes, preview, export
    var id: Int { rawValue }
    static func < (a: ProStep, b: ProStep) -> Bool { a.rawValue < b.rawValue }
    var title: String {
        switch self {
        case .importFile: String(localized: "Import")
        case .profiles: String(localized: "Choose profiles")
        case .chooseFixes: String(localized: "Choose fixes")
        case .preview: String(localized: "Preview")
        case .export: String(localized: "Export")
        }
    }
    /// For the line above a page's heading.
    var label: String { String(localized: "Step \(rawValue + 1) of \(Self.allCases.count)") }
}

/// Suggestions being written in the background, and how many are done.
struct SuggestionsBeingWritten: Equatable {
    let title: String
    let done: Int
    let total: Int
}

struct SavedCopy: Identifiable {
    let id = UUID()
    /// The copy, or the folder of copies when there are several.
    let file: URL
    /// The profiles that the copies in the folder are for. Empty for one copy.
    var profiles: [String] = []
    let report: URL?
    let counts: ApplyCounts
    /// What a person still has to look at, for the list on the saved sheet.
    let toCheck: [Item]
    /// Set when the copy has more slides than the deck.
    let growth: SlideGrowth?
    /// Which opened file it was made from (see `fileGeneration`).
    let generation: Int
}

/// Why a file could not be opened while another one is open.
struct OpenProblem {
    let message: String
    /// The PDF, when the problem is that the file is one.
    var pdf: URL?
}

struct RecentFile: Codable, Identifiable, Hashable {
    var id: String { path }
    let path: String
    let name: String
    let note: String
}

@Observable
@MainActor
final class AppModel {
    /// The setup questions are showing (SetupView.swift).
    var isSettingUp = false

    // MARK: Mode and navigation

    var mode: Mode {
        didSet { UserDefaults.standard.set(mode.rawValue, forKey: "mode") }
    }
    var step: ProStep = .importFile
    var furthestStep: ProStep = .importFile
    var slideProgress: String?
    private var progressToken = UUID()

    /// How much of the current conversion is done, from 0 to 1, while the
    /// engine works in Review Each Change. Nil when nothing is converting or
    /// the work cannot be measured.
    var conversionProgress: Double?

    private func reportSlide(_ number: Int, _ total: Int, _ pass: String = "") {
        guard number > 0, number <= total else { return }
        slideProgress = String(localized: "Working on slide \(number) out of \(total)") + (pass.isEmpty || !Self.isInEnglish ? "" : " · " + pass)
    }

    /// The engine names what it is doing in English, so it is only shown when
    /// the app itself is in English.
    private static let isInEnglish = Bundle.main.preferredLocalizations.first?.hasPrefix("en") ?? true

    private func progressHandler() -> Engine.ProgressHandler? {
        guard mode == .pro else { return nil }
        conversionProgress = 0
        // Each run has its own token, so a slide count still on its way from an
        // older run, or an older file, never moves this run's bar.
        let token = UUID()
        progressToken = token
        return { [weak self] number, total, pass, done in
            Task { @MainActor in
                guard let self, self.progressToken == token else { return }
                self.reportSlide(number, total, pass)
                // Only ever forward: a newer run starts again from 0 itself.
                if self.mode == .pro, self.isBusy { self.conversionProgress = max(self.conversionProgress ?? 0, done) }
            }
        }
    }

    // MARK: The open file

    var fileURL: URL?
    var fileData: Data?
    /// Finds this deck's answers in `SavedAnswers`. Nil keeps none.
    private var answersKey: String?
    var analysis: AnalysisResult?
    var preview: ApplyResult?
    /// The slide shown in the Before and After previews (1-based). Both panes
    /// always show the same slide.
    var previewSlide = 1
    /// Which of the slides the After preview shows (from 1), when the
    /// slide's text was moved onto new slides in the copy.
    var previewPart = 1
    /// How many slides the previewed slide became in the copy.
    var previewParts: Int {
        guard previewSlide >= 1, let parts = preview?.slideParts, previewSlide <= parts.count else { return 1 }
        return max(1, parts[previewSlide - 1])
    }
    var beforeSlideURL: URL?
    var afterSlideURL: URL?
    /// The slide, part and outlines that belong to `afterSlideURL`.
    private(set) var shown: ShownSlide?
    /// Width ÷ height of the slides, so each box is exactly the shape of its slide.
    var slideAspect: CGFloat = 16.0 / 9.0
    @ObservationIgnored private let slideCopies = SlideCopies(in: TemporaryFiles.slides, make: AppModel.oneSlide)
    private nonisolated static func oneSlide(_ deck: DeckVersion, _ number: Int) async throws -> Data {
        try await Engine.shared.slide(deck.data, number: number, slot: deck.slot, version: deck.version)
    }
    /// The open file and its accessible copy, as the previews use them.
    private var beforeDeck: DeckVersion?
    private var afterDeck: DeckVersion?
    private var slideRequest = 0
    private var previewRequest = 0
    /// Changes whenever another file is opened or the file is closed.
    private(set) var fileGeneration = 0
    /// Changes each time the person asks to open or close a file. A file
    /// still being converted or read when a newer request comes is dropped,
    /// so a slow .ppt, Keynote or iCloud file can never replace the one the
    /// person opened after it.
    private var openRequest = 0
    private var afterOffset: Int { preview?.slidesAddedAtStart ?? 0 }
    /// The slide in the copy that shows `part` (from 1) of original slide `number`.
    private func afterSlideNumber(_ number: Int, part: Int = 1) -> Int {
        if let map = preview?.slideMap, number >= 1, number <= map.count {
            let parts = preview?.slideParts?[number - 1] ?? 1
            return map[number - 1] + min(max(part, 1), max(parts, 1)) - 1
        }
        // A "Slides to review" slide at the start moves every slide on by one.
        return number + afterOffset
    }
    var thumbnails: [String: NSImage] = [:]

    // MARK: Choices

    var catalogue: Catalogue?
    var enabled: [String: Bool] = [:] { didSet { saveProfile() } }
    var settings: EngineSettings = .defaults {
        didSet {
            saveSettings()
            if settings.wcagLevel != oldValue.wcagLevel { changeLevel() } else if settings != oldValue { refreshFindings() }
        }
    }
    /// Set while a preset's limits are in `settings`.
    private var reviewLimits = ReviewLimits.load() {
        didSet {
            let kept = if let inSettings { inSettings.limits } else { reviewLimits }
            UserDefaults.standard.set(kept.flatMap { try? JSONEncoder().encode($0) }, forKey: ReviewLimits.key)
        }
    }
    /// The settings without those limits, for the next profile and Settings.
    var ownSettings: EngineSettings { reviewLimits?.own(settings) ?? settings }
    /// The smallest text size as the person set it. Settings changes this one.
    var ownMinimumPointSize: Int {
        get { ownSettings.minimumPointSize }
        set {
            guard var review = reviewLimits, settings.minimumPointSize == review.before.applying(review.limits).minimumPointSize else {
                settings.minimumPointSize = newValue
                return
            }
            review.before.minimumPointSize = newValue
            reviewLimits = review
            settings.minimumPointSize = review.before.applying(review.limits).minimumPointSize
        }
    }
    func restoreDefaultSettings() {
        reviewLimits = nil
        settings = .defaults
    }
    /// True while a profile's switches and limits are being set, one after the
    /// other, so a half-set profile is never kept as Custom.
    private var isSettingProfile = false
    var excluded: Set<String> = []
    var reviewed: Set<String> = []
    /// Ticked by hand on the checklist: the app can't tell.
    var triedScreenReader = false
    // The list in Preview (see AppModelReview.swift).
    var reviewFilter = ReviewFilter.everything
    var openRowID: String?
    /// How much was left in each row when it was listed, by its id.
    var listedRows: [String: Int] = [:]
    /// Goes up when the last one in the list is checked: the keyboard goes to Continue to Export.
    var finishedReviews = 0
    /// Goes up with Next Item and Previous Item: the keyboard goes to the item.
    var rowSteps = 0
    var rowOpens = 0
    var altText: [String: AltTextDecision] = [:]
    var titles: [String: TitleDecision] = [:]
    // Captions for videos (see AppModelCaptions.swift).
    var captions: [String: CaptionDecision] = [:]
    /// The first line of each video's captions that can't be used.
    var captionProblems: [String: Int] = [:]
    var captionTask: Task<Void, Never>?
    /// The video whose captions are being written.
    var captionsBeingWritten: String?
    /// Why captions could not be written or read, and for which video.
    var captionNote: (key: String, text: String)?
    /// Speaking prompts the person rewrote, by slide number (see AppModelPrompts.swift).
    var speakingPrompts: [String: String] = [:]
    var promptTask: Task<Void, Never>?
    /// The item whose prompts could not be reworded.
    var promptProblem: String?
    /// The reading order chosen in Preview, by slide number (see ReadingOrderPanel).
    private var readingOrder: [String: [String]] = [:]
    private var readingSkipped: [String: [String]] = [:]
    /// Plain-English wording to use, by slide number, then the paragraph as written.
    private var newWording: [String: [String: String]] = [:]
    /// Bigger changes the person chose, by item id (see `Item.offer`).
    var offers: Set<String> = []
    /// Table headings the person used, by `TableHeading.key`.
    var headings: [String: String] = [:]
    /// What is in the heading boxes: typed, or written by Apple Intelligence. Not in the copy until it is used.
    /// shortcut: typed headings that were never used are not kept after quitting, add them to `DeckAnswers` if people lose any.
    var headingDrafts: [String: String] = [:]
    /// The drafts Apple Intelligence wrote and nobody has changed.
    var writtenHeadings: Set<String> = []
    /// Language detected from each slide's text (Natural Language), sent to the engine.
    var languageHints: [String: String] = [:]
    /// The words Vision reads in each picture, sent to the engine.
    private var pictureText: [String: String] = [:]
    /// The colours of the pictures behind text, sent to the engine.
    private var pictureColours: [String: PictureColours] = [:]
    /// Plainer versions of long paragraphs from Apple Intelligence. Never applied.
    var plainEnglish: [PlainEnglishSuggestion] = []
    private var suggestionTask: Task<Void, Never>?
    /// Title suggestions for Review Each Change (read from a PDF, or written
    /// by Apple Intelligence), in the background like `altTextTask`.
    private var titleTask: Task<Void, Never>?
    /// How many slide titles have been looked at so far while `titleTask`
    /// runs; nil otherwise.
    var titleProgress: (done: Int, total: Int)?
    /// Alt text suggestions for Review Each Change, written in the background
    /// so Choose fixes and Preview can be used meanwhile. The copy is made
    /// again when the last one is written, and exporting waits for them (see
    /// `finishSuggestions`), so the saved file still matches the preview.
    private var altTextTask: Task<Void, Never>?
    var isWritingSuggestions: Bool { altTextTask != nil || titleTask != nil || captionTask != nil }
    /// How many of the images that need alt text have a suggestion so far,
    /// while `altTextTask` runs; nil otherwise. The first run after a macOS
    /// update can take a minute while the Mac prepares text recognition, so
    /// the wait is shown rather than left as a greyed-out button.
    var altTextProgress: (done: Int, total: Int)?
    /// What the progress box shows: alt text first, then slide titles.
    var writing: SuggestionsBeingWritten? {
        if let altTextProgress { return .init(title: String(localized: "Writing alt text"), done: altTextProgress.done, total: altTextProgress.total) }
        if let titleProgress { return .init(title: String(localized: "Preparing slide titles"), done: titleProgress.done, total: titleProgress.total) }
        return nil
    }

    // MARK: Export choices

    /// Settings: the format both modes start with, and the reports saved with
    /// it. Nil keeps the original's format, where that can be made.
    var defaultExportFormat = ExportFormat.saved {
        didSet {
            UserDefaults.standard.set(defaultExportFormat?.rawValue, forKey: "defaultExportFormat")
            exportFormat = startingFormat
        }
    }
    private var startingFormat: ExportFormat { .starting(for: fileURL) }
    var defaultReportFormats: Set<ReportFormat> = ReportFormat.saved {
        didSet {
            UserDefaults.standard.set(defaultReportFormats.map(\.rawValue).sorted(), forKey: "reportFormats")
            reportFormats = defaultReportFormats
        }
    }
    var exportFormat = ExportFormat.pptx {
        didSet { if !outputName.isEmpty { outputName = CopyNames.base(outputName) + "." + exportFormat.fileExtension } }
    }
    var reportFormats: Set<ReportFormat> = ReportFormat.saved
    var includeProfile = false
    var outputName = ""
    /// The file the copy is named after, until the person types a name.
    private var namedAfter: URL?

    // MARK: Status

    /// How many tasks are working. The app is busy while any of them is, so
    /// one task finishing does not hide the progress of another.
    private var busyCount = 0
    var isBusy: Bool { busyCount > 0 }
    private func beginBusy() { busyCount += 1 }
    private func endBusy() {
        busyCount = max(0, busyCount - 1)
        if busyCount == 0 { conversionProgress = nil; if mode == .pro { slideProgress = nil } }
    }
    var errorMessage: String?
    /// Shown as an alert: the screen behind belongs to the file that is open.
    var openProblem: OpenProblem?
    /// A PDF the person dropped or chose. The Import screen offers to convert
    /// it with LibreOffice; nothing happens unless they choose to.
    var pdfToConvert: URL?
    /// The open deck was made from a PDF, so its titles, reading order and
    /// structure were guessed. The screens and the report say so.
    var convertedFromPDF = false
    var saved: SavedCopy?
    var recents: [RecentFile] = []

    init() {
        // Earlier builds stored "basic" for what is now Automatic mode.
        let stored = UserDefaults.standard.string(forKey: "mode").map { $0 == "basic" ? Mode.automatic.rawValue : $0 }
        mode = stored.flatMap(Mode.init(rawValue:)) ?? .automatic // Automatic is the first-run default
        if let data = UserDefaults.standard.data(forKey: "settings"),
           let value = try? JSONDecoder().decode(EngineSettings.self, from: data) {
            settings = value
        }
        if let data = UserDefaults.standard.data(forKey: "recents"),
           let value = try? JSONDecoder().decode([RecentFile].self, from: data) {
            recents = value
        }
        // Files opened before Open Recent existed go into it too, oldest
        // first, so the menu and the Dock are not empty after an update.
        if NSDocumentController.shared.recentDocumentURLs.isEmpty {
            for recent in recents.reversed() where FileManager.default.fileExists(atPath: recent.path) {
                NSDocumentController.shared.noteNewRecentDocumentURL(URL(fileURLWithPath: recent.path))
            }
            recentDocuments = NSDocumentController.shared.recentDocumentURLs
        }
        isSettingUp = Setup.isDue(.standard)
        catalogueTask = Task { await loadCatalogue() }
        TemporaryFiles.removeLeftovers()
        SavedAnswers.standard.removeOld()
    }

    /// Loads the list of changes at launch. Checking a deck waits for it: a
    /// file opened from Finder can be read before the switches are known.
    private var catalogueTask: Task<Void, Never>?

    var windowTitle: String { fileURL?.lastPathComponent ?? "EverySlide" }

    func loadCatalogue() async {
        do {
            var catalogue = try await Engine.shared.catalogue()
            catalogue.level = settings.wcagLevel
            self.catalogue = catalogue
            var stored = (UserDefaults.standard.dictionary(forKey: "profile") as? [String: Bool]) ?? [:]
            let readingLevelKey = "readingLevelBelowAAA"
            if catalogue.level != .aaa, !UserDefaults.standard.bool(forKey: readingLevelKey) {
                stored = ProfileSwitches(catalogue: catalogue, enabled: stored, settings: settings).withReadingLevelFromProfile()
                UserDefaults.standard.set(true, forKey: readingLevelKey)
            }
            if !UserDefaults.standard.bool(forKey: ProfileAnswer.hasColourKey) {
                if let limits = ProfileSwitches(catalogue: catalogue, enabled: stored, settings: settings).limitsMissingColour() {
                    let own = ownSettings
                    isSettingProfile = true
                    reviewLimits = ReviewLimits(before: own, limits: limits)
                    settings = own.applying(limits)
                    isSettingProfile = false
                }
                UserDefaults.standard.set(true, forKey: ProfileAnswer.hasColourKey)
            }
            var values = ProfileSwitches(catalogue: catalogue, enabled: stored, settings: settings).completed()
            // A change added since follows the profiles chosen.
            if profileChoices.count > 1, let together {
                for (id, on) in together.enabled where stored[id] == nil { values[id] = on }
            }
            enabled = values
            if !OldAutomaticChoices.isDone {
                if let old = OldAutomaticChoices.saved(in: catalogue) {
                    setProfile(old.enabled, settings: ownSettings, limits: old.limits)
                } else {
                    ProfileAnswer.last = profileChoices[0].presetID
                }
                OldAutomaticChoices.forget()
            }
            rememberAudience(of: profileChoices)
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    /// Moves to the WCAG level chosen in Settings, and checks the open deck again.
    private func changeLevel() {
        guard let old = catalogue else { return }
        var new = old
        new.level = settings.wcagLevel
        let choices = profileChoices
        func moved(_ enabled: [String: Bool], _ settings: EngineSettings, _ choices: [ProfileChoice]) -> [String: Bool] {
            let switches = ProfileSwitches(catalogue: old, enabled: enabled, settings: settings)
            guard choices.count > 1, let before = profile(choices, in: old, own: settings), let after = profile(choices, in: new, own: settings) else {
                return switches.moved(to: new.level, choice: choices.count == 1 ? choices[0] : switches.choice(saved: savedProfiles)).enabled
            }
            return after.adjusted(from: before, to: enabled, settings).enabled
        }
        if let kept = inSettings {
            inSettings?.enabled = moved(kept.enabled, kept.settings, kept.chosen.count > 1 ? kept.chosen : [])
            inSettings?.settings.wcagLevel = new.level
        }
        let values = moved(enabled, settings, choices)
        catalogue = new
        enabled = values
        // Automatic makes its copy again when it is saved, as for any setting.
        // Before the profiles are chosen, nothing has been checked.
        guard mode == .pro, fileData != nil, analysis != nil || isBusy else { return }
        stopWorkOnFile()
        Task { await analyse() }
    }

    // MARK: Profiles

    var savedProfiles: [SavedProfile] = AppModel.loadSavedProfiles() {
        didSet {
            if let data = try? JSONEncoder().encode(savedProfiles) { UserDefaults.standard.set(data, forKey: "savedProfiles") }
        }
    }
    /// The last switch settings that matched no profile, so Custom can bring them back.
    private var customEnabled: [String: Bool] = (UserDefaults.standard.dictionary(forKey: "customProfile") as? [String: Bool]) ?? [:] {
        didSet { UserDefaults.standard.set(customEnabled, forKey: "customProfile") }
    }

    /// The preset's limits that went with them, if any.
    private var customLimits = UserDefaults.standard.data(forKey: "customLimits").flatMap({ try? JSONDecoder().decode(Preset.Limits.self, from: $0) }) {
        didSet { UserDefaults.standard.set(customLimits.flatMap { try? JSONEncoder().encode($0) }, forKey: "customLimits") }
    }

    private var customProfile: SavedProfile? {
        customEnabled.isEmpty ? nil : SavedProfile(name: "", enabled: customEnabled, limits: customLimits)
    }

    private static func loadSavedProfiles() -> [SavedProfile] {
        guard let data = UserDefaults.standard.data(forKey: "savedProfiles") else { return [] }
        return (try? JSONDecoder().decode([SavedProfile].self, from: data)) ?? []
    }

    private var switches: ProfileSwitches? { catalogue.map { ProfileSwitches(catalogue: $0, enabled: enabled, settings: settings) } }

    /// The profiles last chosen, in the order they are listed. Empty until one is.
    private var chosen = UserDefaults.standard.data(forKey: AutomaticChoices.profilesKey).flatMap({ try? JSONDecoder().decode([ProfileChoice].self, from: $0) }) ?? [] {
        didSet { UserDefaults.standard.set(try? JSONEncoder().encode(inSettings?.chosen ?? chosen), forKey: AutomaticChoices.profilesKey) }
    }

    /// What Settings had, while other profiles are ticked for the open
    /// presentation. They come back when it is closed (`returnProfiles`), and
    /// they are what is kept on disk, for Shortcuts and the next launch.
    private struct InSettings {
        let chosen: [ProfileChoice]
        var enabled: [String: Bool]
        var settings: EngineSettings
        let limits: ReviewLimits?
    }
    @ObservationIgnored private var inSettings: InSettings?

    /// The switches and settings to keep. A change made by hand counts for
    /// Settings too, unless it is to something that only the ticked profiles brought.
    private var kept: (enabled: [String: Bool], settings: EngineSettings) {
        guard let inSettings, let catalogue, let together else { return (enabled, settings) }
        let before = CopyProfile(choices: inSettings.chosen, name: "", catalogue: catalogue, enabled: inSettings.enabled, settings: inSettings.settings, answer: nil)
        let after = before.adjusted(from: together, to: enabled, settings)
        return (after.enabled, after.settings)
    }

    /// Puts back the profiles in Settings, once the presentation they were changed for is closed.
    private func returnProfiles() {
        guard let before = inSettings else { return }
        let now = kept
        inSettings = nil
        isSettingProfile = true
        chosen = before.chosen
        reviewLimits = before.limits
        enabled = now.enabled
        settings = now.settings
        isSettingProfile = false
        keepCustom()
    }

    /// The profiles in use: those chosen or, for one, the one the switches
    /// match now. Several stay as they are when a switch is changed by hand,
    /// as each of their copies takes the change (see `CopyProfile.adjusted`).
    var profileChoices: [ProfileChoice] {
        if chosen.count > 1, let catalogue {
            let several = chosen.filter { $0.values(in: catalogue, saved: savedProfiles, custom: customProfile) != nil }
            if several.count > 1 { return several }
        }
        return [switches?.choice(saved: savedProfiles) ?? .builtIn(.both)]
    }

    /// True when several profiles are in use and a switch or limit has been
    /// changed since. One profile becomes Custom instead.
    var hasOwnChanges: Bool { profileChoices.count > 1 && together?.isChanged(in: enabled, settings) == true }

    /// The answer to "Who is this for?", in words.
    var profileLabel: String { label(for: profileChoices) }

    private func label(for choices: [ProfileChoice]) -> String {
        guard choices.count > 1 else { return label(for: choices[0]) }
        // The audience is the same for all of them, so it is left out.
        return choices.map { choice in
            catalogue?.presets.first { $0.id == choice.presetID }?.need.fromCatalogue ?? label(for: choice)
        }.formatted(.list(type: .and))
    }

    private func label(for choice: ProfileChoice) -> String {
        if let id = choice.presetID, let preset = catalogue?.presets.first(where: { $0.id == id }) {
            return [preset.need, preset.audience].filter { !$0.isEmpty }.map(\.fromCatalogue).joined(separator: " · ")
        }
        return switch choice {
        case .builtIn, .preset: String(localized: "Neurodivergent only")
        case .saved(let id): savedProfiles.first { $0.id == id }?.name ?? String(localized: "Custom")
        case .custom: String(localized: "Custom")
        }
    }

    /// Where the slides will be used, for every need that asks. Remembered
    /// across needs that do not, such as Low vision.
    var audience = UserDefaults.standard.string(forKey: AutomaticChoices.audienceKey) ?? "" {
        didSet { UserDefaults.standard.set(audience, forKey: AutomaticChoices.audienceKey) }
    }

    private func rememberAudience(of choices: [ProfileChoice]) {
        let ids = choices.compactMap(\.presetID)
        if let preset = catalogue?.presets.first(where: { ids.contains($0.id) && !$0.audience.isEmpty }), preset.audience != audience { audience = preset.audience }
    }

    /// The same profiles for another audience.
    func moving(_ choices: Set<ProfileChoice>, to audience: String) -> Set<ProfileChoice> {
        Set(choices.map { choice in
            guard let need = catalogue?.presets.first(where: { $0.id == choice.presetID })?.need,
                  let preset = catalogue?.preset(need: need, audience: audience) else { return choice }
            return ProfileChoice(presetID: preset.id)
        })
    }

    /// The profiles that can be ticked: one for each need, then a person's own.
    /// Needs that ask where the slides will be used all have the same answer.
    private func offered(with ticks: Set<ProfileChoice>) -> [ProfileChoice] {
        guard let catalogue else { return [] }
        let inUse = catalogue.presets.filter { ticks.contains(ProfileChoice(presetID: $0.id)) }
        let place = inUse.first { !$0.audience.isEmpty }?.audience ?? audience
        let needs = catalogue.presets.filter(\.first).map { first in
            ProfileChoice(presetID: (inUse.first { $0.need == first.need } ?? catalogue.preset(need: first.need, audience: place) ?? first).id)
        }
        let own: [ProfileChoice] = hasCustomProfile || ticks.contains(.custom) ? [.custom] : []
        return needs + [.builtIn(.neurodivergentOnly)] + savedProfiles.map { .saved($0.id) } + own
    }

    /// Those profiles, each with what a copy for it needs. One in use has the
    /// changes made by hand since it was chosen.
    func copyProfiles(with ticks: Set<ProfileChoice>) -> [CopyProfile] {
        guard let catalogue else { return [] }
        let inUse = profileChoices, together = together
        return offered(with: ticks).compactMap { choice in
            // One profile on its own is the switches as they are.
            if inUse == [choice] { return current }
            guard inUse.contains(choice), let together else { return profile([choice], in: catalogue, own: ownSettings) }
            return profile([choice], in: catalogue, own: settingsBefore)?.adjusted(from: together, to: enabled, settings)
        }
    }

    /// One copy for each of these profiles.
    private func eachCopy(for choices: Set<ProfileChoice>) -> [CopyProfile] {
        copyProfiles(with: choices).filter { choices.isSuperset(of: $0.choices) }
    }

    /// One copy for each of these profiles and, when there are several, one
    /// with the changes for all of them.
    func copies(for choices: Set<ProfileChoice>) -> [CopyProfile] {
        let each = eachCopy(for: choices)
        guard each.count > 1 else { return each }
        // The profiles in use together are what Preview shows.
        let all = each.flatMap(\.choices) == profileChoices ? current : nil
        return each + [all ?? CopyProfile(all: each, name: Self.allProfiles, own: ownSettings)]
    }

    /// The copies on Export (see `ExportView`).
    var exportCopies: [CopyProfile] { copies(for: Set(profileChoices)) }

    private static var allProfiles: String { String(localized: "All selected profiles") }

    /// The switches and settings in use, for one copy that suits every profile in use.
    private var current: CopyProfile? {
        guard let catalogue else { return nil }
        let choices = profileChoices
        return CopyProfile(choices: choices, name: choices.count > 1 ? Self.allProfiles : profileLabel, catalogue: catalogue,
                           enabled: enabled, settings: settings, limits: currentLimits, answer: answer)
    }

    /// What the profiles last chosen bring, before any change by hand.
    private var together: CopyProfile? { catalogue.flatMap { profile(chosen, in: $0, own: settingsBefore) } }

    /// The settings the profiles in use were added to, so a number changed by
    /// hand since still counts as a change to them.
    private var settingsBefore: EngineSettings {
        var before = reviewLimits?.before ?? settings
        before.wcagLevel = settings.wcagLevel
        return before
    }

    /// Profiles as they come, over a person's own settings.
    private func profile(_ choices: [ProfileChoice], in catalogue: Catalogue, own: EngineSettings) -> CopyProfile? {
        let each = choices.compactMap { choice -> CopyProfile? in
            guard let (values, limits) = choice.values(in: catalogue, saved: savedProfiles, custom: customProfile) else { return nil }
            return CopyProfile(choices: [choice], name: label(for: choice), catalogue: catalogue, enabled: values,
                               settings: limits.map { own.applying($0) } ?? own, limits: limits, answer: choice.presetID)
        }
        return each.count > 1 ? CopyProfile(all: each, name: Self.allProfiles, own: own) : each.first
    }

    /// The presets that the switches came from (see `ProfileAnswer`).
    private var answer: String? { inSettings == nil ? ProfileAnswer.last : together?.answer }

    /// Sets the switches from one profile or several, for both modes and
    /// Shortcuts or, with `forThisFile`, for the open presentation only.
    func choose(_ choices: Set<ProfileChoice>, forThisFile: Bool = false) {
        guard let catalogue else { return }
        let all = catalogue.presets.map { ProfileChoice(presetID: $0.id) } + [.builtIn(.neurodivergentOnly)] + savedProfiles.map { .saved($0.id) } + [.custom]
        let ordered = all.filter(choices.contains), own = ownSettings
        guard let new = profile(ordered, in: catalogue, own: own) else { return }
        var values = new.enabled
        // The font is asked for apart from the profile, so an answer outlasts it.
        let font = ProfileSwitches.ownChoice
        if let before = profile(profileChoices, in: catalogue, own: own), let now = enabled[font], now != before.enabled[font] { values[font] = now }
        undoable(String(localized: "Profile")) {
            if !forThisFile {
                inSettings = nil
                ProfileAnswer.last = new.answer
            } else if inSettings == nil {
                inSettings = InSettings(chosen: chosen, enabled: enabled, settings: settings, limits: reviewLimits)
            }
            chosen = ordered
            setProfile(values, settings: own, limits: new.limits)
        }
        rememberAudience(of: ordered)
        announce(String(localized: "For: \(profileLabel)"))
    }

    /// Back to the profile that EverySlide starts with, its font change included.
    func restoreDefaultProfile() {
        choose([.builtIn(.both)])
        if let check = catalogue?.check(ProfileSwitches.ownChoice) { enabled[check.id] = check.defaultOn }
    }

    /// Sets the switches and the settings together.
    private func setProfile(_ values: [String: Bool], settings own: EngineSettings, limits: Preset.Limits?) {
        isSettingProfile = true
        enabled = values
        reviewLimits = limits.map { ReviewLimits(before: own, limits: $0) }
        settings = limits.map { own.applying($0) } ?? own
        isSettingProfile = false
        saveProfile()
    }

    /// The limits of the preset the switches came from, as they are now.
    private var currentLimits: Preset.Limits? {
        reviewLimits.map { review in
            Preset.Limits(minimumPointSize: review.limits.minimumPointSize.map { _ in settings.minimumPointSize },
                          longSentenceWords: review.limits.longSentenceWords.map { _ in settings.longSentenceWords },
                          readingLimit: review.limits.readingLimit.map { _ in settings.readingLimit },
                          backgroundColour: review.limits.backgroundColour.map { _ in settings.backgroundColour })
        }
    }

    /// Saves the current switches under a name, or replaces a saved profile with the same name.
    func saveCurrentProfile(named rawName: String) {
        let name = rawName.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !name.isEmpty else { return }
        let limits = currentLimits
        if let index = savedProfiles.firstIndex(where: { $0.name.localizedCaseInsensitiveCompare(name) == .orderedSame }) {
            savedProfiles[index].enabled = enabled
            savedProfiles[index].limits = limits
        } else {
            savedProfiles.append(SavedProfile(name: name, enabled: enabled, limits: limits))
        }
        announce(String(localized: "Profile saved: \(name)"))
    }

    /// Sets the switches and settings from a profile file.
    func loadProfile(from data: Data) throws {
        let file = try ProfileFile.read(data, current: settings)
        var values = enabled
        for (id, on) in file.enabled where catalogue?.check(id) != nil { values[id] = on }
        var loaded = file.settings.withinLimits
        // A font or background this version does not offer would leave its menu empty.
        if let fonts = catalogue?.fonts, !fonts.contains(loaded.font) { loaded.font = settings.font }
        if SlideBackground(rawValue: loaded.backgroundColour) == nil { loaded.backgroundColour = settings.backgroundColour }
        // A profile is about which changes to make. The level is this person's own setting.
        loaded.wcagLevel = settings.wcagLevel
        undoable(String(localized: "Profile")) {
            inSettings = nil
            chosen = []
            setProfile(values, settings: loaded, limits: nil)
        }
        ProfileAnswer.last = profileChoices[0].presetID
    }

    /// One saved profile for Settings, found by its id each time, so removing
    /// a profile never leaves a text field pointing at the wrong one.
    func savedProfile(_ profile: SavedProfile) -> Binding<SavedProfile> {
        Binding(
            get: { self.savedProfiles.first { $0.id == profile.id } ?? profile },
            set: { value in
                if let index = self.savedProfiles.firstIndex(where: { $0.id == profile.id }) { self.savedProfiles[index] = value }
            }
        )
    }

    /// True once switches have been set by hand, so Custom has something to bring back.
    var hasCustomProfile: Bool { !customEnabled.isEmpty }

    func deleteProfile(_ id: UUID) {
        savedProfiles.removeAll { $0.id == id }
    }

    private func saveProfile() {
        UserDefaults.standard.set(kept.enabled, forKey: "profile")
        keepCustom()
    }

    private func keepCustom() {
        if !isSettingProfile, catalogue != nil, profileChoices == [.custom] {
            customEnabled = enabled
            customLimits = currentLimits
        }
    }

    private func saveSettings() {
        keepCustom()
        if let data = try? JSONEncoder().encode(kept.settings) { UserDefaults.standard.set(data, forKey: "settings") }
    }

    /// The fonts for the font menus: the engine's list, and the saved font
    /// too if a later list no longer has it, so the menu always shows it.
    var fontChoices: [String] {
        var fonts = catalogue?.fonts ?? [EngineSettings.defaults.font]
        if !fonts.contains(settings.font) { fonts.append(settings.font) }
        return fonts
    }

    func isOn(_ id: String) -> Bool { enabled[id] ?? catalogue?.check(id)?.defaultOn ?? false }

    func binding(for id: String) -> Binding<Bool> {
        Binding(get: { self.isOn(id) }, set: { on in self.undoable(self.name(of: id)) { self.enabled[id] = on } })
    }

    /// A number or menu beside the switch for `check` on Choose fixes.
    func binding<Value: Sendable>(_ setting: WritableKeyPath<EngineSettings, Value> & Sendable, for check: String) -> Binding<Value> {
        Binding(get: { self.settings[keyPath: setting] },
                set: { value in self.undoable(self.name(of: check)) { self.settings[keyPath: setting] = value } })
    }

    // MARK: Opening files

    /// Types the Choose File panel lets you pick. PowerPoint (.pptx) is named
    /// by its system identifier as well as by extension, and any presentation
    /// can be picked so that the app can explain what to do with Keynote,
    /// OpenDocument, WPS, old .ppt and PDF files rather than greying them out.
    static let openableTypes: [UTType] = {
        var types: [UTType] = [.presentation]
        for identifier in ["org.openxmlformats.presentationml.presentation", "com.microsoft.powerpoint.ppt", "com.apple.keynote.key", "org.oasis-open.opendocument.presentation", "com.adobe.pdf"] {
            if let type = UTType(identifier) { types.append(type) }
        }
        for ext in ["pptx", "ppsx", "potx", "pptm", "ppt", "key", "odp", "pdf", "dps", "dpt"] {
            if let type = UTType(filenameExtension: ext) { types.append(type) }
        }
        return types
    }()

    func chooseFile() {
        let panel = NSOpenPanel()
        panel.allowedContentTypes = Self.openableTypes
        panel.allowsMultipleSelection = true
        panel.canChooseDirectories = true
        panel.message = String(localized: "Choose one or more presentations, or a folder")
        panel.prompt = String(localized: "Open")
        if panel.runModal() == .OK { open(panel.urls) }
    }

    /// The same panel for one presentation only.
    func chooseOneFile() {
        let panel = NSOpenPanel()
        panel.allowedContentTypes = Self.openableTypes
        if panel.runModal() == .OK { open(panel.urls) }
    }

    // MARK: Several copies at once

    /// Set while several copies are being set up, made or listed (BatchViews.swift).
    private(set) var batch: Batch?
    /// Copies with no place yet count too, as leaving them would lose them.
    var isMakingCopies: Bool { batch?.stage == .running || batch?.needsPlace == true }

    /// The finished copies, while one of their presentations is open in Preview.
    private(set) var finishedCopies: Batch?
    /// The mode they were made in.
    private var copiesMode = Mode.automatic
    /// The finished copy that is open, and its answers when it was opened.
    private var openCopy: (file: URL, profile: [ProfileChoice], answers: DeckAnswers)?
    /// True for a copy from the list, which was made that way.
    private var keepsSuggestionsAsComments = false
    var leavesSuggestionsAsComments: Bool { keepsSuggestionsAsComments || AutomaticChoices.leavesSuggestionsAsComments }
    /// The open copy is no longer what was saved.
    var hasChangedCopy: Bool {
        guard let openCopy else { return false }
        return finishedCopies?[openCopy.file, openCopy.profile]?.finished?.isChanged == true || !openCopy.answers.isSame(as: answers)
    }

    /// The profiles ticked on the screen that sets up copies.
    var ticked: Set<ProfileChoice> = []

    /// Automatic copies one presentation or a folder at once, for the profiles
    /// in Settings. Review Each Change asks who the copies are for first. A
    /// file that cannot be copied is opened, to say why.
    func open(_ urls: [URL]) {
        guard let first = urls.first else { return }
        let isOnlyOne = urls.count == 1 && !FolderScan.isFolder(first)
        if isMakingCopies {
            openProblem = OpenProblem(message: String(localized: "Copies are being made. Wait until they are finished or choose Cancel, then open the file again."))
        } else if isOnlyOne, mode == .pro || !Self.canCopy(first) {
            closeBatch()
            finishedCopies = nil
            openFile(first)
        } else if mode == .automatic {
            makeCopies(of: urls)
        } else {
            setUpCopies(of: urls)
        }
    }

    /// The file is there, and so is the app that its kind needs.
    private static func canCopy(_ url: URL) -> Bool {
        switch DeckOpening.route(for: url) {
        case .pdf, .macros, .notAPresentation: false
        case let route: FileManager.default.fileExists(atPath: url.path) && hasApp(for: route)
        }
    }

    private static func hasApp(for route: DeckOpening.Route) -> Bool {
        switch route {
        case .convertWithKeynote: KeynoteConverter.isAvailable
        case .convertWithLibreOffice: OfficeConverter.isAvailable
        default: true
        }
    }

    /// Closes the open file as opening another would: its answers are kept.
    private func leaveFile() {
        openRequest += 1
        openTask?.cancel()
        clearFile()
        isSettingUp = false
        openProblem = nil
        finishedCopies = nil
        batch = nil
    }

    /// Automatic: finds the presentations and makes the copies, with nothing to
    /// set up (Chris, 31 December 2026), each for one profile. The start page
    /// stays until they are found. `profiles` are those in Settings unless given.
    private func makeCopies(of urls: [URL], for profiles: [CopyProfile] = []) {
        leaveFile()
        startOpening { request in
            self.beginBusy()
            self.announce(String(localized: "Looking for presentations…"))
            await self.catalogueTask?.value
            let batch = self.newBatch()
            // Only one that a person chose to convert, after the warning.
            if let pdf = urls.first, urls.count == 1, DeckOpening.route(for: pdf) == .pdf { batch.use(pdf) } else { await batch.look(in: urls).value }
            self.endBusy()
            guard request == self.openRequest, self.mode == .automatic else { return }
            let profiles = profiles.isEmpty ? self.eachCopy(for: Set(self.profileChoices)) : profiles
            guard !batch.files.isEmpty else {
                return self.fail(String(localized: "EverySlide found no presentations that it can use. PDFs, files with macros and earlier copies are left out."))
            }
            batch.asksAtEnd = AutomaticChoices.asksWhereToSave
            batch.start(for: profiles)
            // The originals may be in a folder that cannot be written to.
            if batch.stage == .setUp, let place = Self.choosePlace(near: batch.place, message: batch.problem) {
                batch.savePlace = place
                batch.start(for: profiles)
            }
            if batch.stage == .setUp { self.fail(batch.problem ?? "") } else { self.batch = batch }
        }
    }

    /// Automatic: asks where the copies go once they are made (Chris, 31 December 2026).
    func saveCopies() {
        guard let batch, batch.needsPlace, !isExporting,
              let place = UITestSupport.exportFolder ?? Self.choosePlace(near: batch.place, message: String(localized: "Choose where to save the folder of copies.")) else { return }
        errorMessage = nil
        isExporting = true
        Task {
            defer { isExporting = false }
            do { try await batch.save(in: place) } catch { fail(error.localizedDescription) }
        }
    }

    /// Review Each Change: a folder or several files, on the screen that sets up copies.
    private func setUpCopies(of urls: [URL]) {
        if batch?.stage != .setUp {
            leaveFile()
            ticked = Set(profileChoices)
            batch = newBatch()
            step = .profiles
        }
        batch?.look(in: urls)
    }

    /// Asks for the folder that the folder of copies goes in.
    static func choosePlace(near folder: URL?, message: String? = nil) -> URL? {
        let panel = NSOpenPanel()
        panel.canChooseFiles = false
        panel.canChooseDirectories = true
        panel.canCreateDirectories = true
        panel.directoryURL = folder
        if let message { panel.message = message }
        panel.prompt = String(localized: "Choose")
        return panel.runModal() == .OK ? panel.url : nil
    }

    private func newBatch() -> Batch {
        let own = ownSettings
        let batch = Batch(profileNames: copyProfiles(with: Set(profileChoices)).map(\.name) + [Self.allProfiles], canOpen: Self.hasApp, read: { [weak self] url, profile, progress in
            func changes(_ profile: CopyProfile) -> AutomaticPipeline.Changes {
                .init(enabled: profile.enabled, settings: profile.settings, listed: profile.listed)
            }
            let prepared = try await AutomaticPipeline.prepare(url, with: changes(profile), copies: self?.batch?.items.first?.copies.count ?? 1, inWindow: true, progress: progress)
            // Kept for Preview. Small ones are moved to disk too, as a folder can hold very many.
            func onDisk(_ data: Data) -> Data { data.count < DeckFile.largeSize ? DeckFile.movedToDisk(data, largeSize: 0) : data }
            let data = onDisk(prepared.data)
            let format = ExportFormat.starting(for: url)
            // A whole folder would push everything else out of the short list.
            let isOnlyOne = self?.batch?.items.count == 1
            if isOnlyOne { self?.noteRecentDocument(url) }
            return { [weak self] copy, folder in
                let name = CopyNames.suggested(for: url, profile: copy.profile.fileTag, ending: format.fileExtension)
                let made = try await AutomaticPipeline.makeCopy(of: prepared, with: changes(copy.profile), format: format,
                                                                at: folder.appendingPathComponent(name))
                if isOnlyOne {
                    let note: () -> Void = { self?.addRecent(note: String(localized: "Exported \(Self.displayDate) · \(made.changes) changes"), for: url) }
                    if let batch = self?.batch, batch.asksAtEnd { batch.whenSaved = note } else { note() }
                }
                var (answers, result) = (prepared.answers, made.result)
                answers.enabled = copy.profile.enabled
                answers.settings = copy.profile.settings
                answers.limits = copy.profile.limits.map { ReviewLimits(before: own, limits: $0) }
                answers.profiles = copy.profile.choices
                result.fileData = onDisk(result.fileData)
                return (made.file, made.needsReview, FinishedCopy(data: data, analysis: prepared.analysis, options: prepared.options,
                                                                  answersKey: prepared.answersKey, answers: answers, result: result))
            }
        })
        batch.savePlace = UITestSupport.exportFolder
        return batch
    }

    func closeBatch() {
        batch?.cancel()
        batch = nil
        if fileURL == nil { step = .importFile }
    }

    /// Shows a finished copy as it was made, to see what a profile changes and
    /// check what is left. Nothing is checked or made again.
    func previewCopy(of file: URL, for profile: [ProfileChoice]) {
        guard let batch, batch.stage == .finished, let copy = batch[file, profile]?.finished else { return }
        openRequest += 1
        openTask?.cancel()
        clearFile()
        openProblem = nil
        self.batch = nil
        finishedCopies = batch
        copiesMode = mode
        fileURL = file
        namedAfter = file
        outputName = ""
        fileData = copy.data
        analysis = copy.analysis
        answersKey = copy.answersKey
        convertedFromPDF = DeckOpening.route(for: file) == .pdf
        exportFormat = startingFormat
        reportFormats = defaultReportFormats
        languageHints = copy.options.languageHints ?? [:]
        pictureText = copy.options.pictureText ?? [:]
        pictureColours = copy.options.pictureColours ?? [:]
        keepsSuggestionsAsComments = true
        var kept = copy.answers
        // The level is set in Settings, not for one presentation.
        kept.settings.wcagLevel = settings.wcagLevel
        if kept.profiles == profileChoices, kept.enabled == enabled, kept.settings == settings {
            kept.profiles = chosen
            kept.limits = reviewLimits
        } else {
            inSettings = InSettings(chosen: chosen, enabled: enabled, settings: settings, limits: reviewLimits)
        }
        answers = kept
        openCopy = (file, profile, answers)
        preview = copy.result
        beforeDeck = DeckVersion(slot: "before", data: copy.data)
        afterDeck = DeckVersion(slot: "after", data: copy.result.fileData)
        builtFingerprint = copy.isOutOfDate ? nil : buildFingerprint
        previewSlide = copy.result.mostChangedSlide
        if mode == .pro { startReview() } else { announce(copyHeading) }
        Task {
            await showSlide(previewSlide, announcing: false)
            await ensurePreview()
        }
    }

    /// Back from Preview, keeping the answers given there.
    func backToCopies() {
        finishTyping()
        if let openCopy, let preview, var copy = finishedCopies?[openCopy.file, openCopy.profile] {
            copy.finished?.isChanged = hasChangedCopy
            copy.finished?.answers = answers
            copy.finished?.answers.profiles = openCopy.profile
            copy.finished?.result = preview
            copy.finished?.isOutOfDate = builtFingerprint != buildFingerprint
            finishedCopies?[openCopy.file, openCopy.profile] = copy
        }
        openRequest += 1
        openTask?.cancel()
        clearFile()
        showFinishedCopies()
    }

    /// Returns to the list of copies that the file was opened from, if any.
    @discardableResult
    private func showFinishedCopies() -> Bool {
        guard let finishedCopies else { return false }
        self.finishedCopies = nil
        mode = copiesMode
        batch = finishedCopies
        if mode == .pro { step = .profiles }
        return true
    }

    /// The file being converted or read. Cancelled by a newer open or close,
    /// which stops LibreOffice if it is still working on the old one.
    private var openTask: Task<Void, Never>?

    /// Starts opening a file, in place of any still being opened.
    private func startOpening(_ work: @escaping (_ request: Int) async -> Void) {
        openTask?.cancel()
        let request = openRequest
        openTask = Task { await work(request) }
    }

    /// Says why a file could not be opened. With no file open, the start page
    /// says it. Otherwise an alert does, because the open file's screens stay
    /// as they are and may have nowhere to show it.
    private func failToOpen(_ message: String, pdf: URL? = nil) {
        if fileURL == nil {
            fail(message)
            pdfToConvert = pdf
        } else {
            openProblem = OpenProblem(message: message, pdf: pdf)
        }
    }

    private func openFile(_ url: URL) {
        // The presentation comes first. Unfinished setup is offered at the next launch.
        isSettingUp = false
        // An error about the file that is open stays until that file is replaced.
        if fileURL == nil { errorMessage = nil }
        openProblem = nil
        pdfToConvert = nil
        openRequest += 1
        openTask?.cancel()
        let name = url.lastPathComponent
        switch DeckOpening.route(for: url) {
        case .read: startOpening { await self.load(url, request: $0) }
        case .convertWithKeynote: startOpening { await self.convertAndLoad(url, withKeynote: true, request: $0) }
        case .convertWithLibreOffice: startOpening { await self.convertAndLoad(url, request: $0) }
        // The Import screen then offers to convert the PDF anyway, with a
        // warning; the original deck stays the recommended choice.
        case .pdf: failToOpen(DeckOpening.Problem.pdf.message(for: name), pdf: url)
        case .macros: failToOpen(DeckOpening.Problem.macros.message(for: name))
        case .notAPresentation: failToOpen(DeckOpening.Problem.notAPresentation.message(for: name))
        }
    }

    /// Converts the PDF on the Import screen with LibreOffice, after the
    /// person has read the warning and chosen to. The PDF is never changed.
    func convertPDF() {
        guard let url = pdfToConvert, !isBusy else { return }
        convertPDF(url)
    }

    /// The same, for the alert shown when another file is open.
    func convertPDF(_ url: URL) {
        if mode == .automatic { return makeCopies(of: [url]) }
        if fileURL == nil { errorMessage = nil }
        openRequest += 1
        startOpening { await self.convertAndLoad(url, fromPDF: true, request: $0) }
    }

    /// Old PowerPoint (.ppt), OpenDocument (.odp) and WPS files are converted
    /// to a temporary .pptx copy with LibreOffice on this Mac; Keynote files
    /// are converted by Keynote. A PDF is converted with LibreOffice only when
    /// the person chooses to. The accessible copy is still saved next to the
    /// original file, which is never changed.
    private func convertAndLoad(_ url: URL, withKeynote: Bool = false, fromPDF: Bool = false, request: Int) async {
        let name = url.lastPathComponent
        beginBusy()
        if fromPDF {
            announce(String(localized: "Converting \(name) to slides with LibreOffice. Check every slide carefully afterwards."))
        } else if withKeynote {
            announce(String(localized: "Converting \(name) to PowerPoint (.pptx) with Keynote."))
        } else {
            announce(String(localized: "Converting \(name) to PowerPoint (.pptx) with LibreOffice."))
        }
        // Make sure a file stored only in iCloud Drive or OneDrive is downloaded.
        await Task.detached(priority: .userInitiated) {
            var coordinationError: NSError?
            NSFileCoordinator(filePresenter: nil).coordinate(readingItemAt: url, options: [], error: &coordinationError) { _ in }
        }.value
        do {
            let converted: URL
            if fromPDF {
                converted = try await OfficeConverter.convertPDFToPowerPoint(url)
            } else if withKeynote {
                converted = try await KeynoteConverter.convertToPowerPoint(url)
            } else {
                converted = try await OfficeConverter.convertToPowerPoint(url)
            }
            endBusy()
            // The person opened or closed another file while this one was
            // converting: leave theirs alone and drop the converted copy.
            guard request == openRequest else {
                try? FileManager.default.removeItem(at: converted.deletingLastPathComponent())
                return
            }
            pdfToConvert = nil
            await load(converted, presentedAs: url, fromPDF: fromPDF, request: request)
            // load() has read the converted copy into memory, so the
            // temporary folder it was made in is no longer needed.
            try? FileManager.default.removeItem(at: converted.deletingLastPathComponent())
        } catch {
            endBusy()
            guard request == openRequest else { return }
            // Keep the offer, so the person can install LibreOffice and try
            // again, or choose the original file.
            failToOpen(error.localizedDescription, pdf: fromPDF ? url : nil)
        }
    }

    /// Reads the file, downloading it first if it is stored only in iCloud
    /// Drive or OneDrive, then checks that it really is a .pptx file.
    /// `original` is the file the person chose, when `url` is a converted copy.
    private func load(_ url: URL, presentedAs original: URL? = nil, fromPDF: Bool = false, request: Int) async {
        let name = (original ?? url).lastPathComponent
        beginBusy()
        let read = await DeckOpening.read(url)
        // A converted copy differs each time it is made, so the file the person chose is used.
        let chosen = if let original { await DeckOpening.read(original) } else { read }
        // The UI tests open the same deck again and expect a fresh one.
        let key = UITestSupport.isActive ? nil : await Task.detached { chosen.map(SavedAnswers.key) }.value
        endBusy()
        // A newer open or close came while this file was being read.
        guard request == openRequest else { return }
        if let problem = DeckOpening.problem(with: read) {
            failToOpen(problem.message(for: name))
            return
        }
        guard let data = read else { return }
        // It could not be copied when it was chosen, but can be now.
        if mode == .automatic { return makeCopies(of: [original ?? url]) }
        resetFileState()
        finishedCopies = nil
        errorMessage = nil
        // The last file's step has nothing to show for this one yet.
        step = .importFile
        furthestStep = .importFile
        convertedFromPDF = fromPDF
        noteRecentDocument(original ?? url)
        fileURL = original ?? url
        fileData = data
        answersKey = key
        if let kept = key.flatMap(SavedAnswers.standard.load) {
            excluded = kept.undone
            reviewed = kept.kept
            altText = kept.altText
            titles = kept.titles
            captions = kept.captions
            readingOrder = kept.readingOrder
            readingSkipped = kept.readingSkipped
            newWording = kept.newWording
            offers = kept.offers
            headings = kept.headings
            speakingPrompts = kept.speakingPrompts
        }
        beforeDeck = DeckVersion(slot: "before", data: data)
        exportFormat = startingFormat
        reportFormats = defaultReportFormats
        outputName = ""
        namedAfter = original ?? url
        forgetUndo()
        Task { await askForProfiles() }
    }

    private func fail(_ message: String) {
        errorMessage = message
        announce(message)
    }

    /// The Start Again box is showing (see StartAgainSheet).
    var isAskingToStartAgain = false

    /// Closing the deck loses the alt text, titles and other choices made for
    /// it, so the person is asked first. Done on the saved sheet does not ask.
    func askToStartAgain() {
        guard fileURL != nil, saved == nil else { return }
        isAskingToStartAgain = true
    }

    /// File › Close File. The answers are kept as when another file is opened.
    func closeKeepingAnswers() {
        if finishedCopies != nil { return backToCopies() }
        // Without a key nothing has been saved, so closing would lose the answers.
        guard answersKey != nil else { return askToStartAgain() }
        finishTyping()
        leaveFile()
    }

    /// Closes the deck and deletes its answers.
    func closeFile() {
        openRequest += 1
        openTask?.cancel()
        if let answersKey { SavedAnswers.standard.remove(answersKey) }
        clearFile()
        showFinishedCopies()
    }

    /// The file that was opened cannot be checked: back to the start page,
    /// with the reason. Another file may already be opening, so unlike
    /// closing, this leaves that alone.
    private func abandonFile(_ message: String) {
        clearFile()
        if showFinishedCopies() { openProblem = OpenProblem(message: message) } else { fail(message) }
    }

    private func clearFile() {
        resetFileState()
        errorMessage = nil
        convertedFromPDF = false
        pdfToConvert = nil
        fileURL = nil
        fileData = nil
        step = .importFile
        furthestStep = .importFile
    }

    private func resetFileState() {
        // Work still running for the previous file must not change this one.
        fileGeneration += 1
        answersKey = nil
        openCopy = nil
        keepsSuggestionsAsComments = false
        forgetUndo()
        isAskingToStartAgain = false
        slideRequest += 1
        previewRequest += 1
        slideCopies.discardAll()
        forgetList()
        analysis = nil
        preview = nil
        previewSlide = 1
        previewPart = 1
        beforeSlideURL = nil
        afterSlideURL = nil
        shown = nil
        beforeDeck = nil
        afterDeck = nil
        thumbnails = [:]
        excluded = []
        reviewed = []
        triedScreenReader = false
        altText = [:]
        titles = [:]
        captions = [:]
        captionProblems = [:]
        captionNote = nil
        readingOrder = [:]
        readingSkipped = [:]
        newWording = [:]
        offers = []
        headings = [:]
        headingDrafts = [:]
        writtenHeadings = []
        speakingPrompts = [:]
        promptTask?.cancel()
        promptTask = nil
        promptProblem = nil
        previewRebuild.cancel()
        copyTask?.cancel()
        suggestionTask?.cancel()
        suggestionTask = nil
        stopTitleSuggestions()
        stopAltTextSuggestions()
        stopWritingCaptions()
        languageHints = [:]
        pictureText = [:]
        pictureColours = [:]
        plainEnglish = []
        copiesLeftOut = []
        saved = nil
        returnProfiles()
    }

    private func forgetList() {
        reviewFilter = .everything
        openRowID = nil
        listedRows = [:]
    }

    private var safeBaseName: String {
        guard outputName.isEmpty, let original = namedAfter ?? fileURL else { return CopyNames.safeBase(outputName, original: fileURL) }
        // Worked out when it is used, as profiles can be changed until then.
        return CopyNames.safeBase(CopyNames.suggested(for: original, profile: current?.fileTag), original: fileURL)
    }

    /// The PowerPoint name, used for the preview and the report.
    private var pptxName: String { safeBaseName + ".pptx" }

    // MARK: Pro flow

    func go(to step: ProStep) {
        guard step.rawValue <= furthestStep.rawValue + 1 else { return }
        // An error belongs to the step it happened on. One that still applies
        // comes back when the copy is made again.
        errorMessage = nil
        let isNew = self.step != step
        // The buttons stay where they are while the page changes around them,
        // so VoiceOver is told which step this is (WCAG 2.2 SC 4.1.3).
        if isNew, self.step != .importFile, step != .importFile { announce(String(localized: "Step \(step.rawValue + 1), \(step.title)")) }
        self.step = step
        furthestStep = max(furthestStep, step)
        if isNew, step == .profiles { ticked = Set(profileChoices) }
        if isNew, step == .preview { startList() }
        // The fixes are applied once, on the way into Preview. Moving on to
        // Export, or back and forth, reuses that copy unless a choice has
        // changed since (Chris, 17 December 2026: fewer waits between steps).
        if step == .preview || step == .export {
            Task {
                await ensurePreview()
                if self.step == .preview { openFirstRow() }
            }
        }
    }

    /// The deck is open: next, who the copies are for.
    private func askForProfiles() async {
        let generation = fileGeneration
        // A file opened from Finder can be read before the profiles are known.
        await catalogueTask?.value
        guard generation == fileGeneration else { return }
        go(to: .profiles)
        announce(String(localized: "Step \(step.rawValue + 1), \(step.title)"))
    }

    /// Uses the profiles ticked, for this presentation, and goes on to the changes they need.
    func reviewTickedProfiles() {
        guard !isBusy, !ticked.isEmpty else { return }
        // Choosing them again would undo switches changed by hand.
        if ticked != Set(profileChoices) {
            choose(ticked, forThisFile: true)
            copiesLeftOut = []
        }
        if analysis == nil { Task { await analyse() } } else { go(to: .chooseFixes) }
    }

    func next() {
        if let following = ProStep(rawValue: step.rawValue + 1) { go(to: following) }
    }

    func back() {
        if let previous = ProStep(rawValue: step.rawValue - 1) { go(to: previous) }
    }

    /// The same in both modes, so a switch of mode keeps every choice.
    var options: RunOptions {
        var options = RunOptions(
            enabled: enabled,
            settings: settings,
            excluded: [],
            reviewed: [],
            altText: [:],
            titles: [:],
            commentDate: RunOptions.commentDate(Date()),
            languageHints: languageHints.isEmpty ? nil : languageHints,
            pictureText: pictureText.isEmpty ? nil : pictureText
        )
        options.use(answers)
        // Settings › Automatic can leave unchecked alt text and titles as
        // slide comments instead of writing them into the file (the default).
        if leavesSuggestionsAsComments { options.suggestAsComments = true }
        // A person is asked only about what belongs to the profile in use.
        options.listed = switches?.listed(answer: answer)
        if !pictureColours.isEmpty { options.pictureColours = pictureColours }
        return options
    }

    /// Checks the deck. When Natural Language finds slides clearly in one
    /// language, Vision finds words in pictures, or there are pictures behind
    /// text, checks once more with those, so untagged text can be tagged,
    /// pictures of text listed and contrast measured.
    private func analyseWithLanguages(_ data: Data) async throws -> AnalysisResult {
        await catalogueTask?.value
        let generation = fileGeneration
        languageHints = [:]
        let first = try await Engine.shared.analyse(data, options: options, progress: progressHandler())
        let hints = SlideLanguage.hints(for: first.slides ?? [])
        // Read once for each file, whatever the level, as the level can change later.
        let words = await pictureText.isEmpty ? AltTextSuggester.textInPictures(data, images: first.images) : [:]
        let known = pictureColours
        let colours = await Thumbnail.colours(of: first.backdrops.filter { known[$0] == nil }, in: data)
        guard generation == fileGeneration else { return first }
        pictureColours.merge(colours) { $1 }
        languageHints = hints
        if !words.isEmpty { pictureText = words }
        guard !words.isEmpty || !colours.isEmpty || SlideLanguage.canChange(first, hints: hints) else { return first }
        return try await Engine.shared.analyse(data, options: options, progress: progressHandler())
    }

    /// For a deck converted from a PDF, replaces the engine's title
    /// suggestions with the title Vision reads on each page of the PDF
    /// (macOS 26 and later, on this Mac only), still unreviewed. LibreOffice
    /// makes one slide from each page, so page n is slide n; when the counts
    /// differ nothing is changed. Leaves any title the person has already
    /// changed or checked. Runs before improveTitles, so a title printed on
    /// the page is kept rather than replaced by a written one.
    func readTitlesFromPDF(_ result: AnalysisResult) async {
        guard convertedFromPDF, DocumentReader.isAvailable, result.titles.contains(where: { isUnchanged($0) }), let url = fileURL else { return }
        let titleGeneration = fileGeneration
        let read = await DocumentReader.titles(inPDF: url, slides: result.slideCount)
        // Another file may have been opened while Vision was reading.
        guard !Task.isCancelled, titleGeneration == fileGeneration else { return }
        for title in result.titles {
            guard let text = read[title.slide], isUnchanged(title) else { continue }
            titles[String(title.slide)] = TitleDecision(text: text, reviewed: false)
        }
    }

    /// The title is still the engine's suggestion: not checked, edited or improved.
    private func isUnchanged(_ title: TitleSuggestion) -> Bool {
        guard let current = titles[String(title.slide)] else { return false }
        return !current.reviewed && current.text == title.suggestion
    }

    /// Replaces the engine's title suggestions with Apple Intelligence ones,
    /// still unreviewed, where this Mac can make them. Leaves any title the
    /// person has already changed or checked.
    func improveTitles(_ result: AnalysisResult) async {
        let titleGeneration = fileGeneration
        guard OnDeviceIntelligence.isOn else { return }
        let slides = Dictionary((result.slides ?? []).map { ($0.slide, $0.paragraphs) }, uniquingKeysWith: { first, _ in first })
        let languages = SlideContext.all(result.slides ?? [], hints: languageHints)
        // Asked before the model writes, so Review Items does not wait for titles Automatic has improved.
        let toWrite = result.titles.filter { isUnchanged($0) }
        var written = 0
        await fewAtATime(toWrite) { title in
            await OnDeviceIntelligence.suggestTitle(paragraphs: slides[title.slide] ?? [], language: languages[title.slide]?.language)
        } done: { title, better in
            // Another file may have been opened while the model was writing.
            guard titleGeneration == fileGeneration else { return false }
            written += 1
            // Only set (and so only counted) for Review Each Change's task.
            if let progress = titleProgress { titleProgress = (progress.total - toWrite.count + written, progress.total) }
            if let better, isUnchanged(title) { titles[String(title.slide)] = TitleDecision(text: better, reviewed: false) }
            return true
        }
    }

    /// Plainer versions of long paragraphs (25 words or more), up to 12, when
    /// the person has turned this on. Shown in Preview; Replace Text applies one.
    func suggestPlainEnglish(_ result: AnalysisResult) async {
        // Another file is open by now, and these are its suggestions.
        if Task.isCancelled { return }
        plainEnglish = []
        guard OnDeviceIntelligence.isOn, IntelligenceSettings.suggestPlainEnglish else { return }
        var found = 0
        let languages = SlideContext.all(result.slides ?? [], hints: languageHints)
        for slide in result.slides ?? [] {
            for paragraph in slide.paragraphs where paragraph.split(separator: " ").count >= 25 {
                if Task.isCancelled || found >= 12 { return }
                // The paragraph's own language where it is clear, else the slide's.
                let language = SlideLanguage.detect(paragraph) ?? languages[slide.slide]?.language
                let text = await OnDeviceIntelligence.plainEnglish(paragraph, language: language)
                // Another file may have been opened while the model was writing.
                if Task.isCancelled { return }
                if let text {
                    plainEnglish.append(PlainEnglishSuggestion(slide: slide.slide, original: paragraph, suggestion: text))
                    found += 1
                }
            }
        }
    }

    /// Title and plain-English suggestions in the background, so the review
    /// screen opens at once.
    private func startOnDeviceSuggestions(_ result: AnalysisResult) {
        suggestionTask?.cancel()
        stopTitleSuggestions()
        guard OnDeviceIntelligence.isOn || (convertedFromPDF && DocumentReader.isAvailable) else { return }
        let generation = fileGeneration
        if !result.titles.isEmpty { titleProgress = (0, result.titles.count) }
        let titles = Task {
            await readTitlesFromPDF(result)
            await improveTitles(result)
            // A newer file or mode has its own task and progress.
            guard generation == fileGeneration else { return }
            titleProgress = nil
            titleTask = nil
            addSuggestionsToPreview()
        }
        titleTask = titles
        // Plain-English suggestions are only shown, never applied, so the
        // copy does not wait for them, and nor are heading drafts. They follow the titles, as before.
        suggestionTask = Task {
            await titles.value
            await draftHeadings(result)
            await suggestPlainEnglish(result)
        }
    }

    private func stopTitleSuggestions() {
        titleTask?.cancel()
        titleTask = nil
        titleProgress = nil
    }

    func analyse() async {
        guard let fileData else { return }
        beginBusy()
        defer { endBusy() }
        let generation = fileGeneration
        do {
            let result = try await analyseWithLanguages(fileData)
            // A different file was opened while this one was being checked.
            guard generation == fileGeneration else { return }
            analysis = result
            addTitleSuggestions(result)
            startOnDeviceSuggestions(result)
            step = .chooseFixes
            furthestStep = .chooseFixes
            announce(String(localized: "\(fileURL?.lastPathComponent ?? String(localized: "File")) has \(result.slideCount) slides. Found \(issueCount(result)) issues."))
            addRecent(checked: result)
            startAltTextSuggestions()
        } catch {
            guard generation == fileGeneration else { return }
            abandonFile(error.localizedDescription)
        }
    }

    @ObservationIgnored private var refreshTask: Task<Void, Never>?

    /// Checks the deck again after a limit changes on Choose Fixes, so the
    /// slides listed beside each fix match it. Quiet: the step, titles, alt
    /// text and the page all stay as they are.
    private func refreshFindings() {
        refreshTask?.cancel()
        guard mode == .pro, analysis != nil, let fileData else { return }
        let generation = fileGeneration
        refreshTask = Task {
            // Several clicks on a stepper make one check.
            try? await Task.sleep(for: .milliseconds(400))
            guard !Task.isCancelled, generation == fileGeneration,
                  let result = try? await Engine.shared.analyse(fileData, options: options, progress: nil),
                  !Task.isCancelled, generation == fileGeneration else { return }
            analysis = result
        }
    }

    /// The engine's title suggestions, for slides with no answer yet. After a
    /// mode switch, titles the person wrote or checked are still there.
    private func addTitleSuggestions(_ result: AnalysisResult) {
        for title in result.titles where titles[String(title.slide)] == nil {
            titles[String(title.slide)] = TitleDecision(text: title.suggestion, reviewed: false)
        }
    }

    /// What is left to check, counted the same way for every screen.
    var review: ReviewList {
        ReviewList(images: analysis?.images ?? [], titles: titles, altText: altText, items: preview?.items ?? [],
                   kept: reviewed, undone: excluded, altTextOn: isOn("alt-text"), titlesOn: isOn("slide-titles"))
    }

    /// How many slides were added, if any were.
    var growth: SlideGrowth? { preview.flatMap(SlideGrowth.init) }

    /// The heading for a finished copy. It says ready only when no alt text
    /// is missing and no alt text or title is unchecked.
    var copyHeading: String {
        review.isReady ? String(localized: "Your accessible copy is ready") : String(localized: "Your copy still needs checking")
    }

    /// Kinds of issue, the number Choose fixes shows, not places on slides.
    func issueCount(_ result: AnalysisResult) -> Int {
        Set(result.items.map(\.checkId)).count
    }

    /// Starts the thumbnails and alt text suggestions in the background, so
    /// the Choose Fixes screen is ready (and not busy) at once.
    private func startAltTextSuggestions() {
        stopAltTextSuggestions()
        let generation = fileGeneration
        altTextTask = Task {
            await loadImages(suggest: true, showProgress: true)
            // A newer file or mode has its own task and progress.
            guard generation == fileGeneration else { return }
            altTextProgress = nil
            altTextTask = nil
            addSuggestionsToPreview()
        }
    }

    private func stopAltTextSuggestions() {
        altTextTask?.cancel()
        altTextTask = nil
        altTextProgress = nil
    }

    /// Makes the copy in Preview again, once, with everything written since.
    private func addSuggestionsToPreview() {
        if !isWritingSuggestions, step >= .preview { buildPreviewSoon() }
    }

    /// True while an export waits for the last suggestions. The person can
    /// stop waiting, which stops the export too.
    private(set) var isWaitingToExport = false
    func stopWaitingToExport() { isWaitingToExport = false }

    /// Waits for alt text and title suggestions still being written, so a
    /// copy is never saved without them. False if the person stopped it or
    /// opened another file.
    private func finishSuggestions() async -> Bool {
        guard isWritingSuggestions else { return true }
        let generation = fileGeneration
        isWaitingToExport = true
        defer { isWaitingToExport = false }
        announce(String(localized: "Suggestions are still being written. Your copy is saved when they are done."))
        while isWritingSuggestions, isWaitingToExport, generation == fileGeneration {
            try? await Task.sleep(for: .milliseconds(200))
        }
        return isWaitingToExport && generation == fileGeneration
    }

    /// Loads thumbnails and, when asked, writes unreviewed alt text suggestions.
    func loadImages(suggest: Bool, showProgress: Bool = false) async {
        guard let fileData, let analysis else { return }
        let generation = fileGeneration
        let paths = analysis.images.compactMap(\.mediaPath)
        let pictures = await Engine.shared.pictures(fileData, paths: paths)
        // A logo on every slide is one picture, so it needs one thumbnail.
        var made: [String: NSImage] = [:]
        let slides = SlideContext.all(analysis.slides ?? [], hints: languageHints)
        let toSuggest = suggest ? analysis.images.filter { $0.needsAltText && altText[$0.key] == nil } : []
        var suggested = 0
        if showProgress, !toSuggest.isEmpty { altTextProgress = (0, toSuggest.count) }
        for image in analysis.images {
            guard generation == fileGeneration else { return }
            if thumbnails[image.key] == nil, let path = image.mediaPath, let data = pictures.data(path) {
                if made[path] == nil { made[path] = await Thumbnail.make(from: data) }
                guard generation == fileGeneration else { return }
                if let thumbnail = made[path] { thumbnails[image.key] = thumbnail }
            }
        }
        await fewAtATime(toSuggest) { image in
            await AltTextSuggester.suggestion(for: image, data: pictures.data(image.mediaPath), context: slides[image.slide])
        } done: { image, text in
            guard generation == fileGeneration else { return false }
            if let text, altText[image.key] == nil { altText[image.key] = AltTextDecision(text: text, decorative: false, reviewed: false) }
            suggested += 1
            if showProgress { altTextProgress = (suggested, toSuggest.count) }
            return true
        }
    }

    /// What the preview on hand was made from (see `buildFingerprint`).
    @ObservationIgnored private var builtFingerprint: String?

    /// Everything the engine is given to make the copy, as one string: the
    /// choices (with lists sorted, so order never matters), the copy's name,
    /// today's date and the PDF flag. The time stamped on slide comments is
    /// left out, as it changes every second. So is which file is open, as
    /// opening one clears the preview.
    private var buildFingerprint: String? {
        var choices = options
        choices.commentDate = nil
        choices.excluded.sort()
        choices.reviewed.sort()
        let encoder = JSONEncoder()
        encoder.outputFormatting = .sortedKeys
        guard let data = try? encoder.encode(choices), let json = String(data: data, encoding: .utf8) else { return nil }
        return [json, pptxName, Self.today, convertedFromPDF ? "pdf" : ""].joined(separator: "|")
    }

    /// Makes the accessible copy only if the one on hand was made from
    /// different choices. The preview and the export are then the very same
    /// bytes, so the preview always matches what is saved.
    @discardableResult
    func ensurePreview() async -> Bool {
        if preview != nil, afterDeck != nil, let built = builtFingerprint, built == buildFingerprint { return true }
        return await buildPreview()
    }

    @ObservationIgnored private let previewRebuild = DelayedWork(after: .milliseconds(500))
    /// The engine making the copy. Cancelled when a newer copy is asked for.
    @ObservationIgnored private var copyTask: Task<ApplyResult, Error>?

    /// Makes the copy again after a choice changes in Preview. Several quick
    /// changes make one new copy, not one each.
    func buildPreviewSoon() {
        previewRebuild.schedule { [weak self] in _ = await self?.ensurePreview() }
    }

    /// Makes the accessible copy with the current choices. Returns false if
    /// it failed (the error is shown) or a newer request replaced it.
    @discardableResult
    func buildPreview() async -> Bool {
        guard let fileData, let fileURL else { return false }
        beginBusy()
        defer { endBusy() }
        // This copy has every choice made so far, so none is waiting, and an
        // older copy the engine has not started on is not needed.
        previewRebuild.cancel()
        copyTask?.cancel()
        previewRequest += 1
        let request = previewRequest
        let generation = fileGeneration
        let fingerprint = buildFingerprint
        do {
            let options = options, name = pptxName, source = convertedFromPDF ? "pdf" : nil, progress = progressHandler()
            let work = Task {
                try await Engine.shared.apply(fileData, options: options, fileName: fileURL.lastPathComponent, outputName: name, date: Self.today, convertedFrom: source, progress: progress)
            }
            copyTask = work
            let result = try await work.value
            // Only the newest request for the file still open may change the
            // preview; an older, slower one would show out-of-date choices.
            guard request == previewRequest, generation == fileGeneration else { return false }
            // An error from an earlier try no longer applies.
            errorMessage = nil
            preview = result
            noteListed()
            builtFingerprint = fingerprint
            let oldDeck = afterDeck
            afterDeck = DeckVersion(slot: "after", data: result.fileData)
            await showSlide(previewSlide, part: previewPart, announcing: false)
            if let oldDeck { slideCopies.discard(oldDeck) }
            return true
        } catch {
            guard request == previewRequest, generation == fileGeneration else { return false }
            fail(error.localizedDescription)
            return false
        }
    }

    // MARK: Slides shown in Preview

    var slideCount: Int { analysis?.slideCount ?? 0 }

    /// Shows the same slide in both preview panes. Quick Look cannot be told
    /// which page to show, so each pane gets a one-slide copy of its deck.
    /// Both copies are ready before either pane changes, so Before and After
    /// always move together.
    func showSlide(_ number: Int, part: Int = 1, announcing: Bool = true) async {
        guard let beforeDeck, slideCount > 0 else { return }
        let number = min(max(number, 1), slideCount)
        if number != previewSlide { finishTyping() }
        previewSlide = number
        openRow(onSlide: number)
        previewPart = min(max(part, 1), previewParts)
        let shownPart = previewPart
        slideRequest += 1
        let request = slideRequest
        do {
            // Taken before waiting, so both panes come from the same deck.
            let afterDeck = self.afterDeck, areas = preview?.areas
            let beforeURL = try await slideCopies.url(of: number, in: beforeDeck)
            var after: URL?
            if let afterDeck {
                after = try await slideCopies.url(of: afterSlideNumber(number, part: shownPart), in: afterDeck)
            }
            // A quicker, later click wins; an older request never overwrites it.
            guard request == slideRequest else { return }
            beforeSlideURL = beforeURL
            afterSlideURL = after
            shown = after == nil ? nil : ShownSlide(slide: number, part: shownPart, areas: areas)
            if announcing {
                var message = String(localized: "Slide \(number) of \(slideCount)")
                if previewParts > 1 { message += ". " + String(localized: "After: part \(shownPart) of \(previewParts)") }
                announce(message)
            }
        } catch {
            guard request == slideRequest else { return }
            fail(error.localizedDescription)
        }
        prefetchSlides(around: number)
    }

    /// Makes the neighbouring slides ready in the background, so Next and
    /// Previous are instant.
    private func prefetchSlides(around number: Int) {
        // Taken now, together: by the time the work below runs, another file
        // may be open, and this deck must not be kept as that one's.
        guard let beforeDeck else { return }
        let afterDeck = self.afterDeck
        for neighbour in [number + 1, number - 1] where neighbour >= 1 && neighbour <= slideCount {
            Task {
                guard beforeDeck == self.beforeDeck else { return }
                _ = try? await slideCopies.url(of: neighbour, in: beforeDeck)
                if let afterDeck, afterDeck == self.afterDeck {
                    _ = try? await slideCopies.url(of: afterSlideNumber(neighbour), in: afterDeck)
                }
            }
        }
    }

    func toggleExcluded(_ itemId: String) {
        undoable(name(ofItem: itemId)) {
            if excluded.contains(itemId) { excluded.remove(itemId) } else { excluded.insert(itemId) }
        }
        buildPreviewSoon()
    }

    private func name(ofItem id: String) -> String { name(of: preview?.items.first { $0.id == id }?.checkId ?? "") }

    /// The engine lists new wording as this change, which can be undone in Changes too.
    private func wordingItem(_ item: PlainEnglishSuggestion) -> String { "long-sentences:\(item.slide)" }

    func isReplaced(_ item: PlainEnglishSuggestion) -> Bool {
        newWording["\(item.slide)"]?[item.original] != nil && !excluded.contains(wordingItem(item))
    }

    /// Puts the plain-English wording into the copy, or takes it out again.
    func replaceText(_ item: PlainEnglishSuggestion) {
        let use = !isReplaced(item)
        undoable(String(localized: "Replace Text")) {
            // Undone in Changes, then asked for again: only this one comes back.
            if use, excluded.remove(wordingItem(item)) != nil { newWording["\(item.slide)"] = nil }
            newWording["\(item.slide)", default: [:]][item.original] = use ? item.suggestion : nil
        }
        announce(String(localized: "Done"))
        buildPreviewSoon()
    }

    // MARK: Undo

    /// The window's undo manager, set by RootView, so Undo and Redo in the
    /// Edit menu (⌘Z and ⇧⌘Z) work on the deck as in any Mac app.
    @ObservationIgnored weak var undoManager: UndoManager?
    /// Typing in one of Preview's text boxes. While the box is in use, ⌘Z
    /// undoes the typing itself; what was typed becomes one step afterwards.
    @ObservationIgnored private var typing: (id: String, name: String, putBack: (inout DeckAnswers) -> Void)?

    private var answers: DeckAnswers {
        get {
            DeckAnswers(undone: excluded, kept: reviewed, altText: altText, titles: titles, captions: captions, readingOrder: readingOrder, readingSkipped: readingSkipped, newWording: newWording,
                        offers: offers, headings: headings, speakingPrompts: speakingPrompts, enabled: enabled, settings: settings, limits: reviewLimits, profiles: chosen)
        }
        set {
            excluded = newValue.undone
            reviewed = newValue.kept
            altText = newValue.altText
            titles = newValue.titles
            captions = newValue.captions
            readingOrder = newValue.readingOrder
            readingSkipped = newValue.readingSkipped
            newWording = newValue.newWording
            offers = newValue.offers
            headings = newValue.headings
            speakingPrompts = newValue.speakingPrompts
            // Together, so a half-set profile is never kept as Custom.
            isSettingProfile = true
            if chosen != newValue.profiles { chosen = newValue.profiles }
            if enabled != newValue.enabled { enabled = newValue.enabled }
            if reviewLimits != newValue.limits { reviewLimits = newValue.limits }
            if settings != newValue.settings { settings = newValue.settings }
            isSettingProfile = false
            keepCustom()
        }
    }

    /// The name of a check, for the Edit menu.
    func name(of check: String) -> String { catalogue?.check(check)?.displayTitle ?? check }

    /// Makes a change to the deck that ⌘Z puts back. The name goes after Undo
    /// or Redo in the Edit menu.
    func undoable(_ name: String, _ change: () -> Void) {
        finishTyping()
        noteListed()
        let before = answers
        change()
        remember(name, before: before, after: answers, step: step, slide: previewSlide, row: openRowID)
    }

    /// Changes the words in a text box. `putBack` sets the old ones.
    func type(in id: String, name: String, putBack: @escaping (inout DeckAnswers) -> Void, _ change: () -> Void) {
        if typing?.id != id {
            finishTyping()
            noteListed()
            typing = (id, name, putBack)
        }
        change()
        saveAnswers()
    }

    private func saveAnswers() {
        if let answersKey { SavedAnswers.standard.save(answers, for: answersKey) }
    }

    /// Called when a text box is left, and before any other change.
    func finishTyping() {
        guard let typed = typing else { return }
        typing = nil
        var before = answers
        typed.putBack(&before)
        remember(typed.name, before: before, after: answers, step: step, slide: previewSlide, row: openRowID)
    }

    private func remember(_ name: String, before: DeckAnswers, after: DeckAnswers, step: ProStep, slide: Int, row: String?) {
        // Without a deck, these are choices for the next one, not changes to it.
        guard fileURL != nil, !before.isSame(as: after) else { return }
        saveAnswers()
        undoManager?.registerUndo(withTarget: self) { model in
            MainActor.assumeIsolated { model.putBack(name, before: before, after: after, step: step, slide: slide, row: row) }
        }
        undoManager?.setActionName(name)
    }

    private func putBack(_ name: String, before: DeckAnswers, after: DeckAnswers, step: ProStep, slide: Int, row: String?) {
        let isRedo = undoManager?.isRedoing == true
        answers.putBack(before, from: after)
        // Custom keeps the answer it was changed from.
        if inSettings == nil, before.enabled != after.enabled || before.profiles != after.profiles, profileChoices != [.custom] {
            ProfileAnswer.last = profileChoices.count > 1 ? together?.answer : profileChoices[0].presetID
        }
        ticked = Set(profileChoices)
        // Registered while undoing, this is the step that Redo takes.
        remember(name, before: after, after: before, step: step, slide: slide, row: row)
        announce("\(isRedo ? String(localized: "Redo") : String(localized: "Undo")), \(name)")
        // Shows where the change was, so nothing is put back out of sight.
        if mode == .pro {
            if step == .preview { openRowID = row }
            if self.step != step { go(to: step) }
            if step == .preview, previewSlide != slide { Task { await showSlide(slide) } }
        }
        if preview != nil, mode == .automatic || step > .chooseFixes { buildPreviewSoon() }
    }

    /// The steps belong to the deck and mode they were made in.
    private func forgetUndo() {
        typing = nil
        undoManager?.removeAllActions(withTarget: self)
    }

    // MARK: Reading order

    private var readingOrderItem: String { "reading-order:\(previewSlide)" }

    /// True when the slide shown has an order the person chose and has not undone.
    var hasChosenReadingOrder: Bool { readingOrder["\(previewSlide)"] != nil && !excluded.contains(readingOrderItem) }

    /// What is read on the After slide, in order. A new order shows at once,
    /// before the copy has been made again.
    var readingItems: [ReadingItem] {
        guard let slides = preview?.reading, slides.indices.contains(previewSlide - 1),
              slides[previewSlide - 1].indices.contains(previewPart - 1) else { return [] }
        let items = slides[previewSlide - 1][previewPart - 1]
        guard previewPart == 1, hasChosenReadingOrder, let chosen = readingOrder["\(previewSlide)"] else { return items }
        let place = Dictionary(uniqueKeysWithValues: chosen.enumerated().map { ($1, $0) })
        guard items.allSatisfy({ $0.skipped || place[$0.key] != nil }) else { return items }
        return items.sorted { (place[$0.key] ?? .max) < (place[$1.key] ?? .max) }
    }

    /// The slide's language, for the voice that reads it.
    var slideLanguage: String? {
        let own = analysis?.slides?.first { $0.slide == previewSlide }?.lang ?? ""
        return own.isEmpty ? languageHints["\(previewSlide)"] : own
    }

    func moveInReadingOrder(_ key: String, by step: Int) {
        var keys = readingItems.filter { !$0.skipped && !isUnread($0.key) }.map(\.key)
        guard let from = keys.firstIndex(of: key), keys.indices.contains(from + step) else { return }
        keys.swapAt(from, from + step)
        setReadingOrder(keys)
    }

    /// True when the person chose not to have this object on the slide read out.
    func isUnread(_ key: String) -> Bool {
        !excluded.contains(readingOrderItem) && readingSkipped["\(previewSlide)"]?.contains(key) == true
    }

    /// Takes an object out of screen reading, or puts it back.
    func setUnread(_ key: String, _ unread: Bool) {
        undoable(name(of: "reading-order")) {
            var keys = readingSkipped["\(previewSlide)", default: []].filter { $0 != key }
            if unread { keys.append(key) }
            readingSkipped["\(previewSlide)"] = keys.isEmpty ? nil : keys
            excluded.remove(readingOrderItem)
            reviewed.remove(readingOrderItem)
        }
        buildPreviewSoon()
    }

    func useAutomaticReadingOrder() {
        setReadingOrder(nil)
        announce(String(localized: "The automatic reading order is back."))
    }

    private func setReadingOrder(_ keys: [String]?) {
        undoable(name(of: "reading-order")) {
            readingOrder["\(previewSlide)"] = keys
            // A new order has not been undone or checked yet.
            excluded.remove(readingOrderItem)
            reviewed.remove(readingOrderItem)
        }
        buildPreviewSoon()
    }

    // MARK: Export

    /// True from the moment a file is chosen until the copy is saved, so
    /// the Export button can show its progress (button to progress).
    var isExporting = false
    /// Copies on Export that are not ticked.
    var copiesLeftOut: Set<[ProfileChoice]> = []
    /// For File › Export…: the main button on screen is the one that exports.
    var canExport: Bool {
        guard !isExporting, !isShowingSheet else { return false }
        if let batch { return batch.needsPlace }
        guard fileURL != nil, !isBusy else { return false }
        return mode == .automatic ? hasChangedCopy : step == .export && preview != nil && !copiesToExport.isEmpty
    }
    /// Menu commands still work behind a sheet, unlike the buttons there.
    private var isShowingSheet: Bool { saved != nil || isAskingToStartAgain || isSettingUp }
    /// For the slide commands in the View menu.
    var isShowingSlides: Bool { fileURL != nil && (mode == .automatic || step == .preview) && !isShowingSheet }
    var copiesToExport: [CopyProfile] { exportCopies.filter { !copiesLeftOut.contains($0.id) } }

    /// Saves the accessible copy through the Mac's own Save dialog. The
    /// format and reports come from the Export step or, in Automatic, Settings.
    func export() async {
        guard !isBusy, !isExporting, let fileURL else { return }
        if mode == .pro, profileChoices.count > 1 { return await exportEach(copiesToExport, of: fileURL) }
        errorMessage = nil
        let generation = fileGeneration
        guard let destination = chooseDestination(for: fileURL), generation == fileGeneration else { return }
        if CopyNames.isSameFile(destination, fileURL) {
            fail(String(localized: "Choose a different file name. EverySlide never overwrites the original."))
            return
        }
        isExporting = true
        defer { isExporting = false }
        // Taken now: saving can last minutes, and the person can click another
        // format or open another file meanwhile.
        let format = exportFormat
        let reports = reportFormats.filter(\.isAvailable)
        let name = pptxName
        guard let (preview, exported) = await finishedPreview(generation) else { return }
        let data = preview.fileData
        do {
            let profile = includeProfile ? try ProfileFile.data(enabled: enabled, settings: settings) : nil
            if format.needsLibreOffice || format.needsKeynote {
                // LibreOffice or Keynote converts the fixed PowerPoint file in a private
                // temporary folder; only the finished file is moved to the selected folder.
                beginBusy()
                defer { endBusy() }
                if format.needsKeynote {
                    announce(String(localized: "Saving a Keynote copy with Keynote."))
                } else {
                    announce(String(localized: "Converting to \(format.label) with LibreOffice."))
                }
                try await TemporaryFiles.withExportFolder { work in
                    let converted = try await format.convert(data, named: name, in: work)
                    try await Self.save(to: destination) { try FileManager.default.moveItem(at: converted, to: $0) }
                }
            } else {
                try await Self.save(to: destination) { try data.write(to: $0, options: .withoutOverwriting) }
            }
            let reportURL = await saveExtras(of: preview, beside: destination, reports: reports, profile: profile)
            // The list then opens the newer copy. Another file may be open by now.
            if generation == fileGeneration, let copy = openCopy {
                openCopy?.answers = exported
                finishedCopies?[copy.file, copy.profile]?.file = destination
                finishedCopies?[copy.file, copy.profile]?.state = .saved(toCheck: preview.counts.needsReview)
                finishedCopies?[copy.file, copy.profile]?.finished?.isChanged = false
            }
            if mode == .automatic, generation == fileGeneration { backToCopies() } else { saved = SavedCopy(file: destination, report: reportURL, counts: preview.counts, toCheck: preview.items.filter { $0.left > 0 }, growth: SlideGrowth(preview), generation: generation) }
            announce(String(localized: "Accessible copy saved as \(destination.lastPathComponent)."))
            addRecent(note: String(localized: "Exported \(Self.displayDate) · \(preview.counts.changesApplied) changes"), for: fileURL)
        } catch {
            failToSave(String(localized: "The accessible copy could not be saved: \(error.localizedDescription)"), generation: generation)
        }
    }

    /// The copy in Preview, once the suggestions are written. It is made again
    /// only if something has changed. Nil when there is nothing to save. The
    /// answers are the ones it was made with, as they can change while it is made.
    private func finishedPreview(_ generation: Int) async -> (ApplyResult, DeckAnswers)? {
        let isFinished = await finishSuggestions()
        let used = answers
        if isFinished, await ensurePreview(), generation == fileGeneration, let preview { return (preview, used) }
        // Cancel Export needs no message, and a copy that failed has said why.
        if generation != fileGeneration || (isFinished && errorMessage == nil) {
            failToSave(String(localized: "Your copy was not saved. Try again."), generation: generation)
        }
        return nil
    }

    /// Saves the reports and the profile beside a copy. Returns the first report.
    private func saveExtras(of result: ApplyResult, beside copy: URL, reports: Set<ReportFormat>, profile: Data?) async -> URL? {
        var reportURL: URL?
        do {
            func unused(_ ending: String) -> URL {
                CopyNames.unused(copy.deletingPathExtension().appendingPathExtension(ending))
            }
            for (format, text) in [(ReportFormat.html, result.reportHtml), (.csv, result.reportCsv)] where reports.contains(format) {
                let url = unused("report.\(format.rawValue)")
                try Data(text.utf8).write(to: url, options: .withoutOverwriting)
                reportURL = reportURL ?? url
            }
            if let profile {
                try profile.write(to: unused("profile.json"), options: .withoutOverwriting)
            }
            // Last, as LibreOffice can fail and the others must not be lost.
            if reports.contains(.pdf) {
                beginBusy()
                defer { endBusy() }
                let url = try await TemporaryFiles.withExportFolder { work in
                    let made = try await OfficeConverter.reportPDF(from: result.reportHtml, named: "report", in: work)
                    let url = unused("report.pdf")
                    try FileManager.default.moveItem(at: made, to: url)
                    return url
                }
                reportURL = reportURL ?? url
            }
        } catch {
            let alert = NSAlert(error: error)
            alert.messageText = String(localized: "The presentation was saved, but an extra file could not be saved.")
            alert.runModal()
        }
        return reportURL
    }

    /// Saves a copy for each profile ticked on Export, in a new folder, from
    /// the same answers. Only the changes and limits differ. The folder is put
    /// in place when every copy is in it, so a failure leaves nothing half done.
    private func exportEach(_ copies: [CopyProfile], of original: URL) async {
        errorMessage = nil
        let generation = fileGeneration
        guard !copies.isEmpty, let data = fileData,
              let place = UITestSupport.exportFolder ?? Self.choosePlace(near: original.deletingLastPathComponent(), message: String(localized: "Choose where to save the folder of copies.")),
              generation == fileGeneration else { return }
        isExporting = true
        defer { isExporting = false }
        // Taken now, as for one copy.
        let format = exportFormat, reports = reportFormats.filter(\.isAvailable), includesProfile = includeProfile
        let source = convertedFromPDF ? "pdf" : nil, everyProfile = profileChoices
        guard let (preview, _) = await finishedPreview(generation) else { return }
        let answers = options
        beginBusy()
        defer { endBusy() }
        do {
            let folder = try await TemporaryFiles.withExportFolder { work in
                let made = work.appendingPathComponent(CopyNames.folder, isDirectory: true)
                try FileManager.default.createDirectory(at: made, withIntermediateDirectories: false)
                for (copy, label) in zip(copies, Batch.labels(for: copies)) {
                    let name = CopyNames.suggested(for: original, profile: copy.fileTag == nil ? nil : label == copy.name ? copy.fileTag : label)
                    var result = preview
                    if copy.choices != everyProfile {
                        var options = answers
                        options.enabled = copy.enabled
                        options.settings = copy.settings
                        options.listed = copy.listed
                        // The bar belongs to another file if one has been opened meanwhile.
                        let progress = generation == fileGeneration ? progressHandler() : nil
                        result = try await Engine.shared.apply(data, options: options, fileName: original.lastPathComponent, outputName: name, date: Self.today, convertedFrom: source, progress: progress)
                    }
                    let file = CopyNames.unused(made.appendingPathComponent(CopyNames.base(name) + "." + format.fileExtension))
                    if format.needsLibreOffice || format.needsKeynote {
                        let bytes = result.fileData
                        try await TemporaryFiles.withExportFolder { inner in
                            try FileManager.default.moveItem(at: try await format.convert(bytes, named: name, in: inner), to: file)
                        }
                    } else {
                        try result.fileData.write(to: file, options: .withoutOverwriting)
                    }
                    let profile = includesProfile ? try ProfileFile.data(enabled: copy.enabled, settings: copy.settings) : nil
                    _ = await saveExtras(of: result, beside: file, reports: reports, profile: profile)
                }
                let folder = CopyNames.unused(place.appendingPathComponent(CopyNames.folder, isDirectory: true))
                try FileManager.default.moveItem(at: made, to: folder)
                return folder
            }
            saved = SavedCopy(file: folder, profiles: copies.map(\.name), report: nil, counts: preview.counts, toCheck: preview.items.filter { $0.left > 0 }, growth: nil, generation: generation)
            announce(String(localized: "Your copies are saved"))
            addRecent(note: String(localized: "Exported \(Self.displayDate) · \(preview.counts.changesApplied) changes"), for: original)
        } catch {
            failToSave(String(localized: "The accessible copy could not be saved: \(error.localizedDescription)"), generation: generation)
        }
    }

    private func failToSave(_ message: String, generation: Int) {
        if generation == fileGeneration {
            fail(message)
        } else {
            // Another file or mode is open now, and its screens must not show this.
            let alert = NSAlert()
            alert.alertStyle = .warning
            alert.messageText = message
            alert.runModal()
        }
    }

    /// Done on the saved sheet: back to the start page, ready for the next
    /// deck, unless the person has opened that already.
    func finishSaved(_ copy: SavedCopy) {
        saved = nil
        if copy.generation == fileGeneration { closeFile() }
    }

    /// Puts the finished copy in place away from the main thread. The Save
    /// dialog has already asked before replacing a file, so an existing one
    /// goes to the Bin, where it can still be found.
    private nonisolated static func save(to destination: URL, write: @escaping @Sendable (URL) throws -> Void) async throws {
        try await Task.detached(priority: .userInitiated) {
            try FileSaving.save(to: destination, bin: { try FileManager.default.trashItem(at: $0, resultingItemURL: nil) }, write: write)
        }.value
    }

    /// The standard Save dialog, opened in the original's folder with the
    /// suggested name. Returns the chosen file, with the format's extension,
    /// and keeps the name for the report. Not sandboxed, so the report and
    /// profile can be written beside it.
    private func chooseDestination(for original: URL) -> URL? {
        // Debug builds only: the UI tests cannot use the Save dialog.
        if let folder = UITestSupport.exportFolder {
            return folder.appendingPathComponent(safeBaseName + "." + exportFormat.fileExtension)
        }
        let folder = (openCopy.flatMap { finishedCopies?[$0.file, $0.profile]?.file } ?? original).deletingLastPathComponent()
        if mode == .automatic, !AutomaticChoices.asksWhereToSave, FileManager.default.isWritableFile(atPath: folder.path) {
            return CopyNames.unused(folder.appendingPathComponent(safeBaseName + "." + exportFormat.fileExtension))
        }
        let panel = NSSavePanel()
        panel.canCreateDirectories = true
        panel.isExtensionHidden = false
        panel.directoryURL = folder
        panel.nameFieldStringValue = safeBaseName + "." + exportFormat.fileExtension
        panel.allowedContentTypes = [exportFormat.contentType]
        guard panel.runModal() == .OK, var url = panel.url else { return nil }
        if url.pathExtension.lowercased() != exportFormat.fileExtension {
            // The dialog has not asked about replacing a file with this name.
            url = CopyNames.unused(url.deletingPathExtension().appendingPathExtension(exportFormat.fileExtension))
        }
        outputName = url.lastPathComponent
        return url
    }

    // MARK: Automatic flow

    /// Explains why the format the copy starts with is not the original's.
    var automaticFormatNote: String? {
        guard defaultExportFormat == nil, let fileURL else { return nil }
        let ext = "." + fileURL.pathExtension.lowercased()
        guard ExportFormat.automatic(for: fileURL).fileExtension != fileURL.pathExtension.lowercased() else { return nil }
        // A deck converted from a PDF is saved as an editable .pptx; the
        // "Converted from a PDF" note already explains where it came from.
        if fileURL.pathExtension.lowercased() == "pdf" { return nil }
        if ["ppt", "dps", "dpt"].contains(fileURL.pathExtension.lowercased()) {
            return String(localized: "Your copy is saved as PowerPoint (.pptx), because \(ext) is an older format that would lose more of the fixes. PowerPoint, Keynote, LibreOffice and WPS Office all open .pptx.")
        }
        return String(localized: "Your copy is saved as PowerPoint (.pptx), because the app needed to make \(ext) is not available on this Mac.")
    }

    // MARK: Mode switching

    /// Every choice about the deck is kept, so switching does not ask first.
    func requestMode(_ newMode: Mode) {
        guard newMode != mode, !isMakingCopies else { return }
        // One presentation on its own stays open.
        let only = batch?.items.count == 1 ? batch?.items[0].file.url : nil
        closeBatch()
        mode = newMode
        guard let fileURL else {
            if newMode == .pro, let only { if DeckOpening.route(for: only) == .pdf { convertPDF(only) } else { openFile(only) } }
            return
        }
        stopWorkOnFile()
        if newMode == .pro {
            step = .importFile
            furthestStep = .importFile
            preview = nil
            previewSlide = 1
            previewPart = 1
            forgetList()
            analysis = nil
            Task { await askForProfiles() }
        } else if openCopy != nil, analysis != nil {
            Task { await ensurePreview() }
        } else {
            makeCopies(of: [fileURL], for: eachCopy(for: Set(profileChoices)))
        }
    }

    /// From Automatic's results to Preview in Review Each Change, with the
    /// copy already made, on the first thing to review.
    func reviewItems() {
        guard mode == .automatic, !isBusy, preview != nil else { return }
        mode = .pro
        stopWorkOnFile()
        startReview()
    }

    private func startReview() {
        guard let analysis else { return }
        step = .preview
        furthestStep = .preview
        startOnDeviceSuggestions(analysis)
        startAltTextSuggestions()
        announce(String(localized: "Step \(step.rawValue + 1), \(step.title)"))
        startList()
        openFirstRow()
    }

    /// A check, title or alt text pass still running for the other mode or
    /// WCAG level must stop, or it would finish later and change this one's
    /// screens (an older preview replacing a newer one, for example).
    private func stopWorkOnFile() {
        forgetUndo()
        fileGeneration += 1
        previewRebuild.cancel()
        copyTask?.cancel()
        suggestionTask?.cancel()
        suggestionTask = nil
        stopTitleSuggestions()
        stopAltTextSuggestions()
        stopWritingCaptions()
    }

    // MARK: Helpers

    static var today: String {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_GB")
        formatter.dateFormat = "d MMMM yyyy"
        return formatter.string(from: Date())
    }

    /// Today, written the way the Mac's language writes it. (`today` is for
    /// the report, which is in English.)
    static var displayDate: String { Date().formatted(date: .long, time: .omitted) }

    func announce(_ message: String) {
        AccessibilityNotification.Announcement(message).post()
    }

    // MARK: Open Recent

    /// The system's recent documents for this app: File › Open Recent and the
    /// Dock menu. Kept in step with NSDocumentController, which macOS stores.
    var recentDocuments: [URL] = NSDocumentController.shared.recentDocumentURLs

    /// Adds a file the person opened to File › Open Recent and the Dock menu.
    private func noteRecentDocument(_ url: URL) {
        // Test decks stay out of the person's Open Recent menu.
        guard !UITestSupport.isActive else { return }
        NSDocumentController.shared.noteNewRecentDocumentURL(url)
        recentDocuments = NSDocumentController.shared.recentDocumentURLs
    }

    /// Clear Menu empties both the system list and the app's own Recent list
    /// on the start page, so no recent file names are left anywhere.
    func clearRecents() {
        NSDocumentController.shared.clearRecentDocuments(nil)
        recentDocuments = []
        recents = []
        UserDefaults.standard.removeObject(forKey: "recents")
        announce(String(localized: "Recent files cleared."))
    }

    private func addRecent(checked result: AnalysisResult) {
        addRecent(note: String(localized: "Checked \(Self.displayDate) · Types of issue: \(issueCount(result))"))
    }

    private func addRecent(note: String, for file: URL? = nil) {
        guard let fileURL = file ?? fileURL, !UITestSupport.isActive else { return }
        recents.removeAll { $0.path == fileURL.path }
        recents.insert(RecentFile(path: fileURL.path, name: fileURL.lastPathComponent, note: note), at: 0)
        recents = Array(recents.prefix(5))
        if let data = try? JSONEncoder().encode(recents) { UserDefaults.standard.set(data, forKey: "recents") }
    }
}
