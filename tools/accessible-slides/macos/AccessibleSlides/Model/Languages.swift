// SPDX-License-Identifier: GPL-3.0-or-later
// Languages a presentation can be marked as. This is the language screen
// readers use to pronounce the slides, not the language of the app itself.

import AppKit

struct PresentationLanguage: Identifiable, Hashable {
    let tag: String // BCP 47 with a region, as PowerPoint expects (e.g. zh-TW)
    let name: String // In the person's own interface language
    var id: String { tag }
}

enum PresentationLanguages {
    /// Welsh and Irish are not macOS system languages but matter for UK and
    /// Irish universities, so they are always offered.
    private static let extras = ["cy-GB", "ga-IE"]

    /// Every language macOS itself is translated into, read from AppKit's own
    /// translations so the list stays current with each macOS release.
    static func all(including current: String) -> [PresentationLanguage] {
        let system = Bundle(for: NSApplication.self).localizations.filter { $0 != "Base" }
        var seen = Set<String>()
        var result: [PresentationLanguage] = []
        for identifier in system + extras + [current] {
            let tag = bcp47(identifier)
            guard !tag.isEmpty, seen.insert(tag).inserted else { continue }
            let name = Locale.current.localizedString(forIdentifier: identifier.replacingOccurrences(of: "_", with: "-")) ?? tag
            result.append(PresentationLanguage(tag: tag, name: name))
        }
        return result.sorted { $0.name.localizedStandardCompare($1.name) == .orderedAscending }
    }

    /// Turns a macOS localisation name (fr, en_GB, zh-Hant, es_419) into a
    /// language-region tag (fr-FR, en-GB, zh-TW, es-419).
    static func bcp47(_ identifier: String) -> String {
        let language = Locale.Language(identifier: identifier.replacingOccurrences(of: "_", with: "-"))
        guard let code = language.languageCode?.identifier else { return "" }
        if let region = language.region?.identifier { return "\(code)-\(region)" }
        let likely = Locale.Language(identifier: language.maximalIdentifier)
        if let region = likely.region?.identifier { return "\(code)-\(region)" }
        return code
    }
}
