// SPDX-License-Identifier: GPL-3.0-or-later
// How much of Automatic's work is done, and about when it ends.
//
// Titles and alt text take nearly all the time, and how many there are is known
// once the slides are checked. Each part of the work is worth the seconds it
// took on an M5 Pro (31 December 2026), and the pace of this Mac corrects that
// as it works.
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

    @ObservationIgnored private let files: Int
    @ObservationIgnored private var filesDone = 0
    @ObservationIgnored private let started: Date
    @ObservationIgnored private var fileStarted: Date
    // The presentation being worked on. Its work is 0 until it has been checked.
    @ObservationIgnored private var planned: Date
    @ObservationIgnored private var work = 0.0
    @ObservationIgnored private var done = 0.0
    @ObservationIgnored private var perCopy = 0.0

    init(files: Int = 1, now: Date = Date()) {
        self.files = max(files, 1)
        started = now
        fileStarted = now
        planned = now
    }

    /// The presentation has been checked: the seconds its titles and alt text should take, and its copies.
    func plan(writing: Double, slides: Int, copies: Int = 1, now: Date = Date()) {
        perCopy = 0.5 + 0.02 * Double(slides)
        work = writing + perCopy * Double(copies)
        done = 0
        planned = now
        update(now)
    }

    /// A title or alt text worth this many seconds is written.
    func add(_ seconds: Double, now: Date = Date()) {
        done = min(done + seconds, work)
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
        let left = (work - done) * (now.timeIntervalSince(planned) + 10) / (done + 10)
        // Presentations not checked yet are expected to take as long as the others.
        let waiting = Double(max(files - filesDone - (work > 0 ? 1 : 0), 0))
        let each = filesDone > 0 ? fileStarted.timeIntervalSince(started) / Double(filesDone) : now.timeIntervalSince(started) + left
        let end = now + left + each * waiting
        // Small corrections would make the countdown jump about.
        if let endsAt, abs(end.timeIntervalSince(endsAt)) < 5 { return }
        endsAt = end
    }

    /// The seconds left, up to the next five as it is only an estimate. Nil under ten seconds.
    static func secondsLeft(until end: Date, now: Date) -> Int? {
        let seconds = end.timeIntervalSince(now)
        return seconds < 10 ? nil : Int((seconds / 5).rounded(.up)) * 5
    }
}
