// SPDX-License-Identifier: GPL-3.0-or-later
// Reads the title, paragraphs, tables and lists in a picture with Apple's
// Vision framework (RecognizeDocumentsRequest, macOS 26 and later).
//
// Vision runs on this Mac only: Apple says "all vision APIs run entirely
// on-device" (WWDC25 session 272, "Read documents using the Vision
// framework"). Nothing here makes a network call, so it needs no setting.
//
// Used for two things:
// - alt text drafts for screenshots and other pictures with text or tables
//   (AltTextSuggester), and
// - slide titles for a deck converted from a PDF: each page of the PDF is
//   drawn as a picture and Vision reads its title (AppModel).
//
// On macOS 14 and 15 everything here returns nil and the app keeps using the
// older Vision requests (VNRecognizeTextRequest, VNClassifyImageRequest).

import CoreGraphics
import Foundation
import PDFKit
import Vision

enum DocumentReader {
    /// True on a Mac where Vision can read document structure.
    static var isAvailable: Bool {
        // RecognizeDocumentsRequest is in the macOS 26 SDK (Xcode 26, Swift
        // 6.2). Older Xcode versions build the app without it.
        #if compiler(>=6.2)
        if #available(macOS 26.0, *) { return true }
        #endif
        return false
    }

    /// What Vision reads in the picture, or nil on macOS 14 and 15, when the
    /// request fails, or when it finds no text at all.
    static func read(_ image: CGImage) async -> ReadDocument? {
        #if compiler(>=6.2)
        if #available(macOS 26.0, *) {
            let request = RecognizeDocumentsRequest()
            guard let observation = try? await request.perform(on: image).first else { return nil }
            let document = convert(observation.document)
            let empty = document.title == nil && document.paragraphs.isEmpty && document.tables.isEmpty && document.lists.isEmpty
            return empty ? nil : document
        }
        #endif
        return nil
    }

    #if compiler(>=6.2)
    /// Copies the parts the app uses into plain strings, so the rules in
    /// DocumentReading.swift can be tested without Vision.
    @available(macOS 26.0, *)
    private static func convert(_ document: DocumentObservation.Container) -> ReadDocument {
        let title = document.title.map(\.transcript).map(DocumentReading.clean).flatMap { $0.isEmpty ? nil : $0 }
        return ReadDocument(
            title: title,
            paragraphs: document.paragraphs.map(\.transcript),
            tables: document.tables.map { table in table.rows.map { row in row.map(\.content.text.transcript) } },
            lists: document.lists.map { list in list.items.map(\.itemString) },
            allText: document.text.transcript
        )
    }
    #endif

    // MARK: Pages of a PDF

    /// The titles printed in a PDF, for the slides LibreOffice made from it. It
    /// makes one from each page, so none are used when the counts differ.
    static func titles(inPDF url: URL, slides: Int) async -> [Int: String] {
        guard CGPDFDocument(url as CFURL)?.numberOfPages == slides else { return [:] }
        return await pageTitles(of: url, pages: slides)
    }

    /// The title Vision reads on each page of a PDF, by page number (from 1),
    /// for pages where it finds one. Empty on macOS 14 and 15, or when the
    /// PDF cannot be opened (for example, when it is password-protected).
    /// Stops early when its task is cancelled (another file was opened).
    static func pageTitles(of url: URL, pages: Int) async -> [Int: String] {
        guard isAvailable, let pdf = PDFDocument(url: url), !pdf.isLocked, pdf.pageCount > 0 else { return [:] }
        var titles: [Int: String] = [:]
        for number in 1...max(1, min(pages, pdf.pageCount)) {
            if Task.isCancelled { break }
            guard let page = pdf.page(at: number - 1), let pageRef = page.pageRef, let image = render(pageRef) else { continue }
            // The page's own text, to check Vision's title against.
            if let document = await read(image), let title = DocumentReading.slideTitle(document, pageText: page.string) {
                titles[number] = title
            }
        }
        return titles
    }

    /// Draws a PDF page on white, about 2,000 pixels wide: large enough for
    /// Vision to read small text, small enough to be quick.
    static func render(_ page: CGPDFPage, width: CGFloat = 2000) -> CGImage? {
        let box = page.getBoxRect(.cropBox)
        guard box.width > 0, box.height > 0 else { return nil }
        // A page turned by 90 or 270 degrees swaps its width and height.
        let turned = abs(page.rotationAngle) % 180 == 90
        let size = turned ? CGSize(width: box.height, height: box.width) : box.size
        let scale = width / size.width
        let target = CGRect(x: 0, y: 0, width: (size.width * scale).rounded(), height: (size.height * scale).rounded())
        guard let context = CGContext(data: nil, width: Int(target.width), height: Int(target.height),
                                      bitsPerComponent: 8, bytesPerRow: 0,
                                      space: CGColorSpace(name: CGColorSpace.sRGB) ?? CGColorSpaceCreateDeviceRGB(),
                                      bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { return nil }
        context.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1))
        context.fill(target)
        context.interpolationQuality = .high
        // getDrawingTransform only scales down, so scale up first, then let
        // it place and turn the page.
        context.scaleBy(x: scale, y: scale)
        let unscaled = CGRect(x: 0, y: 0, width: target.width / scale, height: target.height / scale)
        context.concatenate(page.getDrawingTransform(.cropBox, rect: unscaled, rotate: 0, preserveAspectRatio: true))
        context.drawPDFPage(page)
        return context.makeImage()
    }
}
