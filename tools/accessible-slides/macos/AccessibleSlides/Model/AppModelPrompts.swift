// SPDX-License-Identifier: GPL-3.0-or-later
// Speaking prompts for a slide: typed, or reworded on this Mac. The engine
// writes them into the speaker notes (engine/src/speaking-prompts.ts).

import SwiftUI

extension AppModel {
    /// The person's own wording, or the engine's until there is one.
    func prompts(for item: Item) -> String { speakingPrompts["\(item.slide)"] ?? item.suggestion ?? "" }

    func typePrompts(_ text: String, for item: Item) {
        let slide = "\(item.slide)", old = speakingPrompts[slide]
        // A text field can set the words it already shows.
        guard text != prompts(for: item) else { return }
        type(in: item.id, name: name(of: item.checkId), putBack: { $0.speakingPrompts[slide] = old }) { speakingPrompts[slide] = text }
    }

    func rewordPrompts(for item: Item) {
        guard promptTask == nil else { return }
        let before = prompts(for: item), generation = fileGeneration
        let language = SlideContext.all(analysis?.slides ?? [], hints: languageHints)[item.slide]?.language
        promptProblem = nil
        announce(String(localized: "Rewording…"))
        promptTask = Task {
            let text = await SpeakingPrompts.reworded(before) { @Sendable words in await OnDeviceIntelligence.easierToSay(words, language: language) }
            // Stopped, or another file was opened.
            guard !Task.isCancelled, generation == fileGeneration else { return }
            promptTask = nil
            // Words typed meanwhile are kept.
            guard prompts(for: item) == before else { return }
            guard let text else {
                promptProblem = item.id
                return announce(Self.promptFailure)
            }
            undoable(String(localized: "Make Easier to Say")) { speakingPrompts["\(item.slide)"] = text }
            announce(String(localized: "Done"))
            buildPreviewSoon()
        }
    }

    static var promptFailure: String { String(localized: "Apple Intelligence could not reword these prompts.") }
}
