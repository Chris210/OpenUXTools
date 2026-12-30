// SPDX-License-Identifier: GPL-3.0-or-later
// Writes captions for a video from what is said in it, on this Mac only, with
// Apple's SpeechTranscriber. It does not send sound to Apple, so macOS asks
// for no permission. macOS downloads its speech models when first needed.
// shortcut: macOS 26 and later only; add SFSpeechRecognizer (which asks for permission) if people on macOS 14 or 15 need it.

import AVFoundation
import Speech

enum CaptionWriter {
    static var isAvailable: Bool {
        if #available(macOS 26.0, *) { SpeechTranscriber.isAvailable } else { false }
    }

    /// Captions as WebVTT, and the language they are in. Nil when nobody speaks.
    /// `language` is the slide's.
    /// shortcut: a video in another language than its slide is written wrongly; add a language menu if people meet this.
    static func captions(for video: URL, language: String?) async throws -> (text: String, lang: String)? {
        guard #available(macOS 26.0, *) else { throw CocoaError(.featureUnsupported) }
        // This Mac's own region when the language is the same, as "en" alone says none.
        let asked = language.map { Locale(identifier: $0) } ?? .current
        let isOwn = asked.language.languageCode == Locale.current.language.languageCode && asked.language.region == nil
        guard let locale = await SpeechTranscriber.supportedLocale(equivalentTo: isOwn ? .current : asked) else { throw CocoaError(.featureUnsupported) }
        let transcriber = SpeechTranscriber(locale: locale, transcriptionOptions: [], reportingOptions: [], attributeOptions: [.audioTimeRange])
        if let request = try await AssetInventory.assetInstallationRequest(supporting: [transcriber]) { try await request.downloadAndInstall() }

        return try await TemporaryFiles.withExportFolder { folder in
            // The sound alone, as the analyser reads sound files, not videos.
            let sound = folder.appendingPathComponent("sound.m4a")
            guard let export = AVAssetExportSession(asset: AVURLAsset(url: video), presetName: AVAssetExportPresetAppleM4A) else { throw CocoaError(.fileReadCorruptFile) }
            try await export.export(to: sound, as: .m4a)
            let words = Task {
                var words: [SpokenWord] = []
                for try await result in transcriber.results {
                    for run in result.text.runs {
                        guard let range = run.audioTimeRange else { continue }
                        words.append(SpokenWord(text: String(result.text[run.range].characters), start: range.start.seconds, end: range.end.seconds))
                    }
                }
                return words
            }
            defer { words.cancel() }
            let analyzer = SpeechAnalyzer(modules: [transcriber])
            if let end = try await analyzer.analyzeSequence(from: AVAudioFile(forReading: sound)) {
                try await analyzer.finalizeAndFinish(through: end)
            } else {
                await analyzer.cancelAndFinishNow()
            }
            let spoken = try await words.value
            return spoken.isEmpty ? nil : (CaptionText.webVTT(spoken), locale.identifier(.bcp47))
        }
    }
}
