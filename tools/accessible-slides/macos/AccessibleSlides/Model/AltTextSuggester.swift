// SPDX-License-Identifier: GPL-3.0-or-later
// Suggests alt text, on this Mac only.
//
// On macOS 27 with Apple Intelligence turned on, Apple's on-device language
// model looks at the image and writes a short description. Only the on-device
// SystemLanguageModel is used, never Private Cloud Compute, so the image never
// leaves the Mac. Everywhere else (macOS 14 to 26, or Apple Intelligence off
// or not supported), Apple's Vision framework reads any text in the image and
// names what it may show.
//
// Every suggestion is marked as unreviewed: a person must check that it
// describes what the image is for, not just what is in it.

import AppKit
import Vision
// The image input needs the macOS 27 SDK (Xcode 27, Swift 6.4). Older Xcode
// versions build the app without it and use Vision only.
#if canImport(FoundationModels) && compiler(>=6.4)
import FoundationModels
#endif

enum AltTextSuggester {
    static func suggestion(for image: ImageInfo, data: Data?) async -> String? {
        switch image.kind {
        case "chart":
            if let title = image.chartTitle, !title.isEmpty { return "Chart: \(title)." }
            return nil
        case "video":
            return nil
        default:
            guard let data, let cgImage = cgImage(from: data) else { return nil }
            if let text = await intelligenceDescription(cgImage) { return text }
            return await Task.detached(priority: .userInitiated) { describe(cgImage) }.value
        }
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
        if #available(macOS 27.0, *) { return SystemLanguageModel.default.isAvailable }
        #endif
        return false
    }

    private static func cgImage(from data: Data) -> CGImage? {
        NSImage(data: data)?.cgImage(forProposedRect: nil, context: nil, hints: nil)
    }

    // MARK: Apple Intelligence (on-device only)

    private static func intelligenceDescription(_ cgImage: CGImage) async -> String? {
        #if canImport(FoundationModels) && compiler(>=6.4)
        if #available(macOS 27.0, *) {
            // SystemLanguageModel is the model on this Mac. Do not change this to
            // PrivateCloudComputeLanguageModel: that sends the image to Apple's servers.
            let model = SystemLanguageModel.default
            guard model.isAvailable else { return nil }
            let session = LanguageModelSession(model: model, instructions: """
                You write alternative text for images in presentation slides, for people \
                who use screen readers. Write in UK English. Write one or two plain \
                sentences, no more than 150 characters in all. Say what the image shows \
                and anything a viewer needs from it. If the image contains words that \
                matter, include them. Do not start with "Image of" or "Picture of". Do not \
                guess names of people, or anything you cannot see. Reply with the alt \
                text only.
                """)
            do {
                let response = try await session.respond {
                    "Write alt text for this image from a slide."
                    Attachment(cgImage)
                }
                return tidy(response.content)
            } catch {
                // Guardrails, an unsupported image or a model that is still
                // downloading: fall back to Vision.
                return nil
            }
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
        let quotes: Set<Character> = ["\"", "“", "”", "'", "‘", "’"]
        while let first = text.first, quotes.contains(first) { text.removeFirst() }
        while let last = text.last, quotes.contains(last) { text.removeLast() }
        text = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return nil }
        if text.count > 250 { text = String(text.prefix(249)) + "…" }
        return text
    }

    // MARK: Vision (every supported macOS)

    private static func describe(_ cgImage: CGImage) -> String? {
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
