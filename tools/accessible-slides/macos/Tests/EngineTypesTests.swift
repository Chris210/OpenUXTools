// SPDX-License-Identifier: GPL-3.0-or-later
// Compares EngineTypes.swift with what the engine really sends and accepts.
// Each answer is read into the Swift types and written out again; anything
// lost or changed on the way is a difference between the two.
// Run with macos/Tests/run.sh.

import Foundation

var failures = 0
func check(_ passed: Bool, _ what: String) {
    print(passed ? "ok: \(what)" : "FAILED: \(what)")
    if !passed { failures += 1 }
}
let samples = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
func sample(_ name: String) throws -> Data { try Data(contentsOf: samples.appendingPathComponent("\(name).json")) }

/// Sent by the engine but not used by the app, on purpose.
let notUsed: Set<String> = [
    "checks", // the checks at AA, also sent under levels
    "levels.A.level", "levels.AA.level", "levels.AAA.level", // used inside the engine; the app asks for the checks of a level
]

/// Where two JSON values differ, as paths such as "items.detail".
func differences(_ engine: Any, _ swift: Any?, at path: String = "") -> Set<String> {
    if notUsed.contains(path) { return [] }
    if let engine = engine as? [String: Any] {
        guard let swift = swift as? [String: Any] else { return [path] }
        return Set(engine.keys).union(swift.keys).reduce(into: []) { found, key in
            // Objects keyed by level, slide or check id are not fields, but
            // naming the key does no harm.
            let place = path.isEmpty ? key : "\(path).\(key)"
            if let value = engine[key] { found.formUnion(differences(value, swift[key], at: place)) } else { found.insert(place + " (not sent by the engine)") }
        }
    }
    if let engine = engine as? [Any] {
        guard let swift = swift as? [Any], swift.count == engine.count else { return [path] }
        // Sets come back in any order.
        if let a = engine as? [String], let b = swift as? [String] { return a.sorted() == b.sorted() ? [] : [path] }
        return zip(engine, swift).reduce(into: []) { $0.formUnion(differences($1.0, $1.1, at: path)) }
    }
    guard let a = engine as? NSObject, let b = swift as? NSObject, a == b else { return engine is NSNull && swift == nil ? [] : [path] }
    return []
}

func compare<T: Codable>(_ type: T.Type, with name: String) throws -> T {
    let data = try sample(name)
    let value = try JSONDecoder().decode(T.self, from: data)
    let found = differences(try JSONSerialization.jsonObject(with: data), try JSONSerialization.jsonObject(with: JSONEncoder().encode(value)))
    check(found.isEmpty, "\(T.self) has everything the engine sends" + (found.isEmpty ? "" : ". Different: \(found.sorted().joined(separator: ", "))"))
    return value
}

let catalogue = try compare(Catalogue.self, with: "catalogue")
check(WCAGLevel.allCases.allSatisfy { !catalogue.checks(at: $0).isEmpty }, "every WCAG level has checks")
check(!catalogue.presets.isEmpty && !catalogue.groups.isEmpty && !catalogue.sources.isEmpty, "the catalogue has presets, groups and sources")
check(Set(catalogue.ieltsLimits.map(\.id)) == IELTSLimit.ids, "the IELTS limits are the ones a profile file may name")
check(catalogue.settings == EngineSettings.defaults, "the default settings are the same in both")

let analysis = try compare(AnalysisResult.self, with: "analysis")
check(!analysis.items.isEmpty && !analysis.images.isEmpty && !analysis.titles.isEmpty, "the test deck has items, images and titles to compare")
check(try compare(CaptionCheck.self, with: "captions").problem == 4, "a caption line with no time is found")
let result = try compare(ApplyResult.self, with: "result")
check(!result.fileData.isEmpty && result.counts.changesApplied > 0, "the test deck was changed")

// What the app sends: every option, with every field filled in.
let options = RunOptions(enabled: ["a": true], settings: .defaults, excluded: ["a"], reviewed: ["a"],
                         altText: ["a": AltTextDecision(text: "a", decorative: false, reviewed: false)],
                         titles: ["1": TitleDecision(text: "a", reviewed: false)], commentDate: RunOptions.commentDate(Date(timeIntervalSince1970: 0)),
                         languageHints: ["1": "en"], pictureText: ["a": "a"], suggestAsComments: true, readingOrder: ["1": ["a"]], readingSkipped: ["1": ["b"]], listed: ["a"], newWording: ["1": ["a": "b"]],
                         captions: ["a": CaptionDecision(text: "a", lang: "en", reviewed: false)],
                         pictureColours: ["a": PictureColours(width: 1, height: 1, rgba: Data([0, 0, 0, 255]))], offers: ["a"], headings: ["a": "a"], speakingPrompts: ["1": "a"])
let squares = try JSONSerialization.jsonObject(with: JSONEncoder().encode(options.pictureColours)) as? [String: [String: Any]]
check(squares?["a"]?["rgba"] as? String == "AAAA/w==", "picture colours are sent as base64 text")
let sent = try JSONSerialization.jsonObject(with: JSONEncoder().encode(options)) as! [String: Any]
let accepted = try JSONDecoder().decode([String].self, from: sample("options"))
check(Set(sent.keys) == Set(accepted), "the options the app sends are the ones the engine reads: \(Set(sent.keys).symmetricDifference(accepted).sorted())")
let date = options.commentDate ?? ""
check(date.range(of: #"^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}$"#, options: .regularExpression) != nil, "comment dates have PowerPoint's form")

struct Refusal: Decodable { let ok: Bool; let error: EngineError }
let refusal = try JSONDecoder().decode(Refusal.self, from: sample("error"))
check(!refusal.ok && !refusal.error.code.isEmpty && !refusal.error.message.isEmpty, "the engine's errors can be read")

if failures > 0 { exit(1) }
