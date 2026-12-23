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
    static let readSlideTextKey = "appleIntelligenceReadsSlideText"

    /// Off by default (opt-in): alt text and title suggestions, on this Mac only.
    static var useAppleIntelligence: Bool {
        UserDefaults.standard.object(forKey: useAppleIntelligenceKey) as? Bool ?? false
    }
    /// Off by default.
    static var suggestPlainEnglish: Bool {
        UserDefaults.standard.bool(forKey: suggestPlainEnglishKey)
    }
    /// On by default: lets the on-device model read a slide's title and text
    /// when it writes alt text for an image on that slide, so it can say what
    /// the image is for, in the slide's language. Nothing leaves the Mac.
    static var readSlideText: Bool {
        UserDefaults.standard.object(forKey: readSlideTextKey) as? Bool ?? true
    }
}

/// What Apple Intelligence may know about the slide an image or title is on.
struct SlideContext: Sendable {
    /// The language to write in, as a tag such as cy-GB, or nil when unclear.
    var language: String?
    var title: String = ""
    var paragraphs: [String] = []

    /// The context for each slide: the language from the slide's own text
    /// where Natural Language is sure of it, then the deck's language tags.
    static func all(_ slides: [SlideText], hints: [String: String]) -> [Int: SlideContext] {
        var out: [Int: SlideContext] = [:]
        for slide in slides {
            let tagged = (slide.lang ?? "").isEmpty ? nil : slide.lang
            out[slide.slide] = SlideContext(language: hints[String(slide.slide)] ?? tagged,
                                            title: slide.title ?? "", paragraphs: slide.paragraphs)
        }
        return out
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

    /// True when the model is ready and the person has turned it on in Settings.
    static var isOn: Bool { isSupported && IntelligenceSettings.useAppleIntelligence }

    /// The language to write in, named in English for the model, or nil when
    /// the language is unclear or the model on this Mac cannot write it. Then
    /// no suggestion is made, and the app's own one stays for review.
    static func writingLanguage(_ tag: String?) -> String? {
        guard let tag, !tag.isEmpty, supports(tag) else { return nil }
        return Locale(identifier: "en").localizedString(forIdentifier: tag) ?? tag
    }

    /// True when the on-device model can write the given language.
    static func supports(_ tag: String) -> Bool {
        #if canImport(FoundationModels)
        if #available(macOS 26.0, *) { return SystemLanguageModel.default.supportsLocale(Locale(identifier: tag)) }
        #endif
        return false
    }

    /// A short slide title from the slide's own text, in the slide's
    /// language, or nil.
    static func suggestTitle(paragraphs: [String], language: String?) async -> String? {
        let text = paragraphs.joined(separator: "\n").prefix(1500)
        guard isOn, text.split(separator: " ").count >= 3, let name = writingLanguage(language) else { return nil }
        let reply = await respond(
            instructions: """
                You write titles for presentation slides, so screen-reader users can find \
                each slide. Write in \(name), the language of the slide. Write one short \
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

    /// A plainer version of a long paragraph, in the same language, or nil.
    static func plainEnglish(_ paragraph: String, language: String?) async -> String? {
        guard isOn, IntelligenceSettings.suggestPlainEnglish, let name = writingLanguage(language) else { return nil }
        let reply = await respond(
            instructions: """
                You rewrite text from presentation slides in plain language, for readers \
                with dyslexia and other reading difficulties. Write in \(name), the \
                language of the text, and keep every fact. Use short sentences, common words and the \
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
