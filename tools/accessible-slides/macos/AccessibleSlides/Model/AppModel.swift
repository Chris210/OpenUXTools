// SPDX-License-Identifier: GPL-3.0-or-later
// App state. Pro mode is the four-step flow (Import, Choose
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
    case importFile, chooseFixes, preview, export
    var id: Int { rawValue }
    static func < (a: ProStep, b: ProStep) -> Bool { a.rawValue < b.rawValue }
    var title: String {
        switch self {
        case .importFile: String(localized: "Import")
        case .chooseFixes: String(localized: "Choose fixes")
        case .preview: String(localized: "Preview")
        case .export: String(localized: "Export")
        }
    }
}

enum AutomaticStage: Equatable {
    case upload
    case working(step: Int, detail: String) // step 1 to 4
    case ready
}

/// File formats the accessible copy can be saved in.
enum ExportFormat: String, CaseIterable, Identifiable, Codable {
    case pptx, key, pdf, odp
    var id: String { rawValue }
    var fileExtension: String { rawValue }
    /// The file type, for the Save dialog.
    var contentType: UTType { UTType(filenameExtension: rawValue) ?? .data }
    var label: String {
        switch self {
        case .pptx: String(localized: "PowerPoint (.pptx)")
        case .key: String(localized: "Keynote (.key)")
        case .pdf: String(localized: "PDF (tagged)")
        case .odp: String(localized: "OpenDocument (.odp)")
        }
    }
    /// PDF and ODP are made from the fixed PowerPoint file by LibreOffice.
    var needsLibreOffice: Bool { self == .pdf || self == .odp }
    /// Keynote copies are made from the fixed PowerPoint file by Keynote.
    var needsKeynote: Bool { self == .key }
    var isAvailable: Bool {
        if needsLibreOffice { return OfficeConverter.isAvailable }
        if needsKeynote { return KeynoteConverter.isAvailable }
        return true
    }
    /// This format, or PowerPoint when the app it needs is not on this Mac
    /// (for example LibreOffice was removed after PDF was made the default),
    /// so Export never starts on a format that is greyed out and would fail.
    var orPowerPointIfUnavailable: ExportFormat { isAvailable ? self : .pptx }
}

struct SavedCopy: Identifiable {
    let id = UUID()
    let file: URL
    let report: URL?
    let counts: ApplyCounts
    /// What a person still has to look at, for the list on the saved sheet.
    let toCheck: [Item]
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
    // MARK: Mode and navigation

    var mode: Mode {
        didSet { UserDefaults.standard.set(mode.rawValue, forKey: "mode") }
    }
    var step: ProStep = .importFile
    var furthestStep: ProStep = .importFile
    var slideProgress: String?
    private var progressToken = UUID()
    var automaticStage: AutomaticStage = .upload {
        didSet { slideProgress = nil; progressToken = UUID() }
    }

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
        let automatic: Bool
        if case .working = automaticStage { automatic = true } else { automatic = false }
        guard automatic || mode == .pro else { return nil }
        if mode == .pro { conversionProgress = 0 }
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
    var pendingMode: Mode?
    /// Changes when a mode switch is cancelled, so the Mode control redraws on the current mode.
    var modeControlVersion = 0

    // MARK: The open file

    var fileURL: URL?
    var fileData: Data?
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
    /// One-slide copies, made once and reused, keyed by deck version and slide.
    private var slideCopies: [String: Task<URL, Error>] = [:]
    private var beforeVersion = UUID().uuidString
    private var afterVersion: String?
    private var afterData: Data?
    private var slideRequest = 0
    private var previewRequest = 0
    /// Changes whenever another file is opened or the file is closed.
    private var fileGeneration = 0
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
    /// Set while a preset's limits are in `settings` (Review Each Change).
    private var reviewLimits = ReviewLimits.load() {
        didSet { UserDefaults.standard.set(reviewLimits.flatMap { try? JSONEncoder().encode($0) }, forKey: ReviewLimits.key) }
    }
    /// The settings without those limits, for Automatic and Settings.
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
    var altText: [String: AltTextDecision] = [:]
    var titles: [String: TitleDecision] = [:]
    /// The reading order chosen in Preview, by slide number (see ReadingOrderPanel).
    private var readingOrder: [String: [String]] = [:]
    /// Language detected from each slide's text (Natural Language), sent to the engine.
    var languageHints: [String: String] = [:]
    /// The words Vision reads in each picture, sent to the engine.
    private var pictureText: [String: String] = [:]
    /// Plainer versions of long paragraphs from Apple Intelligence. Never applied.
    var plainEnglish: [PlainEnglishSuggestion] = []
    private var suggestionTask: Task<Void, Never>?
    /// Title suggestions for Review Each Change (read from a PDF, or written
    /// by Apple Intelligence), in the background like `altTextTask`. Making
    /// the copy waits for them too, so a title never reaches the saved file
    /// without having been in the preview.
    private var titleTask: Task<Void, Never>?
    /// How many slide titles have been looked at so far while `titleTask`
    /// runs; nil otherwise.
    var titleProgress: (done: Int, total: Int)?
    /// Alt text suggestions for Review Each Change, written in the background
    /// so Choose Fixes can be used meanwhile. Making the copy waits for them
    /// (see `finishSuggestions`), so the preview always has them and
    /// the saved file matches the preview.
    private var altTextTask: Task<Void, Never>?
    /// How many of the images that need alt text have a suggestion so far,
    /// while `altTextTask` runs; nil otherwise. The first run after a macOS
    /// update can take a minute while the Mac prepares text recognition, so
    /// the wait is shown rather than left as a greyed-out button.
    var altTextProgress: (done: Int, total: Int)?

    // MARK: Export choices

    /// Settings: the format Export starts with, and the reports saved with it.
    var defaultExportFormat: ExportFormat = ExportFormat(rawValue: UserDefaults.standard.string(forKey: "defaultExportFormat") ?? "") ?? .pptx {
        didSet {
            UserDefaults.standard.set(defaultExportFormat.rawValue, forKey: "defaultExportFormat")
            // Automatic saves in the original's format instead.
            if mode == .pro { exportFormat = defaultExportFormat.orPowerPointIfUnavailable }
        }
    }
    var defaultReportFormats: Set<ReportFormat> = ReportFormat.saved {
        didSet {
            UserDefaults.standard.set(defaultReportFormats.map(\.rawValue).sorted(), forKey: "reportFormats")
            reportFormats = defaultReportFormats
        }
    }
    var exportFormat: ExportFormat = (ExportFormat(rawValue: UserDefaults.standard.string(forKey: "defaultExportFormat") ?? "") ?? .pptx).orPowerPointIfUnavailable {
        didSet { outputName = Self.baseName(outputName) + "." + exportFormat.fileExtension }
    }
    var reportFormats: Set<ReportFormat> = ReportFormat.saved
    var includeProfile = false
    var outputName = ""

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
        catalogueTask = Task { await loadCatalogue() }
        Self.removeLeftoverTemporaryFiles()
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
            // Reading level was made only at AAA until it joined A and AA as good
            // practice. The switch saved for AAA must not turn a built-in profile
            // into Custom, so once, at A or AA, it follows the profile in use.
            let readingLevelKey = "readingLevelBelowAAA"
            if catalogue.level != .aaa, !UserDefaults.standard.bool(forKey: readingLevelKey) {
                if let check = catalogue.check("reading-level"), let profile = BuiltInProfile.allCases.first(where: { profile in
                    catalogue.checks.allSatisfy { $0.id == check.id || stored[$0.id] == nil || stored[$0.id] == profile.isOn($0) }
                }), !stored.isEmpty { stored[check.id] = profile.isOn(check) }
                UserDefaults.standard.set(true, forKey: readingLevelKey)
            }
            // Checks added since the switches were saved follow the built-in
            // profile in use, so an update does not turn it into Custom.
            let profile = BuiltInProfile.allCases.first { profile in
                catalogue.checks.allSatisfy { stored[$0.id] == nil || stored[$0.id] == profile.isOn($0) }
            }
            let preset = catalogue.reviewPresets.first { preset in
                settings == settings.applying(preset.settings)
                    && catalogue.checks.allSatisfy { stored[$0.id] == nil || stored[$0.id] == preset.isOnInReview($0, at: catalogue.level) }
            }
            // AAA has every check, so the switches of the other levels are kept too.
            var values = stored
            for check in catalogue.checks + catalogue.checks(at: .aaa) where values[check.id] == nil {
                values[check.id] = stored.isEmpty ? check.defaultOn
                    : profile?.isOn(check) ?? preset?.isOnInReview(check, at: catalogue.level) ?? check.defaultOn
            }
            enabled = values
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    /// Moves to the WCAG level chosen in Settings, and checks the open deck again.
    private func changeLevel() {
        guard let old = catalogue else { return }
        let profile = profileChoice
        var new = old
        new.level = settings.wcagLevel
        catalogue = new
        var values = enabled
        for check in new.checks {
            if case .builtIn(let builtIn) = profile {
                values[check.id] = builtIn.isOn(check)
            } else if case .preset(let id) = profile, let preset = new.presets.first(where: { $0.id == id }) {
                values[check.id] = preset.isOnInReview(check, at: new.level)
            } else if let before = old.check(check.id), before.defaultOn != check.defaultOn, isOn(check.id) == before.defaultOn {
                // Nobody chose this switch, so it follows the new level's default.
                values[check.id] = check.defaultOn
            }
        }
        enabled = values
        // Automatic makes its copy again when it is saved, as for any setting.
        guard mode == .pro, fileData != nil else { return }
        stopWorkOnFile()
        Task { await analyse() }
    }

    // MARK: Profiles

    /// The profiles built into the app. rawValue is stored, so it stays English.
    enum BuiltInProfile: String, CaseIterable, Identifiable {
        case both, accessibleOnly, neurodivergentOnly
        var id: String { rawValue }
        var label: String {
            switch self {
            case .both: String(localized: "Accessible + Neurodivergent")
            case .accessibleOnly: String(localized: "Accessible only")
            case .neurodivergentOnly: String(localized: "Neurodivergent only")
            }
        }
        /// Every accessibility check is on unless the profile leaves them out.
        /// Neurodivergent changes follow their recommended defaults.
        func isOn(_ check: CheckDefinition) -> Bool {
            switch self {
            case .both: check.standard == .wcag || check.defaultOn
            case .accessibleOnly: check.standard == .wcag
            case .neurodivergentOnly: (check.standard == .neurodivergent || !check.helps.isEmpty) && check.defaultOn
            }
        }
    }

    /// A profile the person saved by name. Kept in this Mac's user defaults only.
    struct SavedProfile: Codable, Identifiable, Hashable {
        var id = UUID()
        var name: String
        var enabled: [String: Bool]
        /// The limits of the preset it was saved from, if any.
        var limits: Preset.Limits?
    }

    enum ProfileChoice: Hashable {
        case builtIn(BuiltInProfile)
        /// The id of one of the catalogue's `reviewPresets`.
        case preset(String)
        case saved(UUID)
        case custom
    }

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

    private static func loadSavedProfiles() -> [SavedProfile] {
        guard let data = UserDefaults.standard.data(forKey: "savedProfiles") else { return [] }
        return (try? JSONDecoder().decode([SavedProfile].self, from: data)) ?? []
    }

    private func matches(_ values: [String: Bool]) -> Bool {
        guard let catalogue else { return false }
        return catalogue.checks.allSatisfy { (values[$0.id] ?? $0.defaultOn) == isOn($0.id) }
    }

    /// Which profile the switches match now. Changing a switch by hand moves
    /// this to Custom.
    var profileChoice: ProfileChoice {
        guard let catalogue else { return .builtIn(.both) }
        for builtIn in BuiltInProfile.allCases where catalogue.checks.allSatisfy({ builtIn.isOn($0) == isOn($0.id) }) {
            return .builtIn(builtIn)
        }
        // Audiences share their switches and differ only in their limits.
        if let preset = catalogue.reviewPresets.first(where: { preset in
            hasLimits(preset.settings) && catalogue.checks.allSatisfy { preset.isOnInReview($0, at: catalogue.level) == isOn($0.id) }
        }) { return .preset(preset.id) }
        if let saved = savedProfiles.first(where: { hasLimits($0.limits) && matches($0.enabled) }) { return .saved(saved.id) }
        return .custom
    }

    private func hasLimits(_ limits: Preset.Limits?) -> Bool {
        limits.map { settings.applying($0) == settings } ?? true
    }

    /// The preset chosen in Review Each Change, if any.
    var reviewPreset: Preset? {
        guard case .preset(let id) = profileChoice else { return nil }
        return catalogue?.presets.first { $0.id == id }
    }

    var profileLabel: String {
        switch profileChoice {
        case .builtIn(let builtIn): builtIn.label
        case .preset: reviewPreset.map { [$0.need, $0.audience].filter { !$0.isEmpty }.map(\.fromCatalogue).joined(separator: " · ") } ?? ""
        case .saved(let id): savedProfiles.first { $0.id == id }?.name ?? String(localized: "Custom")
        case .custom: String(localized: "Custom")
        }
    }

    func choose(_ choice: ProfileChoice) {
        guard let catalogue else { return }
        var values: [String: Bool] = [:]
        var limits: Preset.Limits?
        switch choice {
        case .builtIn(let builtIn):
            for check in catalogue.checks { values[check.id] = builtIn.isOn(check) }
        case .preset(let id):
            guard let preset = catalogue.presets.first(where: { $0.id == id }) else { return }
            for check in catalogue.checks { values[check.id] = preset.isOnInReview(check, at: catalogue.level) }
            limits = preset.settings
        case .saved(let id):
            guard let saved = savedProfiles.first(where: { $0.id == id }) else { return }
            limits = saved.limits
            for check in catalogue.checks { values[check.id] = saved.enabled[check.id] ?? check.defaultOn }
        case .custom:
            guard !customEnabled.isEmpty else { return }
            limits = customLimits
            for check in catalogue.checks { values[check.id] = customEnabled[check.id] ?? check.defaultOn }
        }
        setProfile(values, settings: ownSettings, limits: limits)
        announce(String(localized: "Fix profile: \(profileLabel)"))
    }

    /// Sets the switches and the settings together.
    private func setProfile(_ values: [String: Bool], settings own: EngineSettings, limits: Preset.Limits?) {
        isSettingProfile = true
        enabled = values
        reviewLimits = limits.map { ReviewLimits(before: own, limits: $0) }
        settings = limits.map { own.applying($0) } ?? own
        isSettingProfile = false
        keepCustom()
    }

    /// The limits of the preset the switches came from, as they are now.
    private var currentLimits: Preset.Limits? {
        reviewLimits.map { review in
            Preset.Limits(minimumPointSize: review.limits.minimumPointSize.map { _ in settings.minimumPointSize },
                          longSentenceWords: review.limits.longSentenceWords.map { _ in settings.longSentenceWords },
                          readingLimit: review.limits.readingLimit.map { _ in settings.readingLimit })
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
        setProfile(values, settings: loaded, limits: nil)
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
        UserDefaults.standard.set(enabled, forKey: "profile")
        keepCustom()
    }

    private func keepCustom() {
        if !isSettingProfile, catalogue != nil, profileChoice == .custom {
            customEnabled = enabled
            customLimits = currentLimits
        }
    }

    private func saveSettings() {
        keepCustom()
        if let data = try? JSONEncoder().encode(settings) { UserDefaults.standard.set(data, forKey: "settings") }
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
        Binding(get: { self.isOn(id) }, set: { self.enabled[id] = $0 })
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
        panel.allowsMultipleSelection = false
        panel.message = String(localized: "Choose a presentation")
        panel.prompt = String(localized: "Open")
        if panel.runModal() == .OK, let url = panel.url { open(url) }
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

    func open(_ url: URL) {
        // An error about the file that is open stays until that file is replaced.
        if fileURL == nil { errorMessage = nil }
        openProblem = nil
        pdfToConvert = nil
        openRequest += 1
        openTask?.cancel()
        let name = url.lastPathComponent
        switch url.pathExtension.lowercased() {
        case "key":
            startOpening { await self.convertAndLoad(url, withKeynote: true, request: $0) }
            return
        case "ppt", "odp", "dps", "dpt":
            startOpening { await self.convertAndLoad(url, request: $0) }
            return
        case "pdf":
            // A PDF has lost the slide structure (titles, reading order, alt
            // text) that the checks depend on, so ask for the original deck.
            // The Import screen then offers to convert it anyway, with a
            // warning; the original deck stays the recommended choice.
            failToOpen(String(localized: "\(name) is a PDF. A PDF has lost the structure this app needs to fix, such as slide titles and reading order. Choose the original PowerPoint (.pptx or .ppt), Keynote or OpenDocument (.odp) file instead."), pdf: url)
            return
        case "pptx", "ppsx", "potx":
            // A PowerPoint show or template is the same kind of file; the
            // copy is saved as an ordinary presentation (.pptx).
            break
        case "pptm", "ppsm", "potm":
            failToOpen(String(localized: "\(name) contains macros, which this app does not change or keep. In PowerPoint, choose File > Save As and pick PowerPoint Presentation (.pptx), then choose the new file here."))
            return
        default:
            failToOpen(String(localized: "\(name) is not a presentation. Choose a PowerPoint (.pptx) file."))
            return
        }
        startOpening { await self.load(url, request: $0) }
    }

    /// Converts the PDF on the Import screen with LibreOffice, after the
    /// person has read the warning and chosen to. The PDF is never changed.
    func convertPDF() {
        guard let url = pdfToConvert, !isBusy else { return }
        convertPDF(url)
    }

    /// The same, for the alert shown when another file is open.
    func convertPDF(_ url: URL) {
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
        let read = await Task.detached(priority: .userInitiated) { () -> Data? in
            var data: Data?
            var coordinationError: NSError?
            NSFileCoordinator(filePresenter: nil).coordinate(readingItemAt: url, options: [], error: &coordinationError) { readable in
                data = try? DeckFile.read(readable)
            }
            return data ?? (try? DeckFile.read(url))
        }.value
        endBusy()
        // A newer open or close came while this file was being read.
        guard request == openRequest else { return }
        guard let data = read else {
            failToOpen(String(localized: "\(name) could not be read. Check that it is not open in another app, and that it has finished downloading if it is stored in iCloud Drive or OneDrive."))
            return
        }
        // Check the contents, not just the name: a .pptx file is a ZIP
        // package; old .ppt and password-protected files are not.
        let signature = [UInt8](data.prefix(4))
        if signature == [0xD0, 0xCF, 0x11, 0xE0] {
            failToOpen(String(localized: "\(name) is password-protected or saved in the old PowerPoint format. Remove the password, or in PowerPoint choose File > Save As > PowerPoint Presentation (.pptx), then choose the new file here."))
            return
        }
        guard signature == [0x50, 0x4B, 0x03, 0x04] else {
            failToOpen(String(localized: "\(name) does not look like a PowerPoint (.pptx) file. It may be damaged. Try opening it in PowerPoint and saving it again."))
            return
        }
        resetFileState()
        errorMessage = nil
        // The last file's step has nothing to show for this one yet.
        step = .importFile
        furthestStep = .importFile
        convertedFromPDF = fromPDF
        automaticActive = false
        noteRecentDocument(original ?? url)
        fileURL = original ?? url
        fileData = data
        exportFormat = defaultExportFormat.orPowerPointIfUnavailable
        reportFormats = defaultReportFormats
        outputName = Self.defaultOutputName(for: original ?? url, format: exportFormat)
        switch mode {
        case .pro: Task { await analyse() }
        case .automatic: Task { await runAutomatic() }
        }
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

    func closeFile() {
        openRequest += 1
        openTask?.cancel()
        clearFile()
    }

    /// The file that was opened cannot be checked: back to the start page,
    /// with the reason. Another file may already be opening, so unlike
    /// closing, this leaves that alone.
    private func abandonFile(_ message: String) {
        clearFile()
        fail(message)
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
        automaticStage = .upload
    }

    private func resetFileState() {
        // Work still running for the previous file must not change this one.
        fileGeneration += 1
        isAskingToStartAgain = false
        slideRequest += 1
        previewRequest += 1
        removePreviewFiles()
        analysis = nil
        preview = nil
        previewSlide = 1
        previewPart = 1
        beforeSlideURL = nil
        afterSlideURL = nil
        slideCopies = [:]
        beforeVersion = UUID().uuidString
        afterVersion = nil
        afterData = nil
        thumbnails = [:]
        excluded = []
        reviewed = []
        altText = [:]
        titles = [:]
        readingOrder = [:]
        previewRebuild.cancel()
        copyTask?.cancel()
        suggestionTask?.cancel()
        suggestionTask = nil
        stopTitleSuggestions()
        stopAltTextSuggestions()
        languageHints = [:]
        pictureText = [:]
        plainEnglish = []
        saved = nil
    }

    static func defaultOutputName(for url: URL, format: ExportFormat = .pptx) -> String {
        url.deletingPathExtension().lastPathComponent + "-accessible." + format.fileExtension
    }

    /// The file name without a .pptx, .pdf or .odp extension.
    static func baseName(_ name: String) -> String {
        let lower = name.lowercased()
        for format in ExportFormat.allCases where lower.hasSuffix("." + format.fileExtension) {
            return String(name.dropLast(format.fileExtension.count + 1))
        }
        return name
    }

    /// The name typed for the copy, made safe as a file name: no folder
    /// separators, no leading dot (which would hide the file), never empty.
    private var safeBaseName: String {
        var base = Self.baseName(outputName)
            .replacingOccurrences(of: "/", with: "-")
            .replacingOccurrences(of: ":", with: "-")
            .trimmingCharacters(in: .whitespacesAndNewlines)
        while base.hasPrefix(".") { base.removeFirst() }
        if base.isEmpty, let fileURL { base = Self.baseName(Self.defaultOutputName(for: fileURL)) }
        return base.isEmpty ? "presentation-accessible" : base
    }

    /// The PowerPoint name, used for the preview and the report.
    private var pptxName: String { safeBaseName + ".pptx" }

    // MARK: Pro flow

    func go(to step: ProStep) {
        guard step.rawValue <= furthestStep.rawValue + 1 else { return }
        // An error belongs to the step it happened on. One that still applies
        // comes back when the copy is made again.
        errorMessage = nil
        self.step = step
        furthestStep = max(furthestStep, step)
        // The fixes are applied once, on the way into Preview. Moving on to
        // Export, or back and forth, reuses that copy unless a choice has
        // changed since (Chris, 17 December 2026: fewer waits between steps).
        if step == .preview || step == .export { Task { await ensurePreview() } }
    }

    func next() {
        if let following = ProStep(rawValue: step.rawValue + 1) { go(to: following) }
    }

    func back() {
        if let previous = ProStep(rawValue: step.rawValue - 1) { go(to: previous) }
    }

    /// True while Automatic mode is processing. The preset and the switches in
    /// Settings › Automatic then decide which changes are made.
    var automaticActive = false

    var options: RunOptions {
        var effective = enabled
        var settings = settings
        if automaticActive, let catalogue {
            effective.merge(AutomaticChoices.enabled(in: catalogue)) { _, automatic in automatic }
            settings = AutomaticChoices.settings(ownSettings, in: catalogue)
        }
        var options = RunOptions(
            enabled: effective,
            settings: settings,
            // Undone in Review Each Change. Automatic makes every change, and
            // has no list where one could be put back.
            excluded: automaticActive ? [] : Array(excluded),
            reviewed: Array(reviewed),
            altText: altText,
            titles: titles,
            commentDate: Self.commentDate(),
            languageHints: languageHints.isEmpty ? nil : languageHints,
            pictureText: pictureText.isEmpty ? nil : pictureText
        )
        if !automaticActive, !readingOrder.isEmpty { options.readingOrder = readingOrder }
        // Settings › Automatic can leave unchecked alt text and titles as
        // slide comments instead of writing them into the file (the default).
        if automaticActive && AutomaticChoices.leavesSuggestionsAsComments { options.suggestAsComments = true }
        return options
    }

    /// Checks the deck. When Natural Language finds slides clearly in one
    /// language, or Vision finds words in pictures, checks once more with
    /// those, so untagged text can be tagged and pictures of text listed.
    private func analyseWithLanguages(_ data: Data) async throws -> AnalysisResult {
        await catalogueTask?.value
        let generation = fileGeneration
        languageHints = [:]
        let first = try await Engine.shared.analyse(data, options: options, progress: progressHandler())
        let hints = SlideLanguage.hints(for: first.slides ?? [])
        // Read once for each file, whatever the level, as the level can change later.
        let words = await pictureText.isEmpty ? AltTextSuggester.textInPictures(data, images: first.images) : [:]
        guard generation == fileGeneration else { return first }
        languageHints = hints
        if !words.isEmpty { pictureText = words }
        guard !words.isEmpty || SlideLanguage.canChange(first, hints: hints) else { return first }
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
        guard convertedFromPDF, DocumentReader.isAvailable, !result.titles.isEmpty,
              let url = fileURL, url.pathExtension.lowercased() == "pdf",
              let pdf = CGPDFDocument(url as CFURL), pdf.numberOfPages == result.slideCount else { return }
        let titleGeneration = fileGeneration
        let read = await DocumentReader.pageTitles(of: url, pages: result.slideCount)
        // Another file may have been opened while Vision was reading.
        guard !Task.isCancelled, titleGeneration == fileGeneration else { return }
        for title in result.titles {
            let key = String(title.slide)
            guard let text = read[title.slide] else { continue }
            if let current = titles[key], !current.reviewed, current.text == title.suggestion {
                titles[key] = TitleDecision(text: text, reviewed: false)
            }
        }
    }

    /// Replaces the engine's title suggestions with Apple Intelligence ones,
    /// still unreviewed, where this Mac can make them. Leaves any title the
    /// person has already changed or checked.
    func improveTitles(_ result: AnalysisResult) async {
        let titleGeneration = fileGeneration
        guard OnDeviceIntelligence.isOn else { return }
        let slides = Dictionary((result.slides ?? []).map { ($0.slide, $0.paragraphs) }, uniquingKeysWith: { first, _ in first })
        let languages = SlideContext.all(result.slides ?? [], hints: languageHints)
        for (index, title) in result.titles.enumerated() {
            if Task.isCancelled { return }
            guard titleGeneration == fileGeneration else { return }
            if case .working(step: 2, detail: _) = automaticStage { reportSlide(title.slide, result.slideCount) }
            // Only set (and so only counted) for Review Each Change's task.
            if let progress = titleProgress { titleProgress = (index, progress.total) }
            let key = String(title.slide)
            guard let paragraphs = slides[title.slide],
                  let better = await OnDeviceIntelligence.suggestTitle(paragraphs: paragraphs, language: languages[title.slide]?.language) else { continue }
            // Another file may have been opened while the model was writing.
            if Task.isCancelled { return }
            if let current = titles[key], !current.reviewed, current.text == title.suggestion {
                titles[key] = TitleDecision(text: better, reviewed: false)
            }
        }
    }

    /// Plainer versions of long paragraphs (25 words or more), up to 12, when
    /// the person has turned this on. Shown in Preview to copy; never applied.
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
        }
        titleTask = titles
        // Plain-English suggestions are only shown, never applied, so the
        // copy does not wait for them. They follow the titles, as before.
        suggestionTask = Task {
            await titles.value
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
            addRecent(note: String(localized: "Checked \(Self.displayDate) · \(result.items.count) items found"))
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
        }
    }

    private func stopAltTextSuggestions() {
        altTextTask?.cancel()
        altTextTask = nil
        altTextProgress = nil
    }

    /// Waits for alt text and title suggestions still being written, so a
    /// copy is never made without them and then made again, differently, on
    /// export.
    private func finishSuggestions() async {
        await altTextTask?.value
        await titleTask?.value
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
        let toSuggest = suggest ? analysis.images.filter { $0.needsAltText && altText[$0.key] == nil }.count : 0
        var suggested = 0
        if showProgress, toSuggest > 0 { altTextProgress = (0, toSuggest) }
        for image in analysis.images {
            guard generation == fileGeneration else { return }
            if case .working(step: 3, detail: _) = automaticStage {
                reportSlide(image.slide, analysis.slideCount)
            }
            let data = pictures.data(image.mediaPath)
            if let path = image.mediaPath, let data {
                if made[path] == nil { made[path] = await Thumbnail.make(from: data) }
                guard generation == fileGeneration else { return }
                if let thumbnail = made[path] { thumbnails[image.key] = thumbnail }
            }
            guard suggest, image.needsAltText, altText[image.key] == nil else { continue }
            let text = await AltTextSuggester.suggestion(for: image, data: data, context: slides[image.slide])
            guard generation == fileGeneration else { return }
            if let text, altText[image.key] == nil { altText[image.key] = AltTextDecision(text: text, decorative: false, reviewed: false) }
            suggested += 1
            if showProgress { altTextProgress = (min(suggested, toSuggest), toSuggest) }
        }
    }

    /// A picture from the deck, large enough for the sheet that checks alt text.
    func largePicture(for image: ImageInfo) async -> NSImage? {
        guard let fileData, let path = image.mediaPath,
              let data = await Engine.shared.pictures(fileData, paths: [path]).data(path) else { return nil }
        return await Thumbnail.make(from: data, longestSide: 1200)
    }

    /// One slide of the original deck, for Quick Look.
    func originalSlide(_ number: Int) async -> URL? {
        guard let fileData, (1...max(slideCount, 1)).contains(number) else { return nil }
        return try? await slideCopy(slot: "before", version: beforeVersion, data: fileData, number: number)
    }

    /// What the preview on hand was made from (see `buildFingerprint`).
    @ObservationIgnored private var builtFingerprint: String?

    /// Everything the engine is given to make the copy, as one string: the
    /// choices (with lists sorted, so order never matters), the copy's name,
    /// today's date, the PDF flag and which file is open. Only the time
    /// stamped on slide comments is left out, as it changes every second.
    private var buildFingerprint: String? {
        var choices = options
        choices.commentDate = nil
        choices.excluded.sort()
        choices.reviewed.sort()
        let encoder = JSONEncoder()
        encoder.outputFormatting = .sortedKeys
        guard let data = try? encoder.encode(choices), let json = String(data: data, encoding: .utf8) else { return nil }
        return [json, pptxName, Self.today, convertedFromPDF ? "pdf" : "", "\(fileGeneration)"].joined(separator: "|")
    }

    /// Makes the accessible copy only if the one on hand was made from
    /// different choices. The preview and the export are then the very same
    /// bytes, so the preview always matches what is saved.
    @discardableResult
    func ensurePreview() async -> Bool {
        if preview != nil, afterData != nil, let built = builtFingerprint, built == buildFingerprint { return true }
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
        await finishSuggestions()
        guard request == previewRequest, generation == fileGeneration else { return false }
        // Taken after the suggestions, which are part of the choices.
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
            builtFingerprint = fingerprint
            afterData = result.fileData
            let oldVersion = afterVersion
            afterVersion = UUID().uuidString
            await showSlide(previewSlide, part: previewPart, announcing: false)
            if let oldVersion { discardSlideCopies(version: oldVersion) }
            return true
        } catch {
            guard request == previewRequest, generation == fileGeneration else { return false }
            fail(error.localizedDescription)
            return false
        }
    }

    // MARK: Temporary files

    /// Deletes the one-slide copies of an out-of-date version of a deck.
    private func discardSlideCopies(version: String) {
        for (key, task) in slideCopies where key.contains("-\(version)-") {
            slideCopies[key] = nil
            Task { if let url = try? await task.value { try? FileManager.default.removeItem(at: url) } }
        }
    }

    /// Deletes every preview file made for the open file.
    private func removePreviewFiles() {
        for task in slideCopies.values {
            Task { if let url = try? await task.value { try? FileManager.default.removeItem(at: url) } }
        }
    }

    /// Preview, slide, import and export files left in the temporary folder
    /// by an earlier run (for example one that quit unexpectedly). They are
    /// listed now, before any file is opened, so files this run is about to
    /// make (a file opened from Finder at launch) are never in the list.
    private static func removeLeftoverTemporaryFiles() {
        let manager = FileManager.default
        let temporary = manager.temporaryDirectory
        var leftovers: [URL] = []
        for folder in ["AccessibleSlidesSlides", "AccessibleSlidesImport"] {
            let url = temporary.appendingPathComponent(folder, isDirectory: true)
            leftovers += ((try? manager.contentsOfDirectory(at: url, includingPropertiesForKeys: nil)) ?? [])
        }
        let names = (try? manager.contentsOfDirectory(atPath: temporary.path)) ?? []
        for name in names where name.hasPrefix("AccessibleSlidesPreview-") || name.hasPrefix("AccessibleSlidesExport-")
            || name.hasPrefix(DeckFile.temporaryPrefix) {
            leftovers.append(temporary.appendingPathComponent(name))
        }
        // Decks another app passed to the Make Slides Accessible action. The
        // shortcut may still be using a recent one.
        for name in names where name.hasPrefix("AccessibleSlidesShortcut-") {
            let url = temporary.appendingPathComponent(name)
            let made = (try? url.resourceValues(forKeys: [.creationDateKey]))?.creationDate ?? Date()
            if made < Date().addingTimeInterval(-24 * 60 * 60) { leftovers.append(url) }
        }
        guard !leftovers.isEmpty else { return }
        Task.detached(priority: .utility) {
            for url in leftovers { try? FileManager.default.removeItem(at: url) }
        }
    }

    var slideCount: Int { analysis?.slideCount ?? 0 }

    /// Now, in the form PowerPoint uses for comment dates.
    private static func commentDate() -> String {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = "yyyy-MM-dd'T'HH:mm:ss.SSS"
        return formatter.string(from: Date())
    }

    /// Shows the same slide in both preview panes. Quick Look cannot be told
    /// which page to show, so each pane gets a one-slide copy of its deck.
    /// Both copies are ready before either pane changes, so Before and After
    /// always move together.
    func showSlide(_ number: Int, part: Int = 1, announcing: Bool = true) async {
        guard let fileData, slideCount > 0 else { return }
        let number = min(max(number, 1), slideCount)
        previewSlide = number
        previewPart = min(max(part, 1), previewParts)
        let shownPart = previewPart
        slideRequest += 1
        let request = slideRequest
        do {
            // Taken before waiting, so both panes come from the same deck.
            let afterData = self.afterData, afterVersion = self.afterVersion
            let beforeURL = try await slideCopy(slot: "before", version: beforeVersion, data: fileData, number: number)
            var after: URL?
            if let afterData, let afterVersion {
                after = try await slideCopy(slot: "after", version: afterVersion, data: afterData, number: afterSlideNumber(number, part: shownPart))
            }
            // A quicker, later click wins; an older request never overwrites it.
            guard request == slideRequest else { return }
            beforeSlideURL = beforeURL
            afterSlideURL = after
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
        guard let fileData else { return }
        // Taken now, together: by the time the work below runs, another file
        // may be open, and this deck must not be kept as that one's.
        let beforeVersion = self.beforeVersion, afterData = self.afterData, afterVersion = self.afterVersion
        for neighbour in [number + 1, number - 1] where neighbour >= 1 && neighbour <= slideCount {
            Task {
                guard beforeVersion == self.beforeVersion else { return }
                _ = try? await slideCopy(slot: "before", version: beforeVersion, data: fileData, number: neighbour)
                if let afterData, let afterVersion, afterVersion == self.afterVersion {
                    _ = try? await slideCopy(slot: "after", version: afterVersion, data: afterData, number: afterSlideNumber(neighbour))
                }
            }
        }
    }

    private func slideCopy(slot: String, version: String, data: Data, number: Int) async throws -> URL {
        let key = "\(slot)-\(version)-\(number)"
        if let task = slideCopies[key] { return try await task.value }
        let task = Task { () throws -> URL in
            let copy = try await Engine.shared.slide(data, number: number, slot: slot, version: version)
            return try Self.writeSlide(copy, name: "\(slot)-\(number)-\(UUID().uuidString)")
        }
        slideCopies[key] = task
        do {
            return try await task.value
        } catch {
            slideCopies[key] = nil
            throw error
        }
    }

    private nonisolated static func writeSlide(_ data: Data, name: String) throws -> URL {
        let directory = FileManager.default.temporaryDirectory.appendingPathComponent("AccessibleSlidesSlides", isDirectory: true)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        let url = directory.appendingPathComponent("\(name).pptx")
        try data.write(to: url, options: .atomic)
        return url
    }

    func toggleExcluded(_ itemId: String) {
        if excluded.contains(itemId) { excluded.remove(itemId) } else { excluded.insert(itemId) }
        buildPreviewSoon()
    }

    func confirm(_ itemId: String) {
        reviewed.insert(itemId)
        buildPreviewSoon()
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
        var keys = readingItems.filter { !$0.skipped }.map(\.key)
        guard let from = keys.firstIndex(of: key), keys.indices.contains(from + step) else { return }
        keys.swapAt(from, from + step)
        readingOrder["\(previewSlide)"] = keys
        rebuildForReadingOrder()
    }

    func useAutomaticReadingOrder() {
        readingOrder["\(previewSlide)"] = nil
        rebuildForReadingOrder()
        announce(String(localized: "The automatic reading order is back."))
    }

    private func rebuildForReadingOrder() {
        // A new order has not been undone or checked yet.
        excluded.remove(readingOrderItem)
        reviewed.remove(readingOrderItem)
        buildPreviewSoon()
    }

    // MARK: Export

    /// True from the moment a file is chosen until the copy is saved, so
    /// the Export button can show its progress (button to progress).
    var isExporting = false

    /// Saves the accessible copy through the Mac's own Save dialog. With
    /// `chooseFormat` (Automatic, which has no Export step), the dialog's
    /// accessory view also offers the format and the report.
    func export(chooseFormat: Bool = false) async {
        guard !isBusy, !isExporting, let fileURL else { return }
        errorMessage = nil
        let generation = fileGeneration
        guard let destination = chooseDestination(for: fileURL, chooseFormat: chooseFormat), generation == fileGeneration else { return }
        if Self.isSameFile(destination, fileURL) {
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
        // Reuses the preview's copy when nothing has changed since it was made.
        guard await ensurePreview(), generation == fileGeneration,
              let preview else { return }
        let data = preview.fileData
        do {
            let profile = includeProfile ? try ProfileFile.data(enabled: enabled, settings: settings) : nil
            if format.needsLibreOffice || format.needsKeynote {
                // LibreOffice or Keynote converts the fixed PowerPoint file in a private
                // temporary folder; only the finished file is moved to the selected folder.
                let work = FileManager.default.temporaryDirectory.appendingPathComponent("AccessibleSlidesExport-\(UUID().uuidString)", isDirectory: true)
                try FileManager.default.createDirectory(at: work, withIntermediateDirectories: true)
                defer { try? FileManager.default.removeItem(at: work) }
                let pptx = work.appendingPathComponent(name)
                beginBusy()
                defer { endBusy() }
                try await Self.write(data, to: pptx)
                let converted: URL
                if format.needsKeynote {
                    announce(String(localized: "Saving a Keynote copy with Keynote."))
                    converted = try await KeynoteConverter.convertToKeynote(pptx)
                } else {
                    announce(String(localized: "Converting to \(format.label) with LibreOffice."))
                    converted = try await OfficeConverter.convert(pptx, to: format)
                }
                try await Self.save(to: destination) { try FileManager.default.moveItem(at: converted, to: $0) }
            } else {
                try await Self.save(to: destination) { try data.write(to: $0, options: .withoutOverwriting) }
            }
            var reportURL: URL?
            do {
                func unused(_ ending: String) -> URL {
                    Self.unusedURL(destination.deletingPathExtension().appendingPathExtension(ending))
                }
                for (format, text) in [(ReportFormat.html, preview.reportHtml), (.csv, preview.reportCsv)] where reports.contains(format) {
                    let url = unused("report.\(format.rawValue)")
                    try Data(text.utf8).write(to: url, options: .withoutOverwriting)
                    reportURL = reportURL ?? url
                }
                if let profile {
                    try profile.write(to: unused("profile.json"), options: .withoutOverwriting)
                }
                // Last, as LibreOffice can fail and the others must not be lost.
                if reports.contains(.pdf) {
                    let work = FileManager.default.temporaryDirectory.appendingPathComponent("AccessibleSlidesExport-\(UUID().uuidString)", isDirectory: true)
                    try FileManager.default.createDirectory(at: work, withIntermediateDirectories: true)
                    defer { try? FileManager.default.removeItem(at: work) }
                    beginBusy()
                    defer { endBusy() }
                    let made = try await OfficeConverter.reportPDF(from: preview.reportHtml, named: "report", in: work)
                    let url = unused("report.pdf")
                    try FileManager.default.moveItem(at: made, to: url)
                    reportURL = reportURL ?? url
                }
            } catch {
                let alert = NSAlert(error: error)
                alert.messageText = String(localized: "The presentation was saved, but an extra file could not be saved.")
                alert.runModal()
            }
            saved = SavedCopy(file: destination, report: reportURL, counts: preview.counts, toCheck: preview.items.filter { $0.status == .needsReview || $0.status == .flag }, generation: generation)
            announce(String(localized: "Accessible copy saved as \(destination.lastPathComponent)."))
            addRecent(note: String(localized: "Exported \(Self.displayDate) · \(preview.counts.changesApplied) changes"), for: fileURL)
        } catch {
            let message = String(localized: "The accessible copy could not be saved: \(error.localizedDescription)")
            if generation == fileGeneration {
                fail(message)
            } else {
                // Another file is open now, and its screens must not show this.
                let alert = NSAlert()
                alert.alertStyle = .warning
                alert.messageText = message
                alert.runModal()
            }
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

    /// True when both URLs name the same file. APFS is usually not case
    /// sensitive, so "Talk.pptx" and "talk.pptx" can be one file: compare
    /// the file system's own identity, or the paths ignoring case when the
    /// destination does not exist yet.
    static func isSameFile(_ a: URL, _ b: URL) -> Bool {
        let key: Set<URLResourceKey> = [.fileResourceIdentifierKey]
        if let idA = try? a.resourceValues(forKeys: key).fileResourceIdentifier,
           let idB = try? b.resourceValues(forKeys: key).fileResourceIdentifier {
            return idA.isEqual(idB)
        }
        return a.standardizedFileURL.path.lowercased() == b.standardizedFileURL.path.lowercased()
    }

    /// Writes a deck away from the main thread, so the window keeps
    /// responding while a large one is saved. Never replaces a file.
    private nonisolated static func write(_ data: Data, to url: URL) async throws {
        try await Task.detached(priority: .userInitiated) {
            try data.write(to: url, options: .withoutOverwriting)
        }.value
    }

    static func unusedURL(_ url: URL) -> URL {
        var candidate = url
        var n = 2
        let base = url.deletingPathExtension().lastPathComponent
        let ext = url.pathExtension
        while FileManager.default.fileExists(atPath: candidate.path) {
            candidate = url.deletingLastPathComponent().appendingPathComponent("\(base) \(n)").appendingPathExtension(ext)
            n += 1
        }
        return candidate
    }

    /// The standard Save dialog, opened in the original's folder with the
    /// suggested name. Returns the chosen file, with the format's extension,
    /// and keeps the name for the report. Not sandboxed, so the report and
    /// profile can be written beside it.
    private func chooseDestination(for original: URL, chooseFormat: Bool) -> URL? {
        // Debug builds only: the UI tests cannot use the Save dialog.
        if let folder = UITestSupport.exportFolder {
            return folder.appendingPathComponent(safeBaseName + "." + exportFormat.fileExtension)
        }
        let panel = NSSavePanel()
        panel.canCreateDirectories = true
        panel.isExtensionHidden = false
        panel.directoryURL = original.deletingLastPathComponent()
        panel.nameFieldStringValue = safeBaseName + "." + exportFormat.fileExtension
        panel.allowedContentTypes = [exportFormat.contentType]
        let options = SaveOptions(format: exportFormat.isAvailable ? exportFormat : .pptx, reports: reportFormats)
        if chooseFormat {
            let accessory = NSHostingView(rootView: SaveAccessoryView(options: options, note: automaticFormatNote) { [weak panel] format in
                // The dialog changes the extension in the name field to match.
                // Weak: the panel holds this view, so a strong reference
                // would keep every panel alive.
                panel?.allowedContentTypes = [format.contentType]
            })
            accessory.frame.size = accessory.fittingSize
            panel.accessoryView = accessory
            panel.allowedContentTypes = [options.format.contentType]
        }
        guard panel.runModal() == .OK, var url = panel.url else { return nil }
        if chooseFormat {
            exportFormat = options.format
            reportFormats = options.reports
        }
        if url.pathExtension.lowercased() != exportFormat.fileExtension {
            // The dialog has not asked about replacing a file with this name.
            url = Self.unusedURL(url.deletingPathExtension().appendingPathExtension(exportFormat.fileExtension))
        }
        outputName = url.lastPathComponent
        return url
    }

    // MARK: Automatic flow

    func runAutomatic() async {
        guard let fileData else { return }
        beginBusy()
        defer { endBusy() }
        let generation = fileGeneration
        // The preset decides the changes, not the switches on Choose fixes.
        automaticActive = true
        do {
            automaticStage = .working(step: 1, detail: String(localized: "Checking slides"))
            let result = try await analyseWithLanguages(fileData)
            guard generation == fileGeneration else { return }
            analysis = result
            automaticStage = .working(step: 2, detail: String(localized: "Preparing slide titles"))
            addTitleSuggestions(result)
            await readTitlesFromPDF(result)
            guard generation == fileGeneration else { return }
            await improveTitles(result)
            guard generation == fileGeneration else { return }
            let images = result.images.filter(\.needsAltText)
            automaticStage = .working(step: 3, detail: String(localized: "Writing alt text for \(images.count) images"))
            await loadImages(suggest: true)
            guard generation == fileGeneration else { return }
            automaticStage = .working(step: 4, detail: String(localized: "Applying fixes and preparing your copy"))
            // Keep generated text unreviewed and omit speculative descriptions before rendering.
            for (key, decision) in altText where !decision.reviewed && AltTextSuggester.isLabelGuess(decision.text) {
                altText[key] = nil
            }
            // If the copy could not be made, the error is already shown: go
            // back to the start rather than say the copy is ready.
            guard await buildPreview() else {
                if generation == fileGeneration { automaticStage = .upload }
                return
            }
            exportFormat = Self.automaticFormat(for: fileURL)
            automaticStage = .ready
            announce(String(localized: "Your accessible copy is ready."))
        } catch {
            guard generation == fileGeneration else { return }
            abandonFile(error.localizedDescription)
        }
    }

    /// Automatic saves in the format the file came in, where it can: .pptx stays
    /// .pptx, .odp stays .odp and .key stays .key (made by Keynote). Old .ppt
    /// and WPS (.dps, .dpt) files are saved as .pptx, the closest current
    /// format, because writing the old format back would lose more.
    static func automaticFormat(for url: URL?) -> ExportFormat {
        switch url?.pathExtension.lowercased() {
        case "odp": OfficeConverter.isAvailable ? .odp : .pptx
        case "key": KeynoteConverter.isAvailable ? .key : .pptx
        default: .pptx
        }
    }

    /// Explains on the Automatic ready screen when the copy is not saved in the
    /// same format as the original.
    var automaticFormatNote: String? {
        guard let fileURL else { return nil }
        let ext = "." + fileURL.pathExtension.lowercased()
        guard Self.automaticFormat(for: fileURL).fileExtension != fileURL.pathExtension.lowercased() else { return nil }
        // A deck converted from a PDF is saved as an editable .pptx; the
        // "Converted from a PDF" note already explains where it came from.
        if fileURL.pathExtension.lowercased() == "pdf" { return nil }
        if ["ppt", "dps", "dpt"].contains(fileURL.pathExtension.lowercased()) {
            return String(localized: "Your copy is saved as PowerPoint (.pptx), because \(ext) is an older format that would lose more of the fixes. PowerPoint, Keynote, LibreOffice and WPS Office all open .pptx.")
        }
        return String(localized: "Your copy is saved as PowerPoint (.pptx), because the app needed to make \(ext) is not available on this Mac.")
    }

    // MARK: Mode switching

    func requestMode(_ newMode: Mode) {
        guard newMode != mode else { return }
        if fileURL != nil { pendingMode = newMode } else { mode = newMode }
    }

    func cancelModeSwitch() {
        pendingMode = nil
        modeControlVersion += 1
    }

    func confirmModeSwitch() {
        guard let newMode = pendingMode else { return }
        pendingMode = nil
        mode = newMode
        guard fileURL != nil else { return }
        stopWorkOnFile()
        if newMode == .pro {
            automaticActive = false
            automaticStage = .upload
            step = .importFile
            furthestStep = .importFile
            preview = nil
            exportFormat = defaultExportFormat.orPowerPointIfUnavailable
            Task { await analyse() }
        } else {
            Task { await runAutomatic() }
        }
    }

    /// A check, title or alt text pass still running for the other mode or
    /// WCAG level must stop, or it would finish later and change this one's
    /// screens (Automatic's run setting its stage to ready inside Review Each
    /// Change, or an older preview replacing a newer one).
    private func stopWorkOnFile() {
        fileGeneration += 1
        previewRebuild.cancel()
        copyTask?.cancel()
        suggestionTask?.cancel()
        suggestionTask = nil
        stopTitleSuggestions()
        stopAltTextSuggestions()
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

    private func addRecent(note: String, for file: URL? = nil) {
        guard let fileURL = file ?? fileURL, !UITestSupport.isActive else { return }
        recents.removeAll { $0.path == fileURL.path }
        recents.insert(RecentFile(path: fileURL.path, name: fileURL.lastPathComponent, note: note), at: 0)
        recents = Array(recents.prefix(5))
        if let data = try? JSONEncoder().encode(recents) { UserDefaults.standard.set(data, forKey: "recents") }
    }
}
