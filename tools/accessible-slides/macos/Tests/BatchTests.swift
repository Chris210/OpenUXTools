// SPDX-License-Identifier: GPL-3.0-or-later
// Tests for Batch.swift. Run with macos/Tests/run.sh.

import Foundation

func check(_ passed: Bool, _ what: String) {
    print(passed ? "ok: \(what)" : "FAILED: \(what)")
    if !passed { exit(1) }
}
struct Broken: LocalizedError { var errorDescription: String? { "broken" } }

let root = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
let samples = URL(fileURLWithPath: CommandLine.arguments[2], isDirectory: true)
let catalogue = try JSONDecoder().decode(Catalogue.self, from: Data(contentsOf: samples.appendingPathComponent("catalogue.json")))
let course = root.appendingPathComponent("Course")
try FileManager.default.createDirectory(at: course.appendingPathComponent("Week 1"), withIntermediateDirectories: true)
for path in ["A.pptx", "Bad.pptx", "Week 1/C.pptx", "D.ppt"] { try Data().write(to: course.appendingPathComponent(path)) }

func profile(_ choice: ProfileChoice, _ name: String) -> CopyProfile {
    CopyProfile(choices: [choice], name: name, catalogue: catalogue, enabled: [:], settings: .defaults, answer: nil)
}
let dyslexia = profile(.preset("dyslexia-university"), "Dyslexia"), own = profile(.saved(UUID()), "dyslexia"), autism = profile(.preset("autism"), "Autism")

var reads: [String] = []
var isMended = false
var onCopy: () -> Void = {}
@MainActor func makeBatch(libreOffice: Bool = true) -> Batch {
    Batch(canOpen: { $0 != .convertWithLibreOffice || libreOffice }) { url, _, _ in
        reads.append(url.lastPathComponent)
        if url.lastPathComponent == "Bad.pptx", !isMended { throw Broken() }
        return { copy, folder in
            onCopy()
            try Task.checkCancellation()
            let file = folder.appendingPathComponent(CopyNames.suggested(for: url, profile: copy.label))
            try Data().write(to: file)
            return (file, 3, nil)
        }
    }
}
@MainActor func saved(_ batch: Batch) -> Set<String> {
    let all = FileManager.default.enumerator(atPath: batch.folder!.path)!.compactMap { $0 as? String }
    return Set(all.filter { $0.hasSuffix(".pptx") })
}

let batch = makeBatch(libreOffice: false)
await batch.look(in: [course]).value
check(batch.types.map(\.type) == ["pptx", "ppt"] && batch.files.count == 3, "a kind of file that cannot be opened is shown, not used")
batch.start(for: [dyslexia, own, autism])
await batch.work?.value
check(reads == ["A.pptx", "Bad.pptx", "C.pptx"], "each presentation is read once for all its copies")
check(saved(batch) == ["Dyslexia/A-accessible (Dyslexia).pptx", "dyslexia 2/A-accessible (dyslexia 2).pptx", "Autism/A-accessible (Autism).pptx",
                       "Dyslexia/Week 1/C-accessible (Dyslexia).pptx", "dyslexia 2/Week 1/C-accessible (dyslexia 2).pptx", "Autism/Week 1/C-accessible (Autism).pptx"],
      "a folder for each profile, with the original folders inside: \(saved(batch).sorted())")
check(batch.stage == .finished && batch.savedCount == 6 && batch.failedCount == 3, "one that fails does not stop the rest")
check(batch.progress.fraction == 1, "the bar ends full, also when one fails")
check(batch.items.map(\.problems) == [[], ["broken"], []], "a reason is given once")

isMended = true
reads = []
batch.tryAgain()
await batch.work?.value
check(reads == ["Bad.pptx"] && batch.savedCount == 9 && batch.failedCount == 0, "Try Again makes only the copies that failed")

let second = makeBatch()
await second.look(in: [course]).value
second.typesLeftOut = ["pptx"]
check(second.files.map(\.type) == ["ppt"], "a kind of file can be left out")
second.typesLeftOut = []
onCopy = { second.cancel() }
second.start(for: [dyslexia, autism])
await second.work?.value
check(second.folder?.lastPathComponent == "EverySlide copies 2", "an earlier folder of copies is never added to")
check(second.stage == .finished && second.savedCount == 0 && second.failedCount == 0, "Cancel stops the rest, and is not a failure")
check(!FileManager.default.fileExists(atPath: second.folder!.path), "an empty folder of copies is removed")

onCopy = {}
let third = makeBatch()
await third.look(in: [course]).value
third.asksAtEnd = true
third.start(for: [autism, dyslexia])
await third.work?.value
let waiting = third.folder!
check(third.needsPlace && !waiting.path.hasPrefix(course.path), "copies wait in a temporary folder until a place is chosen")
do { try await third.save(in: root.appendingPathComponent("Missing")); check(false, "a place that is not there fails") } catch {}
check(third.needsPlace && saved(third).count == 8, "copies that could not be put in place are kept")
try await third.save(in: course)
check(!third.needsPlace && third.folder!.path.hasPrefix(course.path) && saved(third).count == 8, "the copies go where a person chose")
let files = Set(third.allCopies.compactMap(\.file))
check(files.count == 8 && files.allSatisfy { FileManager.default.fileExists(atPath: $0.path) }, "each copy knows where its own file went, so Open finds it")
check(!FileManager.default.fileExists(atPath: waiting.path), "nothing is left in the temporary folder")
