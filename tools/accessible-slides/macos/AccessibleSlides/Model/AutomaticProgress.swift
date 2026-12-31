// SPDX-License-Identifier: GPL-3.0-or-later
// How much of Automatic's work is done, and about when it ends.
//
// Titles and alt text take nearly all the time, and how many there are is known
// once the slides are checked. Each part of the work is worth the seconds it
// took on an M5 Pro (31 December 2026). How this Mac compares is remembered
// from run to run and corrected as it works.
//
// The countdown starts at 110% of the expected time, so it runs out a little
// sooner than shown, and it goes up only when it would otherwise be badly wrong.
//
// Foundation only, so it can be tested without a Mac (macos/Tests).

import Foundation
import Observation

@MainActor @Observable
final class AutomaticProgress {
    /// From 0 to 1, for all the presentations.
    private(set) var fraction = 0.0
    /// Nil until the first presentation has been checked.
    private(set) var endsAt: Date?

    /// What is being done to the presentation, in words.
    var stage = ""

    @ObservationIgnored private let files: Int
    @ObservationIgnored private var filesDone = 0
    @ObservationIgnored private let started: Date
    @ObservationIgnored private var fileStarted: Date
    // The presentation being worked on. Its work is 0 until it has been checked.
    @ObservationIgnored private var planned: Date
    @ObservationIgnored private var work = 0.0
    @ObservationIgnored private var done = 0.0
    @ObservationIgnored private var perCopy = 0.0

    // This Mac's seconds for each expected second, kept between runs.
    @ObservationIgnored private let store: UserDefaults?
    @ObservationIgnored private let pace: Double
    @ObservationIgnored private var writing = 0.0
    static let paceKey = "automaticPace"
    static let margin = 1.1

    init(files: Int = 1, now: Date = Date(), store: UserDefaults? = .standard) {
        self.store = store
        let kept = store?.double(forKey: Self.paceKey) ?? 0
        pace = kept > 0 ? kept : 1
        self.files = max(files, 1)
        started = now
        fileStarted = now
        planned = now
    }

    /// The presentation has been checked: the seconds its titles and alt text should take, and its copies.
    func plan(writing: Double, slides: Int, copies: Int = 1, now: Date = Date()) {
        perCopy = 0.5 + 0.01 * Double(slides)
        self.writing = writing
        work = writing + perCopy * Double(copies)
        done = 0
        planned = now
        update(now)
    }

    /// A title or alt text worth this many seconds is written.
    func add(_ seconds: Double, now: Date = Date()) {
        let wasWriting = done < writing
        done = min(done + seconds, work)
        // A short run says too little about this Mac to be kept.
        if wasWriting, done >= writing * 0.95, writing >= 20 {
            store?.set(min(max(now.timeIntervalSince(planned) / done, 0.25), 6), forKey: Self.paceKey)
        }
        update(now)
    }

    func finishCopy(now: Date = Date()) { add(perCopy, now: now) }

    /// Every copy of the presentation is made, or it failed.
    func finishFile(now: Date = Date()) {
        filesDone += 1
        fileStarted = now
        work = 0
        done = 0
        update(now)
    }

    private func update(_ now: Date) {
        fraction = min((Double(filesDone) + (work > 0 ? done / work : 0)) / Double(files), 1)
        // The first few answers say little about the pace, so ten seconds at the expected pace count with them.
        let left = (work - done) * (now.timeIntervalSince(planned) + 10 * pace) / (done + 10)
        // Presentations not checked yet are expected to take as long as the others.
        let waiting = Double(max(files - filesDone - (work > 0 ? 1 : 0), 0))
        let each = filesDone > 0 ? fileStarted.timeIntervalSince(started) / Double(filesDone) : now.timeIntervalSince(started) + left
        let honest = left + each * waiting
        let end = now + honest * Self.margin
        if let endsAt {
            // Sooner is taken, unless it is too small a change to show. Later
            // only when the time shown is short by a quarter and 15 seconds.
            let shown = endsAt.timeIntervalSince(now)
            let isSooner = endsAt.timeIntervalSince(end) >= 5
            let isFarLater = honest - shown > max(15, 0.25 * honest)
            if !isSooner, !isFarLater { return }
        }
        endsAt = end
    }

    /// The seconds left, up to the next five as it is only an estimate. Nil under ten seconds.
    static func secondsLeft(until end: Date, now: Date) -> Int? {
        let seconds = end.timeIntervalSince(now)
        return seconds < 10 ? nil : Int((seconds / 5).rounded(.up)) * 5
    }
}
