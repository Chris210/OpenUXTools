// SPDX-License-Identifier: GPL-3.0-or-later
// Turns spoken words and their times into captions (WebVTT).
//
// Foundation only, so it can be tested without a Mac (macos/Tests).

import Foundation

struct SpokenWord {
    /// With any space and punctuation around it.
    let text: String
    /// Seconds from the start of the video.
    let start: Double
    let end: Double
}

enum CaptionText {
    /// Two lines on screen. Our own choice, near what broadcasters use.
    /// shortcut: counts characters, so captions in Chinese, Japanese or Korean are twice as wide; halve it for them if people caption those.
    static let longestLine = 42

    /// A new caption starts after a sentence, after a pause of a second, and
    /// where the words would no longer fit on two lines or in seven seconds.
    static func webVTT(_ words: [SpokenWord]) -> String {
        var captions: [(text: String, start: Double, end: Double)] = []
        for word in words where !word.text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            if let last = captions.last, !(last.text.last { !$0.isWhitespace }.map { ".?!。？！".contains($0) } ?? false),
               word.start - last.end < 1, word.end - last.start <= 7, lines(last.text + word.text).split(separator: "\n").allSatisfy({ $0.count <= longestLine }) {
                captions[captions.count - 1] = (last.text + word.text, last.start, word.end)
            } else {
                captions.append((word.text, word.start, word.end))
            }
        }
        return "WEBVTT\n\n" + captions.map { "\(time($0.start)) --> \(time(max($0.end, $0.start + 0.5)))\n\(lines($0.text))\n" }.joined(separator: "\n")
    }

    static func time(_ seconds: Double) -> String {
        let ms = Int((max(seconds, 0) * 1000).rounded())
        return String(format: "%02d:%02d:%02d.%03d", ms / 3_600_000, ms / 60_000 % 60, ms / 1000 % 60, ms % 1000)
    }

    /// Broken at the space nearest the middle, when it is too long for one line.
    private static func lines(_ words: String) -> String {
        // Trimmed only here: speech recognition puts the space before a word or after it.
        let text = words.trimmingCharacters(in: .whitespacesAndNewlines)
        guard text.count > longestLine else { return text }
        let middle = text.count / 2
        guard let space = text.indices.filter({ text[$0] == " " }).min(by: {
            abs(text.distance(from: text.startIndex, to: $0) - middle) < abs(text.distance(from: text.startIndex, to: $1) - middle)
        }) else { return text }
        return text[..<space] + "\n" + text[text.index(after: space)...]
    }
}
