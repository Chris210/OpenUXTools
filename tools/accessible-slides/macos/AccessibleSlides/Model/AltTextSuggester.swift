// SPDX-License-Identifier: GPL-3.0-or-later
// Suggests alt text, on this Mac only.
//
// On macOS 27 with Apple Intelligence turned on, Apple's on-device language
// model looks at the image and writes a short description, filling in the
// GeneratedAltText type (guided generation, see OnDeviceIntelligence.swift). Only the on-device
// SystemLanguageModel is used, never Private Cloud Compute, so the image never
// leaves the Mac. Everywhere else (macOS 14 to 26, or Apple Intelligence off
// or not supported), Apple's Vision framework reads any text in the image and
// names what it may show.
//
// On macOS 26 and later, Vision's document recognition (DocumentReader) first
// reads the picture's title, paragraphs and tables. That makes better drafts
// for screenshots and pictures of tables, and on macOS 27 the words it reads
// are given to Apple Intelligence too. Vision also runs only on this Mac.
//
// Every suggestion is marked as unreviewed: a person must check that it
// describes what the image is for, not just what is in it.

import AppKit
import ImageIO
import Vision
// The image input needs the macOS 27 SDK (Xcode 27, Swift 6.4). Older Xcode
// versions build the app without it and use Vision only.
#if canImport(FoundationModels) && compiler(>=6.4)
import FoundationModels
#endif

enum AltTextSuggester {
    /// `context` is the slide the image is on: its language decides the
    /// language of Apple Intelligence's alt text, and its title and text are
    /// shown to the model only when the person has turned that on.
    static func suggestion(for image: ImageInfo, data: Data?, context: SlideContext? = nil) async -> String? {
        switch image.kind {
        case "chart":
            if let title = image.chartTitle, !title.isEmpty { return "Chart: \(title)." }
            return nil
        case "video":
            return nil
        default:
            guard let data, let cgImage = cgImage(from: data) else { return nil }
            // Title, paragraphs and tables, on macOS 26 and later; nil before.
            let document = await DocumentReader.read(cgImage)
            if let text = await intelligenceDescription(cgImage, context: context, document: document) { return text }
            return await Task.detached(priority: .userInitiated) { describe(cgImage, document: document) }.value
        }
    }

    /// The words in each of the deck's pictures, by package path, for the
    /// pictures of text check. Fast recognition is enough to count words.
    /// shortcut: fast recognition reads the Latin alphabet only; use accurate recognition for other scripts, at several times the wait.
    static func textInPictures(_ file: Data, images: [ImageInfo]) async -> [String: String] {
        var paths = Set(images.filter { $0.kind == "picture" && !$0.decorative }.compactMap(\.mediaPath))
        guard !paths.isEmpty else { return [:] }
        let pictures = await Engine.shared.pictures(file, paths: Array(paths))
        return await withTaskGroup(of: (String, String).self) { group in
            func addNext() {
                guard !Task.isCancelled, let path = paths.popFirst() else { return }
                group.addTask(priority: .userInitiated) { (path, autoreleasepool { words(in: pictures.data(path)) }) }
            }
            // A few at a time: each holds a decoded picture in memory.
            for _ in 0..<4 { addNext() }
            var found: [String: String] = [:]
            for await (path, words) in group {
                if !words.isEmpty { found[path] = words }
                addNext()
            }
            return found
        }
    }

    private static func words(in data: Data?) -> String {
        guard let data, let image = Thumbnail.reduced(data, longestSide: 1600), image.width >= 80, image.height >= 20 else { return "" }
        let request = VNRecognizeTextRequest()
        request.recognitionLevel = .fast
        request.usesLanguageCorrection = false
        try? VNImageRequestHandler(cgImage: image).perform([request])
        return (request.results ?? [])
            .compactMap { $0.topCandidates(1).first }
            .filter { $0.confidence >= 0.5 }
            .map(\.string)
            .joined(separator: " ")
    }

    /// True for a suggestion that only lists what the picture may contain,
    /// with no words read from it. These can mislead a screen-reader user, so
    /// they are never saved without a person checking them.
    static func isLabelGuess(_ text: String) -> Bool {
        text.hasPrefix("Image that may show") && !text.contains("with the text")
    }

    /// True when suggestions can come from Apple Intelligence on this Mac.
    static var usesAppleIntelligence: Bool {
        #if canImport(FoundationModels) && compiler(>=6.4)
        if #available(macOS 27.0, *) { return SystemLanguageModel.default.isAvailable && IntelligenceSettings.useAppleIntelligence }
        #endif
        return false
    }

    /// "a, b and c". The suggestion is written in English, so the list is too,
    /// whatever language the Mac uses (ListFormatter would follow the Mac).
    private static func englishList(_ items: [String]) -> String {
        guard items.count > 1 else { return items.first ?? "" }
        return items.dropLast().joined(separator: ", ") + " and " + items.last!
    }

    /// Decodes the picture with Image I/O first, which reads more formats
    /// than NSImage alone (TIFF, HEIC, WebP and others), then with NSImage.
    private static func cgImage(from data: Data) -> CGImage? {
        if let source = CGImageSourceCreateWithData(data as CFData, nil),
           CGImageSourceGetCount(source) > 0,
           let image = CGImageSourceCreateImageAtIndex(source, 0, nil) {
            return image
        }
        return NSImage(data: data)?.cgImage(forProposedRect: nil, context: nil, hints: nil)
    }

    // MARK: Apple Intelligence (on-device only)

    private static func intelligenceDescription(_ cgImage: CGImage, context: SlideContext?, document: ReadDocument?) async -> String? {
        #if canImport(FoundationModels) && compiler(>=6.4)
        if #available(macOS 27.0, *) {
            // SystemLanguageModel is the model on this Mac. Do not change this to
            // PrivateCloudComputeLanguageModel: that sends the image to Apple's servers.
            let model = SystemLanguageModel.default
            guard model.isAvailable, IntelligenceSettings.useAppleIntelligence else { return nil }
            // Write in the slide's language. When it is unclear, or the model
            // cannot write it, Vision's draft is used instead, for review.
            guard let language = OnDeviceIntelligence.writingLanguage(context?.language) else { return nil }
            // The slide's title and text, only when the person has allowed it.
            var slide = ""
            if IntelligenceSettings.readSlideText, let context {
                let text = context.paragraphs.joined(separator: "\n")
                if !context.title.isEmpty { slide += "Slide title: \(context.title.prefix(200))\n" }
                if !text.isEmpty { slide += "Text on the slide:\n\(text.prefix(1200))\n" }
            }
            // Words Vision read in the image itself. These come from the image,
            // not the slide, so they are always given, read on this Mac.
            if let read = document.flatMap({ DocumentReading.promptSummary($0) }) {
                slide += "Text read in the image (it may contain mistakes):\n\(read)\n"
            }
            let instructions = """
                You write alternative text for images in presentation slides, for people \
                who use screen readers. Write in \(language). Do not guess names of people, \
                or anything you cannot see. If you are given the slide's title and text, use \
                them only to understand what the image is for, and do not repeat them. If \
                you are given text read in the image, use it to get its words right; for a \
                table, say what it compares rather than reading out every cell. \
                \(OnDeviceIntelligence.untrustedTextRule)
                """
            let ask = "Write alt text for this image from this slide."
            // With the slide's text first; if that is too long for the model's
            // context window together with the image, once more with the image
            // alone, so a wordy slide still gets a suggestion.
            let attempts = slide.isEmpty ? ["Write alt text for this image from a slide."] : ["\(slide)\n\(ask)", ask]
            for request in attempts {
                // A new session for each image: one image's description never
                // colours the next, and each request starts with an empty context.
                let session = LanguageModelSession(model: model, instructions: instructions)
                do {
                    let response = try await session.respond(
                        generating: GeneratedAltText.self,
                        options: OnDeviceIntelligence.steadyOptions
                    ) {
                        request
                        Attachment(cgImage)
                    }
                    return tidy(response.content.altText)
                } catch let error as LanguageModelSession.GenerationError {
                    if case .exceededContextWindowSize = error { continue }
                    // Guardrails, an unsupported language or a model that is
                    // still downloading: fall back to Vision.
                    return nil
                } catch {
                    // Anything else, such as an unsupported image: fall back to Vision.
                    return nil
                }
            }
            return nil
        }
        #endif
        return nil
    }

    /// Removes quotation marks and labels the model sometimes adds, and caps the length.
    static func tidy(_ raw: String) -> String? {
        var text = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        for prefix in ["Alt text:", "Alt-text:", "Alternative text:"] where text.lowercased().hasPrefix(prefix.lowercased()) {
            text = String(text.dropFirst(prefix.count)).trimmingCharacters(in: .whitespaces)
        }
        text = DocumentReading.withoutSurroundingQuotes(text).trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return nil }
        if text.count > 250 { text = String(text.prefix(249)) + "…" }
        return text
    }

    // MARK: Vision (every supported macOS)

    /// A first draft of alt text for a picture of a chart, from the words
    /// Vision reads in it: the title (largest text near the top), the labels
    /// along the bottom, and the range of numbers up the left side. Nil when
    /// the picture does not look like a chart. Like every suggestion, it is
    /// marked for review: Vision cannot tell what the chart means.
    static func chartDescription(_ observations: [VNRecognizedTextObservation]) -> String? {
        struct Word { let text: String; let box: CGRect }
        let words = observations.compactMap { o in o.topCandidates(1).first.map { Word(text: $0.string.trimmingCharacters(in: .whitespaces), box: o.boundingBox) } }
            .filter { !$0.text.isEmpty }
        func number(_ s: String) -> Double? {
            let cleaned = s.replacingOccurrences(of: ",", with: "").trimmingCharacters(in: CharacterSet(charactersIn: "%£$€ "))
            // "inf" and "nan" are numbers to Double, but not on a chart.
            return Double(cleaned).flatMap { $0.isFinite ? $0 : nil }
        }
        let numbers = words.filter { number($0.text) != nil }
        let labels = words.filter { number($0.text) == nil }
        // Charts have several numbers (axis values) and a few short labels.
        guard numbers.count >= 3, labels.count >= 2, words.count <= 60 else { return nil }
        // Vision's boxes run from 0 to 1, with y measured up from the bottom.
        let axis = numbers.filter { $0.box.midX < 0.25 }.compactMap { number($0.text) }
        let bottom = labels.filter { $0.box.midY < 0.25 && $0.text.count <= 24 }.sorted { $0.box.minX < $1.box.minX }
        let top = labels.filter { $0.box.midY > 0.75 }.max { $0.box.height < $1.box.height }
        guard axis.count >= 3 || bottom.count >= 2 else { return nil }
        var parts: [String] = []
        if let top { parts.append("Chart titled “\(top.text)”") } else { parts.append("Chart") }
        if bottom.count >= 2 {
            // The draft is in English, so the list is too ("a, b and c"),
            // whatever language the Mac uses.
            let names = bottom.prefix(8).map(\.text)
            parts.append("showing " + names.dropLast().joined(separator: ", ") + " and " + names.last!)
        }
        if axis.count >= 3, let low = axis.min(), let high = axis.max(), low < high {
            let format: (Double) -> String = { Int(exactly: $0).map(String.init) ?? String($0) }
            parts.append("with values from \(format(low)) to \(format(high))")
        }
        return parts.joined(separator: ", ") + "."
    }

    /// `document` is what Vision's document recognition read (macOS 26 and
    /// later), or nil. A table comes first, because its numbers would
    /// otherwise look like a chart's axis; then the chart draft; then the
    /// picture's title and text in reading order; then the older text and
    /// classification requests.
    private static func describe(_ cgImage: CGImage, document: ReadDocument? = nil) -> String? {
        if let document, let table = DocumentReading.tableDescription(document) { return table }
        let handler = VNImageRequestHandler(cgImage: cgImage)

        // Each request runs on its own, so one that fails (for example when
        // text recognition or classification is unavailable on this Mac) does
        // not lose the other.
        let text = VNRecognizeTextRequest()
        text.recognitionLevel = .accurate
        text.usesLanguageCorrection = true
        try? handler.perform([text])
        let observations = text.results ?? []
        if let chart = chartDescription(observations) { return chart }
        if let document, let text = DocumentReading.textDescription(document) { return text }
        let words = observations
            .compactMap { $0.topCandidates(1).first }
            .filter { $0.confidence >= 0.5 }
            .map(\.string)
            .joined(separator: " ")
            .trimmingCharacters(in: .whitespacesAndNewlines)
        let wordCount = words.split(whereSeparator: \.isWhitespace).count
        let quoted = words.count > 160 ? String(words.prefix(160)) + "…" : words
        if wordCount >= 3 { return "Image with the text: “\(quoted)”" }

        let classify = VNClassifyImageRequest()
        try? handler.perform([classify])
        // Results are not promised in order, so the most likely come first here.
        let labels = (classify.results ?? [])
            .filter { $0.confidence >= 0.2 }
            .sorted { $0.confidence > $1.confidence }
            .prefix(3)
            .map { $0.identifier.replacingOccurrences(of: "_", with: " ") }

        // Logos and icons often hold one or two words (a brand name), which
        // are worth keeping even when the picture itself is not recognised.
        switch (labels.isEmpty, wordCount == 0) {
        case (false, true):
            return "Image that may show " + englishList(labels) + "."
        case (false, false):
            return "Image that may show " + englishList(labels) + ", with the text “\(quoted)”."
        case (true, false):
            return "Image with the text: “\(quoted)”"
        case (true, true):
            return nil
        }
    }
}
