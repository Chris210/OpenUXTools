// SPDX-License-Identifier: GPL-3.0-or-later
// Rewords speaking prompts so they are easier to say (see engine/src/speaking-prompts.ts).
//
// Foundation only, so it can be tested without a Mac (macos/Tests).

import Foundation

enum SpeakingPrompts {
    /// The prompts with each description reworded, or nil when none was. Only
    /// the words after "Describe the picture: " change. A new wording that
    /// drops or adds a number is not used, as it no longer says the same.
    static func reworded(_ prompts: String, with reword: (String) async -> String?) async -> String? {
        var lines = prompts.components(separatedBy: "\n")
        for (index, line) in lines.enumerated() {
            guard let colon = line.range(of: ": ") else { continue }
            let words = String(line[colon.upperBound...])
            guard let new = await reword(words).map(DocumentReading.clean), !new.isEmpty, numbers(in: new) == numbers(in: words) else { continue }
            lines[index] = line[..<colon.upperBound] + new
        }
        let text = lines.joined(separator: "\n")
        return text == prompts ? nil : text
    }

    private static func numbers(in text: String) -> [Substring] {
        text.split { !$0.isNumber }.sorted()
    }
}
