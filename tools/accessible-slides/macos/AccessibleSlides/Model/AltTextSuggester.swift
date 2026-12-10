// SPDX-License-Identifier: GPL-3.0-or-later
// Suggests alt text with Apple's Vision framework, on this Mac only.
// Suggestions are deliberately modest ("may show …") and are always marked
// as unreviewed: a person must check that they describe what the image is
// for, not just what is in it.

import AppKit
import ImageIO
import Vision

enum AltTextSuggester {
    static func suggestion(for image: ImageInfo, data: Data?) async -> String? {
        switch image.kind {
        case "chart":
            if let title = image.chartTitle, !title.isEmpty { return "Chart: \(title)." }
            return nil
        case "video":
            return nil
        default:
            guard let data else { return nil }
            return await Task.detached(priority: .userInitiated) { describe(data) }.value
        }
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

    private static func describe(_ data: Data) -> String? {
        guard let cgImage = cgImage(from: data) else { return nil }
        let handler = VNImageRequestHandler(cgImage: cgImage)

        // Each request runs on its own, so one that fails (for example when
        // text recognition or classification is unavailable on this Mac) does
        // not lose the other. Earlier both ran together and one failure meant
        // no suggestion at all.
        let text = VNRecognizeTextRequest()
        text.recognitionLevel = .accurate
        text.usesLanguageCorrection = true
        try? handler.perform([text])
        let words = (text.results ?? [])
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
