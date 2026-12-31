// SPDX-License-Identifier: GPL-3.0-or-later
// The reading order of the slide shown in Preview: what is read, in order,
// and the place to change it. The rows are ordinary text and buttons, so
// VoiceOver (speech and braille), Speak selection, Speak item under the
// pointer and Accessibility Reader all work on them. Nothing here imitates
// VoiceOver: with VoiceOver on, Listen asks VoiceOver itself to read.

import AVFoundation
import SwiftUI

/// Reads aloud with the Mac's own voice, on this Mac.
@MainActor @Observable
final class SlideSpeaker: NSObject, AVSpeechSynthesizerDelegate {
    private(set) var isSpeaking = false
    @ObservationIgnored private let synthesizer = AVSpeechSynthesizer()
    /// The last thing to be said. Stopping one reading and starting another
    /// sends late messages about the first, which must not end the second.
    @ObservationIgnored private var last: ObjectIdentifier?

    override init() {
        super.init()
        synthesizer.delegate = self
    }

    /// Each part with its language, nil for the Mac's own.
    func speak(_ parts: [(text: String, language: String?)]) {
        stop()
        let utterances = parts.map { part in
            let utterance = AVSpeechUtterance(string: part.text)
            utterance.voice = Self.voice(for: part.language)
            return utterance
        }
        guard let final = utterances.last else { return }
        last = ObjectIdentifier(final)
        isSpeaking = true
        utterances.forEach(synthesizer.speak)
    }

    /// The identifier of the voice chosen in Settings › General, "" for the Mac's own.
    static let voiceKey = "listenVoice"

    /// On first run, the voice of the country in System Settings › Language & Region.
    static func chooseFirstVoice() {
        guard UserDefaults.standard.object(forKey: voiceKey) == nil else { return }
        UserDefaults.standard.set(countryVoice, forKey: voiceKey)
    }

    /// The first voice of the Mac's region, in the person's own language where
    /// there is one. "" (the Mac's own voice) when the region has no voice.
    static var countryVoice: String {
        guard let region = Locale.current.region?.identifier else { return "" }
        let own = Locale.preferredLanguages.map { $0.prefix(2) }
        func rank(_ voice: AVSpeechSynthesisVoice) -> (Int, String, String) {
            (own.firstIndex(of: voice.language.prefix(2)) ?? own.count, voice.language, voice.name)
        }
        // Not the joke voices, nor the robotic ones that sort before real names.
        let voices = AVSpeechSynthesisVoice.speechVoices().filter {
            $0.language.hasSuffix("-" + region) && !$0.voiceTraits.contains(.isNoveltyVoice)
                && !$0.voiceTraits.contains(.isPersonalVoice) && !$0.identifier.contains("eloquence")
        }
        return voices.min { rank($0) < rank($1) }?.identifier ?? ""
    }

    /// Says the chosen voice's name and language, in its own language.
    func sample(_ identifier: String) {
        guard let voice = AVSpeechSynthesisVoice(identifier: identifier) else {
            return speak([(String(localized: "Mac’s own voice"), nil)])
        }
        let language = Locale(identifier: voice.language).localizedString(forIdentifier: voice.language) ?? ""
        speak([("\(voice.name). \(language)", voice.language)])
    }

    /// The chosen voice reads its own language. Any other needs one of its own.
    private static func voice(for language: String?) -> AVSpeechSynthesisVoice? {
        let chosen = UserDefaults.standard.string(forKey: voiceKey).flatMap { AVSpeechSynthesisVoice(identifier: $0) }
        func base(_ tag: String) -> Substring? { tag.split(whereSeparator: { "-_".contains($0) }).first }
        // Without a language, take it as the app's own, as the names of the parts are.
        if let chosen, base(chosen.language) == base(language ?? Bundle.main.preferredLocalizations.first ?? "en") { return chosen }
        return language.flatMap { AVSpeechSynthesisVoice(language: $0) }
    }

    func stop() {
        last = nil
        isSpeaking = false
        synthesizer.stopSpeaking(at: .immediate)
    }

    nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
        let id = ObjectIdentifier(utterance)
        Task { @MainActor in if id == last { stop() } }
    }
}

extension ReadingItem {
    var kindLabel: String {
        switch kind {
        case "title": String(localized: "Title")
        case "footer": String(localized: "Footer")
        case "picture": String(localized: "Picture")
        case "chart": String(localized: "Chart")
        case "diagram": String(localized: "Diagram")
        case "video": String(localized: "Video")
        case "audio": String(localized: "Sound")
        case "table": String(localized: "Table")
        case "group": String(localized: "Group")
        case "text": String(localized: "Text")
        default: String(localized: "Object")
        }
    }
}

struct ReadingOrderPanel: View {
    @Environment(AppModel.self) private var model
    @State private var speaker = SlideSpeaker()
    @FocusState private var focus: Move?

    private struct Move: Hashable {
        let key: String
        let step: Int
    }

    /// A slide's later parts carry on from the first, which sets their order.
    private var canMove: Bool { model.previewPart == 1 }

    var body: some View {
        if model.preview?.reading != nil {
            let items = model.readingItems
            let unread = items.filter { model.isUnread($0.key) }
            let rows = items.filter { !$0.skipped && !model.isUnread($0.key) }
            let skipped = items.filter { $0.skipped && !model.isUnread($0.key) }
            VStack(alignment: .leading, spacing: OUX.space3) {
                Text("This is what screen readers find on the After slide, from first to last. Listen uses VoiceOver when it is on, and the Mac’s own voice when it is off. PowerPoint and Keynote may word things differently.")
                    .ouxFont(.small).foregroundStyle(OUX.textMuted).readableWidth()
                Text("The order is saved in the file, but each screen reader, such as VoiceOver, NVDA, JAWS or Narrator, may announce it differently.")
                    .ouxFont(.small).foregroundStyle(OUX.textMuted).readableWidth()
                if !canMove {
                    Text("This slide continues from part 1. Change the order on part 1.")
                        .ouxFont(.small).readableWidth()
                }
                if rows.isEmpty {
                    Text("Nothing on this slide is read.").ouxFont(.body).foregroundStyle(OUX.textMuted)
                } else {
                    WrapRow {
                        Button { speaker.isSpeaking ? speaker.stop() : listen(to: rows) } label: {
                            Label(speaker.isSpeaking ? "Stop" : "Listen", systemImage: speaker.isSpeaking ? "stop.fill" : "speaker.wave.2").controlLabel()
                        }
                        if canMove, model.hasChosenReadingOrder {
                            Button { model.useAutomaticReadingOrder() } label: { Text("Use Automatic Order").controlText() }
                        }
                    }
                    .controlSize(.large)
                    Card {
                        ForEach(Array(rows.enumerated()), id: \.element.key) { index, item in
                            row(item, at: index, of: rows.count)
                            if index < rows.count - 1 { CardDivider() }
                        }
                    }
                }
                if canMove, !unread.isEmpty {
                    Text("Not read out, as you chose").ouxFont(.body, weight: .semibold)
                    ForEach(unread, id: \.key) { item in
                        Button { model.setUnread(item.key, false) } label: {
                            Label("Read \(item.name) again", systemImage: "pin.slash.fill").controlLabel()
                        }
                        .controlSize(.large)
                    }
                }
                if !skipped.isEmpty {
                    Text("Skipped, because they are marked as decorative: \(skipped.map(\.name).formatted(.list(type: .and)))")
                        .ouxFont(.small).foregroundStyle(OUX.textMuted).readableWidth()
                }
            }
            .onChange(of: model.previewSlide) { speaker.stop() }
            .onChange(of: model.previewPart) { speaker.stop() }
            .onDisappear { speaker.stop() }
        }
    }

    private func row(_ item: ReadingItem, at index: Int, of count: Int) -> some View {
        VStack(alignment: .leading, spacing: OUX.space2) {
            WrapRow(packing: .spread) {
                Text(verbatim: "\(index + 1). \(item.kindLabel)").ouxFont(.body, weight: .semibold)
                    // The same moves as the buttons, in VoiceOver's Actions menu.
                    .accessibilityActions {
                        if canMove, index > 0 { Button("Move Up") { move(item, from: index, by: -1, of: count) } }
                        if canMove, index < count - 1 { Button("Move Down") { move(item, from: index, by: 1, of: count) } }
                    }
                if canMove {
                    HStack(spacing: OUX.space2) {
                        if count > 1 {
                            button(item, index, -1, count)
                            button(item, index, 1, count)
                        }
                        // The title stays: screen reader users move between slides by it.
                        if item.kind != "title" {
                            Button { speaker.stop(); model.setUnread(item.key, true) } label: {
                                Label("Do not read out", systemImage: "pin.slash").labelStyle(.iconOnly).controlLabel()
                            }
                            .controlSize(.large)
                            .help("Do not read this out. It stays on the slide, marked as decorative.")
                            .accessibilityLabel(Text(verbatim: "\(String(localized: "Do not read out")), \(index + 1), \(item.kindLabel), \(item.text.prefix(60))"))
                        }
                    }
                }
            }
            if !item.text.isEmpty {
                Text(verbatim: item.text).ouxFont(.body).textSelection(.enabled).readableWidth()
            }
            if item.missing {
                Label("\(item.name) has no description, so a screen reader cannot say what it shows.", systemImage: "exclamationmark.triangle")
                    .ouxFont(.small).foregroundStyle(OUX.warning)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .padding(OUX.space3)
        .accessibilityElement(children: .contain)
    }

    private func button(_ item: ReadingItem, _ index: Int, _ step: Int, _ count: Int) -> some View {
        let name = step < 0 ? String(localized: "Move Up") : String(localized: "Move Down")
        return Button { move(item, from: index, by: step, of: count) } label: {
            Label(name, systemImage: step < 0 ? "arrow.up" : "arrow.down").controlLabel()
        }
        .controlSize(.large)
        .focused($focus, equals: Move(key: item.key, step: step))
        .disabled(index + step < 0 || index + step >= count)
        // The visible label first (SC 2.5.3), then what it moves.
        .accessibilityLabel(Text(verbatim: "\(name), \(index + 1), \(item.kindLabel), \(item.text.prefix(60))"))
    }

    private func move(_ item: ReadingItem, from index: Int, by step: Int, of count: Int) {
        speaker.stop()
        // At either end the button pressed is no longer available, so the
        // keyboard goes to the one beside it instead of being lost.
        if focus != nil {
            let atEnd = index + step == 0 || index + step == count - 1
            focus = Move(key: item.key, step: atEnd ? -step : step)
        }
        model.moveInReadingOrder(item.key, by: step)
        model.announce(String(localized: "Moved to \(index + step + 1) of \(count)."))
    }

    private func listen(to rows: [ReadingItem]) {
        if NSWorkspace.shared.isVoiceOverEnabled {
            var all = AttributedString(rows.map { "\($0.kindLabel). \($0.spokenText)" }.joined(separator: "\n"))
            all.accessibilitySpeechAnnouncementPriority = .high
            AccessibilityNotification.Announcement(all).post()
            return
        }
        let language = model.slideLanguage
        speaker.speak(rows.flatMap { [(text: $0.kindLabel, language: nil), (text: $0.spokenText, language: $0.text.isEmpty ? nil : language)] })
    }
}

private extension ReadingItem {
    var spokenText: String { text.isEmpty ? String(localized: "No description") : text }
}
