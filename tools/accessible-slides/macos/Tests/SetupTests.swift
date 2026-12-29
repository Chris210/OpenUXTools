// SPDX-License-Identifier: GPL-3.0-or-later
// Checks who is asked the setup questions. Run with `sh Tests/run.sh`.

import Foundation

func check(_ passed: Bool, _ name: String) {
    if !passed { print("FAILED: \(name)"); exit(1) }
}

let suite = "EverySlideSetupTests-\(UUID().uuidString)"
let defaults = UserDefaults(suiteName: suite)!
defer { defaults.removePersistentDomain(forName: suite) }

check(Setup.isDue(defaults), "a new person is asked")
defaults.set(["text-contrast": true], forKey: "profile")
check(Setup.isDue(defaults), "and again at the next launch, when a profile is saved, until they finish or skip")
defaults.set(true, forKey: Setup.doneKey)
check(!Setup.isDue(defaults), "but not once they have")
defaults.removeObject(forKey: Setup.doneKey)
check(!Setup.isDue(defaults), "someone who used an earlier version is not asked")

check(SetupStep.questions == 5 && SetupStep.textSize.previous == nil && SetupStep.mode.next == .summary && SetupStep.summary.next == .summary, "the steps run in order")
print("Setup: all checks passed")
