// SPDX-License-Identifier: GPL-3.0-or-later
// Languages offered in Settings. Both lists come from the languages this
// app's interface is translated into (its String Catalog), so a language
// appears only once the app itself can be shown in it.

import AppKit

struct PresentationLanguage: Identifiable, Hashable {
    let tag: String // BCP 47 with a region, as PowerPoint expects (e.g. zh-TW)
    let name: String
    var id: String { tag }
}

enum InterfaceLanguages {
    /// Localisation codes the app ships (en-GB, cy, de, zh-Hans…).
    static var codes: [String] {
        var result = Bundle.main.localizations.filter { $0 != "Base" }
        if let development = Bundle.main.developmentLocalization, !result.contains(development) {
            result.insert(development, at: 0)
        }
        return result
    }

    /// Each interface language named in that language (Cymraeg, Deutsch),
    /// as language menus usually do, so people can find their own.
    static func all() -> [PresentationLanguage] {
        codes.map { code in
            let locale = Locale(identifier: code)
            let name = locale.localizedString(forIdentifier: code) ?? code
            return PresentationLanguage(tag: code, name: name.prefix(1).uppercased(with: locale) + name.dropFirst())
        }
        .sorted { $0.name.localizedStandardCompare($1.name) == .orderedAscending }
    }

    /// The language chosen in Settings, or "" to follow the Mac. Only this
    /// app's own preferences are read, never the Mac-wide list.
    static var chosen: String {
        guard let id = Bundle.main.bundleIdentifier,
              let list = UserDefaults.standard.persistentDomain(forName: id)?["AppleLanguages"] as? [String],
              let first = list.first, codes.contains(first) else { return "" }
        return first
    }

    /// macOS reads this when the app starts (the same setting as System
    /// Settings › General › Language & Region › Applications).
    static func choose(_ code: String) {
        if code.isEmpty {
            UserDefaults.standard.removeObject(forKey: "AppleLanguages")
        } else {
            UserDefaults.standard.set([code], forKey: "AppleLanguages")
        }
    }

    /// Opens a fresh copy of the app, then quits this one.
    @MainActor static func restart() {
        let configuration = NSWorkspace.OpenConfiguration()
        configuration.createsNewApplicationInstance = true
        NSWorkspace.shared.openApplication(at: Bundle.main.bundleURL, configuration: configuration) { _, error in
            if error == nil { DispatchQueue.main.async { NSApp.terminate(nil) } }
        }
    }
}

enum PresentationLanguages {
    /// One language-region tag for each interface language (en-GB, cy-GB,
    /// de-DE, zh-CN…). This is what screen readers use to pronounce text.
    static func all() -> [PresentationLanguage] {
        var seen = Set<String>()
        var result: [PresentationLanguage] = []
        for code in InterfaceLanguages.codes {
            let tag = bcp47(code)
            guard !tag.isEmpty, seen.insert(tag).inserted else { continue }
            let name = Locale.current.localizedString(forIdentifier: tag) ?? tag
            result.append(PresentationLanguage(tag: tag, name: name))
        }
        return result.sorted { $0.name.localizedStandardCompare($1.name) == .orderedAscending }
    }

    /// A saved choice the app no longer offers falls back to UK English.
    static func supported(_ tag: String) -> String {
        all().contains { $0.tag == tag } ? tag : EngineSettings.defaults.language
    }

    /// Turns a localisation name (fr, en_GB, zh-Hant, es_419) into a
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
