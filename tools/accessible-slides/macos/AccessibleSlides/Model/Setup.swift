// SPDX-License-Identifier: GPL-3.0-or-later
// The questions asked the first time EverySlide opens, and who is asked.
// The screens are in SetupView.swift.
//
// Foundation only, so it can be tested without a Mac (macos/Tests).

import Foundation

enum SetupStep: Int, CaseIterable {
    case textSize, audience, level, font, mode, summary

    /// The summary asks nothing.
    static let questions = allCases.count - 1
    var next: SetupStep { SetupStep(rawValue: rawValue + 1) ?? .summary }
    var previous: SetupStep? { SetupStep(rawValue: rawValue - 1) }
}

enum Setup {
    static let doneKey = "setupDone"

    /// True until the questions are finished or skipped. People who used
    /// EverySlide before it had them already have a saved profile, as every
    /// launch saves one, so they are not asked. Read this before that happens.
    static func isDue(_ defaults: UserDefaults) -> Bool {
        if defaults.object(forKey: doneKey) == nil {
            defaults.set(defaults.object(forKey: "profile") != nil, forKey: doneKey)
        }
        return !defaults.bool(forKey: doneKey)
    }
}
