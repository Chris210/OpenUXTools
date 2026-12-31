// SPDX-License-Identifier: GPL-3.0-or-later
// Names for the accessible copy and the files saved beside it. Used by the
// window and by the Make Slides Accessible action.
//
// Foundation only, so it can be tested without a Mac (macos/Tests).

import Foundation

enum CopyNames {
    /// The endings a copy can be saved with (ExportFormat).
    static let endings = ["pptx", "key", "pdf", "odp"]

    /// "Talk.ppt" becomes "Talk-accessible.pptx".
    static func suggested(for original: URL, ending: String = "pptx") -> String {
        original.deletingPathExtension().lastPathComponent + "-accessible." + ending
    }

    /// The folder that copies made together are saved in.
    static let folder = "EverySlide copies"

    /// "Talk.ppt" made for Dyslexia: "Talk-accessible (dyslexic).pptx".
    /// Nil for a copy for anyone, which has no words in brackets.
    static func suggested(for original: URL, profile: String?, ending: String = "pptx") -> String {
        guard let profile else { return suggested(for: original, ending: ending) }
        let words = safeBase(profile, original: nil).filter { $0 != "(" && $0 != ")" }
        return base(suggested(for: original)) + " (" + words + ")." + ending
    }

    private static func slug(_ profile: String) -> String {
        safeBase(profile.lowercased(), original: nil).split { $0.isWhitespace || $0 == "·" }.joined(separator: "-")
    }

    /// Whether a file is a copy that was made earlier, for one of `profiles` or for none by name.
    static func isCopy(_ name: String, profiles: [String] = []) -> Bool {
        // A second copy has " 2". Copies made before the brackets ended in the
        // profile's name, with "-2" for a second profile of that name.
        let slugs = profiles.map { "-" + NSRegularExpression.escapedPattern(for: slug($0)) + "(-[0-9]+)?" }
        return base(name).range(of: "-accessible(" + (slugs + [" \\([^()]*\\)"]).joined(separator: "|") + ")?( [0-9]+)?$", options: .regularExpression) != nil
    }

    /// The file name without the ending of one of the copy's formats.
    static func base(_ name: String) -> String {
        let lower = name.lowercased()
        for ending in endings where lower.hasSuffix("." + ending) {
            return String(name.dropLast(ending.count + 1))
        }
        return name
    }

    /// The name typed for the copy, made safe as a file name: no folder
    /// separators, no leading dot (which would hide the file), never empty.
    static func safeBase(_ typed: String, original: URL?) -> String {
        var base = base(typed)
            .replacingOccurrences(of: "/", with: "-")
            .replacingOccurrences(of: ":", with: "-")
            .trimmingCharacters(in: .whitespacesAndNewlines)
        while base.hasPrefix(".") { base.removeFirst() }
        if base.isEmpty, let original { base = Self.base(suggested(for: original)) }
        return base.isEmpty ? "presentation-accessible" : base
    }

    /// This place, or the next free one: "Talk 2.pptx", "Talk 3.pptx".
    static func unused(_ url: URL) -> URL {
        var candidate = url
        var n = 2
        let base = url.deletingPathExtension().lastPathComponent
        let ext = url.pathExtension
        while FileManager.default.fileExists(atPath: candidate.path) {
            candidate = url.deletingLastPathComponent().appendingPathComponent("\(base) \(n)" + (ext.isEmpty ? "" : "." + ext))
            n += 1
        }
        return candidate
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
}
