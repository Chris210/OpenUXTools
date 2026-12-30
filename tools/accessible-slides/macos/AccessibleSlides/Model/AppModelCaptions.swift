// SPDX-License-Identifier: GPL-3.0-or-later
// Captions for the videos in a deck: written on this Mac, typed, or read from
// a file. The engine puts them into the copy (engine/src/captions.ts).

import SwiftUI
import UniformTypeIdentifiers

extension AppModel {
    /// The videos on a slide that captions can be added to: those in the file with none yet.
    func videosToCaption(on slide: Int) -> [ImageInfo] {
        (analysis?.images ?? []).filter { $0.slide == slide && $0.videoPath != nil }
    }

    func typeCaptions(_ text: String, for video: ImageInfo) {
        let key = video.key, old = captions[key]
        // A text field can set the words it already shows.
        guard text != old?.text ?? "" else { return }
        type(in: "captions:\(key)", name: name(of: "captions"), putBack: { $0.captions[key] = old }) {
            keepCaptions(text, lang: old?.lang ?? "", for: video)
        }
    }

    /// New words have not been checked yet, so the slide's tick goes.
    private func keepCaptions(_ text: String, lang: String, for video: ImageInfo) {
        captions[video.key] = text.isEmpty ? nil : CaptionDecision(text: text, lang: lang, reviewed: false)
        reviewed.subtract(["captions:\(video.slide)", "captions:\(video.slide):flag"])
        if captionNote?.key == video.key { captionNote = nil }
    }

    func setCaptionsChecked(_ on: Bool, slide: Int) {
        for video in videosToCaption(on: slide) { captions[video.key]?.reviewed = on }
        // The copy made next can list it as changed or as not, so both marks go together.
        let marks = ["captions:\(slide)", "captions:\(slide):flag"]
        if on { reviewed.formUnion(marks) } else { reviewed.subtract(marks) }
    }

    /// Finds the first line that can't be used, once typing pauses.
    func checkCaptions(_ text: String, of video: ImageInfo) async {
        try? await Task.sleep(for: .milliseconds(400))
        guard !Task.isCancelled else { return }
        let problem = try? await Engine.shared.captions(text).problem
        guard !Task.isCancelled, captionProblems[video.key] != problem else { return }
        captionProblems[video.key] = problem
        if let problem { announce(String(localized: "Line \(problem) has no time that can be used. Write each time like this: 00:00:01.000 --> 00:00:04.000")) }
    }

    func chooseCaptions(for video: ImageInfo) {
        let panel = NSOpenPanel()
        panel.allowedContentTypes = ["vtt", "srt"].compactMap { UTType(filenameExtension: $0) }
        guard panel.runModal() == .OK, let url = panel.url else { return }
        var encoding = String.Encoding.utf8
        guard let text = (try? String(contentsOf: url, usedEncoding: &encoding)) ?? (try? String(contentsOf: url, encoding: .isoLatin1)) else {
            return sayCaptions(String(localized: "The file could not be read."), for: video)
        }
        undoable(name(of: "captions")) { keepCaptions(text, lang: "", for: video) }
        buildPreviewSoon()
    }

    func writeCaptions(for video: ImageInfo) {
        guard let path = video.videoPath, captionTask == nil else { return }
        captionNote = nil
        captionsBeingWritten = video.key
        announce(String(localized: "Writing captions…"))
        let generation = fileGeneration
        let language = SlideContext.all(analysis?.slides ?? [], hints: languageHints)[video.slide]?.language
        captionTask = Task {
            var written: (text: String, lang: String)?
            var failure: String?
            do {
                guard let file = await videoFile(path) else { throw CocoaError(.fileReadCorruptFile) }
                defer { try? FileManager.default.removeItem(at: file) }
                written = try await CaptionWriter.captions(for: file, language: language)
                if written == nil { failure = String(localized: "No speech was found in this video.") }
            } catch {
                failure = String(localized: "Captions could not be written for this video. Type them here, or choose a .vtt or .srt file.")
            }
            // Stopped, or another file was opened.
            guard !Task.isCancelled, generation == fileGeneration else { return }
            captionsBeingWritten = nil
            captionTask = nil
            if let failure { return sayCaptions(failure, for: video) }
            guard let written else { return }
            undoable(name(of: "captions")) { keepCaptions(written.text, lang: written.lang, for: video) }
            announce(String(localized: "Done"))
            buildPreviewSoon()
        }
    }

    func stopWritingCaptions() {
        captionTask?.cancel()
        captionTask = nil
        captionsBeingWritten = nil
    }

    /// Opens the video in the Mac's own player, to check captions against it.
    func play(_ video: ImageInfo) {
        guard let path = video.videoPath else { return }
        Task {
            if let file = await videoFile(path), NSWorkspace.shared.open(file) { return }
            sayCaptions(String(localized: "The file could not be read."), for: video)
        }
    }

    private func sayCaptions(_ message: String, for video: ImageInfo) {
        captionNote = (video.key, message)
        announce(message)
    }

    /// A copy of a video in the deck. One played is deleted when EverySlide next opens.
    private func videoFile(_ path: String) async -> URL? {
        // The deck names its own parts, so only ever a video, never something that runs when opened.
        guard let fileData, let type = UTType(filenameExtension: (path as NSString).pathExtension), type.conforms(to: .audiovisualContent),
              let data = await Engine.shared.pictures(fileData, paths: [path]).data(path) else { return nil }
        let url = FileManager.default.temporaryDirectory.appendingPathComponent("AccessibleSlidesPreview-\(UUID().uuidString).\((path as NSString).pathExtension)")
        return await Task.detached { (try? data.write(to: url)) != nil }.value ? url : nil
    }
}
