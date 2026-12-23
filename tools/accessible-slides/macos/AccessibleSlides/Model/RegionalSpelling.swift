// SPDX-License-Identifier: GPL-3.0-or-later
// The interface follows the Mac's English variant. Interface strings come from
// the String Catalog (en-GB source, with en-US and en-CA where spelling
// differs). The names and descriptions of the checks come from the engine
// (engine/src/catalogue.ts) in UK English. Their translations are in
// Checks.xcstrings, with the engine's own words as the key, so a wording the
// table does not have yet shows in English rather than not at all. What is
// left in English is respelled here for display only when the app runs in US
// or Canadian English. Nothing written into a presentation
// is changed.

import Foundation

enum RegionalSpelling {
    /// The English variant the app is running in, from the bundle's own
    /// localisation choice, so it always matches the String Catalog.
    static let variant: String = Bundle.main.preferredLocalizations.first ?? "en-GB"

    // UK → US. Canadian English keeps -our and -re but uses -ize and -yze.
    private static let us: [(String, String)] = [
        ("colour", "color"), ("behaviour", "behavior"), ("favour", "favor"), ("honour", "honor"),
        ("centre", "center"), ("metre", "meter"), ("grey", "gray"), ("catalogue", "catalog"),
        ("licence", "license"), ("programme", "program"),
        ("labelled", "labeled"), ("labelling", "labeling"), ("modelled", "modeled"), ("cancelled", "canceled"),
    ]
    private static let ize: [(String, String)] = [
        ("analyse", "analyze"), ("summarise", "summarize"), ("emphasise", "emphasize"), ("recognise", "recognize"),
        ("organise", "organize"), ("customise", "customize"), ("prioritise", "prioritize"), ("optimise", "optimize"),
        ("minimise", "minimize"), ("maximise", "maximize"), ("categorise", "categorize"), ("standardise", "standardize"),
        ("visualise", "visualize"), ("realise", "realize"), ("normalise", "normalize"), ("utilise", "utilize"),
    ]

    private static let pairs: [(String, String)] = {
        if variant == "en-US" { return us + ize }
        if variant == "en-CA" { return ize }
        return []
    }()

    static func apply(_ text: String) -> String {
        guard !pairs.isEmpty else { return text }
        var result = text
        for (uk, other) in pairs {
            // Matches the start of a word, so "colours" and "coloured" change too.
            for (from, to) in [(uk, other), (uk.prefix(1).uppercased() + uk.dropFirst(), other.prefix(1).uppercased() + other.dropFirst())] {
                result = result.replacingOccurrences(of: "\\b" + NSRegularExpression.escapedPattern(for: from), with: to, options: .regularExpression)
            }
        }
        return result
    }
}

extension CheckDefinition {
    var displayTitle: String { title.fromCatalogue }
    var displayDescription: String { description.fromCatalogue }
}

extension String {
    /// A check's name or description, or a group's, in the app's language.
    var fromCatalogue: String {
        isEmpty ? "" : Bundle.main.localizedString(forKey: self, value: self, table: "Checks").regionalSpelling
    }

    /// Engine text respelled for the Mac's English variant.
    var regionalSpelling: String { RegionalSpelling.apply(self) }
}
