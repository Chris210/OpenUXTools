// SPDX-License-Identifier: GPL-3.0-or-later
// Checks that the app counts what is left to check exactly as the engine
// does, with nothing checked, some of it checked, and everything checked.
// Run with macos/Tests/run.sh.

import Foundation

var failures = 0
func check(_ passed: Bool, _ what: String) {
    print(passed ? "ok: \(what)" : "FAILED: \(what)")
    if !passed { failures += 1 }
}
let samples = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
func sample<T: Decodable>(_ type: T.Type, _ name: String) throws -> T {
    try JSONDecoder().decode(type, from: Data(contentsOf: samples.appendingPathComponent("\(name).json")))
}

/// The answers the engine was given for a sample (see engine-samples.mjs).
struct Answers: Decodable {
    var enabled: [String: Bool]?
    var altText: [String: AltTextDecision]
    var titles: [String: TitleDecision]
    var reviewed: [String]
    var excluded: [String]
    var suggestAsComments: Bool?
}

let analysis = try sample(AnalysisResult.self, "analysis")
func list(_ answers: Answers, _ items: [Item]) -> ReviewList {
    ReviewList(images: analysis.images, titles: answers.titles, altText: answers.altText, items: items,
               kept: Set(answers.reviewed), undone: Set(answers.excluded))
}

for name in ["unchecked", "partly", "comments", "checked", "off", "ticked"] {
    let answers = try sample(Answers.self, "\(name)-answers")
    let result = try sample(ApplyResult.self, "\(name)-result")
    let review = list(answers, result.items)
    check(review.total == result.counts.needsReview, "\(name): the app counts \(review.total) left to check, the engine \(result.counts.needsReview)")
    check(result.reportHtml.contains("Still needs your review (\(review.total))"), "\(name): the report shows the same total")
    check(review.missingAltText + review.suggestions + review.otherCount == review.total, "\(name): the parts add up to the total")
    check((1...analysis.slideCount).reduce(0) { $0 + review.count(onSlide: $1) } == review.total, "\(name): the slides add up to the total")
    check(review.isReady == (name == "checked"), "\(name): the copy is \(name == "checked" ? "" : "not ")called ready")
}

// A tick counts before the engine has made the copy again.
var answers = try sample(Answers.self, "unchecked-answers")
let items = try sample(ApplyResult.self, "unchecked-result").items
let before = list(answers, items).total
let title = answers.titles.keys.sorted()[0]
answers.titles[title]!.reviewed = true
check(list(answers, items).total == before - 1, "a ticked title comes off the total at once")
answers.titles[title]!.reviewed = false
check(list(answers, items).total == before, "and goes back on when the tick is taken off")
if let kept = items.first(where: { $0.status == .needsReview && !["alt-text", "slide-titles"].contains($0.checkId) }) {
    answers.reviewed = [kept.id]
    check(list(answers, items).total == before - kept.left, "a change that is kept comes off the total at once")
}
let flagged = items.first { $0.status == .flag && !["alt-text", "slide-titles"].contains($0.checkId) }!
answers.reviewed = [flagged.tick]
check(list(answers, items).total == before - flagged.left, "a thing ticked off comes off the total at once")
answers.reviewed = [flagged.id]
check(list(answers, items).total == before, "but keeping a change does not tick it off once it is taken back")
answers.reviewed = []
// "Checked" with no words is not checked.
let image = analysis.images.first(where: \.needsAltText)!
answers.altText[image.key] = AltTextDecision(text: " ", decorative: false, reviewed: true)
check(list(answers, items).images.contains(image), "a picture ticked with no alt text is still to do")

if failures > 0 { exit(1) }
