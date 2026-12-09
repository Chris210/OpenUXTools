// SPDX-License-Identifier: GPL-3.0-or-later
// Suggests alt text with Apple's Vision framework, on this Mac only.
// Suggestions are deliberately modest ("may show …") and are always marked
// as unreviewed: a person must check that they describe what the image is
// for, not just what is in it.

import AppKit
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

    private static func describe(_ data: Data) -> String? {
        guard let image = NSImage(data: data),
              let cgImage = image.cgImage(forProposedRect: nil, context: nil, hints: nil)
        else { return nil }

        let classify = VNClassifyImageRequest()
        let text = VNRecognizeTextRequest()
        text.recognitionLevel = .accurate
        text.usesLanguageCorrection = true

        do {
            try VNImageRequestHandler(cgImage: cgImage).perform([classify, text])
        } catch {
            return nil
        }

        let words = (text.results ?? [])
            .compactMap { $0.topCandidates(1).first?.string }
            .joined(separator: " ")
            .trimmingCharacters(in: .whitespacesAndNewlines)
        if words.split(separator: " ").count >= 3 {
            let short = words.count > 160 ? String(words.prefix(160)) + "…" : words
            return "Image with the text: “\(short)”"
        }

        let labels = (classify.results ?? [])
            .filter { $0.confidence >= 0.3 }
            .prefix(3)
            .map { $0.identifier.replacingOccurrences(of: "_", with: " ") }
        guard !labels.isEmpty else { return nil }
        return "Image that may show " + ListFormatter.localizedString(byJoining: labels) + "."
    }
}
