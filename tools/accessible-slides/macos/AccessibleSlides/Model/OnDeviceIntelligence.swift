// SPDX-License-Identifier: GPL-3.0-or-later
// On-device suggestions beyond alt text, and language detection.
//
// Apple Intelligence (Foundation Models, macOS 26 and later on Macs that
// support it): slide title suggestions and plain-English versions of long
// sentences. Only the on-device SystemLanguageModel is used, never Private
// Cloud Compute, so slide text never leaves the Mac. Every result is a
// suggestion marked "needs your review"; nothing is applied without a person.
// On other Macs these features stay off and the app's own rules are used.
//
// Natural Language (every supported macOS): detects the language of each
// slide's text, so text with no language tag can be tagged for screen
// readers. Used only when the detection is confident and the slide is not
// mixed; otherwise the slide stays listed for review.

import Foundation
import NaturalLanguage
#if canImport(FoundationModels)
import FoundationModels
#endif

/// Settings for Apple's AI features, kept in UserDefaults.
enum IntelligenceSettings {
    static let useAppleIntelligenceKey = "useAppleIntelligence"
    static let suggestPlainEnglishKey = "suggestPlainEnglish"
    static let allowWritingToolsKey = "allowWritingTools"

    /// On by default: alt text and title suggestions, on this Mac only.
    static var useAppleIntelligence: Bool {
        UserDefaults.standard.object(forKey: useAppleIntelligenceKey) as? Bool ?? true
    }
    /// Off by default.
    static var suggestPlainEnglish: Bool {
        UserDefaults.standard.bool(forKey: suggestPlainEnglishKey)
    }
}

enum OnDeviceIntelligence {
    /// True when this Mac has Apple Intelligence's on-device model ready.
    static var isSupported: Bool {
        #if canImport(FoundationModels)
        if #available(macOS 26.0, *) { return SystemLanguageModel.default.isAvailable }
        #endif
        return false
    }

    /// True when the model is ready and the person has not turned it off.
    static var isOn: Bool { isSupported && IntelligenceSettings.useAppleIntelligence }

    /// A short slide title from the slide's own text, or nil.
    static func suggestTitle(paragraphs: [String]) async -> String? {
        let text = paragraphs.joined(separator: "\n").prefix(1500)
        guard isOn, text.split(separator: " ").count >= 3 else { return nil }
        let reply = await respond(
            instructions: """
                You write titles for presentation slides, so screen-reader users can find \
                each slide. Write in the same language as the slide text. Write one short \
                title of no more than 8 words that says what the slide is about. Use \
                sentence case. Do not add facts that are not in the text. Reply with the \
                title only.
                """,
            prompt: "Slide text:\n\(text)"
        )
        guard var title = reply.flatMap(AltTextSuggester.tidy) else { return nil }
        title = title.trimmingCharacters(in: CharacterSet(charactersIn: ".:"))
        guard !title.isEmpty, title.count <= 90 else { return nil }
        return title
    }

    /// A plainer version of a long paragraph, or nil.
    static func plainEnglish(_ paragraph: String) async -> String? {
        guard isOn, IntelligenceSettings.suggestPlainEnglish else { return nil }
        let reply = await respond(
            instructions: """
                You rewrite text from presentation slides in plain language, for readers \
                with dyslexia and other reading difficulties. Keep the same language as \
                the text and keep every fact. Use short sentences, common words and the \
                active voice. Do not add anything new. Reply with the rewritten text only.
                """,
            prompt: String(paragraph.prefix(1500))
        )
        guard let text = reply.flatMap(AltTextSuggester.tidy), text != paragraph else { return nil }
        return text
    }

    private static func respond(instructions: String, prompt: String) async -> String? {
        #if canImport(FoundationModels)
        if #available(macOS 26.0, *) {
            // SystemLanguageModel is the model on this Mac. Do not change this to
            // PrivateCloudComputeLanguageModel: that sends the text to Apple's servers.
            let model = SystemLanguageModel.default
            guard model.isAvailable else { return nil }
            let session = LanguageModelSession(model: model, instructions: instructions)
            do {
                return try await session.respond(to: prompt).content
            } catch {
                // Guardrails, an unsupported language or a model still
                // downloading: no suggestion, the app's own rules stand.
                return nil
            }
        }
        #endif
        return nil
    }
}

/// A plainer version of a long paragraph, for the person to copy if they want it.
struct PlainEnglishSuggestion: Identifiable, Hashable {
    let id = UUID()
    let slide: Int
    let original: String
    let suggestion: String
}

enum SlideLanguage {
    /// Slides whose text is clearly in one language, as language tags.
    static func hints(for slides: [SlideText]) -> [String: String] {
        var out: [String: String] = [:]
        for slide in slides {
            if let tag = detect(slide.paragraphs.joined(separator: " ")) { out[String(slide.slide)] = tag }
        }
        return out
    }

    /// The language of a piece of text, only when it is clear.
    static func detect(_ text: String) -> String? {
        let letters = text.unicodeScalars.filter { CharacterSet.letters.contains($0) }.count
        guard letters >= 20 else { return nil }
        let recogniser = NLLanguageRecognizer()
        recogniser.processString(text)
        let hypotheses = recogniser.languageHypotheses(withMaximum: 2).sorted { $0.value > $1.value }
        guard let top = hypotheses.first, top.value >= 0.85 else { return nil }
        // A second language with real weight means the slide may be mixed.
        if hypotheses.count > 1, hypotheses[1].value >= 0.1 { return nil }
        guard top.key != .undetermined else { return nil }
        return tag(for: top.key)
    }

    /// A tag PowerPoint understands, such as en-GB or fr-FR. Uses the Mac's
    /// own region when it speaks the same language.
    static func tag(for language: NLLanguage) -> String? {
        // Chinese: the script decides the tag, whatever the Mac's region.
        if language == .simplifiedChinese { return "zh-CN" }
        if language == .traditionalChinese { return "zh-TW" }
        let full = Locale.Language(identifier: language.rawValue)
        guard let code = full.languageCode?.identifier else { return nil }
        if Locale.current.language.languageCode?.identifier == code, let region = Locale.current.region?.identifier {
            return "\(code)-\(region)"
        }
        if let region = full.maximalIdentifier.split(separator: "-").last, region.count == 2, region.uppercased() == region {
            return "\(code)-\(region)"
        }
        return code
    }
}
