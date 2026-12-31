// SPDX-License-Identifier: GPL-3.0-or-later
// Several copies made in one go: some presentations, each for one or more
// profiles. One copy is made at a time, and one that fails does not stop the rest.
//
// Foundation only, so it can be tested without a Mac (macos/Tests).

import Foundation
import Observation

/// What a copy was made from and what came out, so that Preview shows it
/// without making it again.
struct FinishedCopy {
    let data: Data
    let analysis: AnalysisResult
    /// What was found in the presentation itself: languages, words in pictures and their colours.
    let options: RunOptions
    /// Where the answers are kept (`SavedAnswers`).
    let answersKey: String?
    var answers: DeckAnswers
    var result: ApplyResult
    /// The answers have changed since the copy was saved.
    var isChanged = false
    /// `result` was made before the last change.
    var isOutOfDate = false
}

@MainActor
@Observable
final class Batch {
    enum Stage { case setUp, running, finished }

    enum CopyState: Equatable {
        case waiting, working
        case saved(toCheck: Int)
        case failed(String)
    }

    struct Copy: Identifiable {
        let profile: CopyProfile
        /// The profile's name in file and folder names. Nil when all copies are for one profile.
        let label: String?
        var state = CopyState.waiting
        /// Where it was saved.
        var file: URL?
        var finished: FinishedCopy?
        var id: [ProfileChoice] { profile.id }
    }

    struct Item: Identifiable {
        let file: FolderScan.Found
        var copies: [Copy]
        var id: URL { file.id }
        /// Why copies failed, each reason once.
        var problems: [String] {
            copies.reduce(into: []) { if case .failed(let why) = $1.state, !$0.contains(why) { $0.append(why) } }
        }
    }

    /// Makes one copy of a presentation that has been read, in `folder`. Returns it and how many items are left to check.
    typealias MakeCopy = @MainActor (_ copy: Copy, _ folder: URL) async throws -> (file: URL, toCheck: Int, finished: FinishedCopy?)

    private(set) var stage = Stage.setUp

    /// The files and folders chosen.
    private(set) var chosen: [URL] = []
    private(set) var found = FolderScan.Result()
    private(set) var isLooking = false
    var includesSubfolders = true { didSet { look(in: chosen) } }
    var typesLeftOut: Set<String> = []
    /// Where the folder of copies goes, when not beside the originals.
    var savePlace: URL?
    /// The copies are made in a temporary folder, until a person chooses where they go (`save`).
    var asksAtEnd = false
    /// Run once the copies are where they stay.
    @ObservationIgnored var whenSaved: (() -> Void)?
    /// Why the copies could not be started.
    private(set) var problem: String?

    private(set) var items: [Item] = []
    /// The folder the copies are in.
    private(set) var folder: URL?
    /// The presentation being worked on, from 1.
    private(set) var current = 0
    private(set) var isStopping = false
    private(set) var progress = AutomaticProgress()

    @ObservationIgnored private let profileNames: [String]
    @ObservationIgnored private let canOpen: (DeckOpening.Route) -> Bool
    @ObservationIgnored private let read: @MainActor (URL, CopyProfile, AutomaticProgress) async throws -> MakeCopy
    @ObservationIgnored private var looking: Task<Void, Never>?
    @ObservationIgnored private(set) var work: Task<Void, Never>?

    /// `canOpen` is false when the app a kind of file needs is not on this Mac.
    /// `read` reads a presentation once for all its copies.
    init(profileNames: [String] = [], canOpen: @escaping (DeckOpening.Route) -> Bool, read: @escaping @MainActor (URL, CopyProfile, AutomaticProgress) async throws -> MakeCopy) {
        self.profileNames = profileNames
        self.canOpen = canOpen
        self.read = read
    }

    // MARK: Setting up

    @discardableResult
    func look(in urls: [URL]) -> Task<Void, Never> {
        looking?.cancel()
        // Another set of files starts with every kind ticked.
        if urls != chosen { typesLeftOut = []; found = .init() }
        chosen = urls
        problem = nil
        isLooking = true
        let (subfolders, names) = (includesSubfolders, profileNames)
        let task = Task {
            let scan = Task.detached(priority: .userInitiated) { FolderScan.scan(urls, subfolders: subfolders, profiles: names) }
            let result = await withTaskCancellationHandler { await scan.value } onCancel: { scan.cancel() }
            guard !Task.isCancelled else { return }
            found = result
            isLooking = false
        }
        looking = task
        return task
    }

    /// A file that `look` would leave out: a PDF, chosen after the warning.
    func use(_ file: URL) {
        chosen = [file]
        found = .init(files: [.init(url: file)])
    }

    /// The kinds of file found, in the order a person knows them, and how many of each.
    var types: [(type: String, count: Int, canOpen: Bool)] {
        let counts = Dictionary(grouping: found.files, by: \.type)
        return ["pptx", "ppsx", "potx", "ppt", "key", "odp", "dps", "dpt", "pdf"].compactMap { type in
            guard let files = counts[type] else { return nil }
            return (type, files.count, canOpen(DeckOpening.route(for: files[0].url)))
        }
    }

    var files: [FolderScan.Found] {
        let types = Set(types.filter { $0.canOpen && !typesLeftOut.contains($0.type) }.map(\.type))
        return found.files.filter { types.contains($0.type) }
    }

    /// The folder that the new folder of copies goes in.
    var place: URL? {
        savePlace ?? chosen.first.map { chosen.count == 1 && FolderScan.isFolder($0) ? $0 : $0.deletingLastPathComponent() }
    }

    // MARK: Making the copies

    /// The profiles' names in file and folder names.
    static func labels(for profiles: [CopyProfile]) -> [String] {
        let names = profiles.map { CopyNames.safeBase($0.name, original: nil) }
        // A saved profile can have the same name as one that comes with EverySlide.
        return names.enumerated().map { index, name in
            let same = names.prefix(index).filter { $0.lowercased() == name.lowercased() }.count
            return same == 0 ? name : "\(name) \(same + 1)"
        }
    }

    func start(for profiles: [CopyProfile]) {
        guard stage == .setUp, let place, !profiles.isEmpty, !files.isEmpty else { return }
        // TemporaryFiles clears folders of this name at the next launch.
        let parent = asksAtEnd ? FileManager.default.temporaryDirectory.appendingPathComponent("AccessibleSlidesExport-\(UUID().uuidString)", isDirectory: true) : place
        let folder = CopyNames.unused(parent.appendingPathComponent(CopyNames.folder, isDirectory: true))
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: asksAtEnd)
        } catch {
            problem = error.localizedDescription
            return
        }
        self.folder = folder
        let labels = Self.labels(for: profiles)
        items = files.map { file in
            Item(file: file, copies: zip(profiles, labels).map { Copy(profile: $0, label: profiles.count > 1 ? $1 : nil) })
        }
        run()
    }

    /// Copies are made, and are lost unless a person says where they go.
    var needsPlace: Bool { asksAtEnd && stage == .finished && savedCount > 0 }

    /// Moves the folder of copies out of the temporary one.
    func save(in place: URL) async throws {
        guard needsPlace, let made = folder else { return }
        let end = CopyNames.unused(place.appendingPathComponent(CopyNames.folder, isDirectory: true))
        // It can be on another disk, which takes time.
        try await Task.detached(priority: .userInitiated) { try FileManager.default.moveItem(at: made, to: end) }.value
        for item in items.indices {
            for copy in items[item].copies.indices {
                guard let file = items[item].copies[copy].file else { continue }
                items[item].copies[copy].file = end.appendingPathComponent(String(file.path.dropFirst(made.path.count + 1)))
            }
        }
        folder = end
        asksAtEnd = false
        whenSaved?()
    }

    func tryAgain() {
        guard stage == .finished else { return }
        for item in items.indices {
            for copy in items[item].copies.indices {
                if case .failed = items[item].copies[copy].state { items[item].copies[copy].state = .waiting }
            }
        }
        run()
    }

    /// Stops after the step being worked on. Copies already saved stay.
    func cancel() {
        looking?.cancel()
        guard stage == .running else { return }
        isStopping = true
        work?.cancel()
    }

    /// One copy of the presentation at `file`.
    subscript(file: URL, profile: [ProfileChoice]) -> Copy? {
        get { items.first { $0.id == file }?.copies.first { $0.id == profile } }
        set {
            guard let newValue, let item = items.firstIndex(where: { $0.id == file }),
                  let copy = items[item].copies.firstIndex(where: { $0.id == profile }) else { return }
            items[item].copies[copy] = newValue
        }
    }

    var allCopies: [Copy] { items.flatMap(\.copies) }
    var savedCount: Int { allCopies.filter { if case .saved = $0.state { true } else { false } }.count }
    var failedCount: Int { allCopies.filter { if case .failed = $0.state { true } else { false } }.count }

    private func run() {
        stage = .running
        isStopping = false
        progress = AutomaticProgress(files: items.filter { $0.copies.contains { $0.state == .waiting } }.count)
        work = Task {
            #if os(macOS)
            // The Mac may be left alone for this, so it must not fall asleep.
            let awake = ProcessInfo.processInfo.beginActivity(options: [.userInitiated, .idleSystemSleepDisabled], reason: "Making accessible copies")
            defer { ProcessInfo.processInfo.endActivity(awake) }
            #endif
            for item in items.indices {
                guard !Task.isCancelled else { break }
                let waiting = items[item].copies.indices.filter { items[item].copies[$0].state == .waiting }
                guard !waiting.isEmpty else { continue }
                current = item + 1
                await makeCopies(of: item, waiting)
                progress.finishFile()
            }
            // rmdir removes only empty folders. Those inside go first.
            if savedCount == 0, let folder {
                let inside = FileManager.default.enumerator(atPath: folder.path)?.allObjects as? [String] ?? []
                for path in inside.reversed() { rmdir(folder.appendingPathComponent(path).path) }
                rmdir(folder.path)
            }
            stage = .finished
        }
    }

    private func makeCopies(of item: Int, _ waiting: [Int]) async {
        let file = items[item].file
        // A copy stopped by Cancel goes back to waiting; it did not fail.
        func fail(_ copies: [Int], _ error: Error) {
            for copy in copies { items[item].copies[copy].state = Task.isCancelled ? .waiting : .failed(error.localizedDescription) }
        }
        items[item].copies[waiting[0]].state = .working
        let make: MakeCopy
        do {
            make = try await read(file.url, items[item].copies[waiting[0]].profile, progress)
        } catch {
            return fail(waiting, error)
        }
        for copy in waiting {
            guard !Task.isCancelled, let folder else { return fail([copy], CancellationError()) }
            items[item].copies[copy].state = .working
            do {
                let place = [items[item].copies[copy].label ?? "", file.folder].filter { !$0.isEmpty }
                    .reduce(folder) { $0.appendingPathComponent($1, isDirectory: true) }
                try FileManager.default.createDirectory(at: place, withIntermediateDirectories: true)
                let made = try await make(items[item].copies[copy], place)
                items[item].copies[copy].file = made.file
                items[item].copies[copy].finished = made.finished
                items[item].copies[copy].state = .saved(toCheck: made.toCheck)
                progress.finishCopy()
            } catch {
                fail([copy], error)
            }
        }
    }
}
