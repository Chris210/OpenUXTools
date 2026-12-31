// SPDX-License-Identifier: GPL-3.0-or-later
// Small copies of a deck's pictures, for the alt text lists and for measuring
// the contrast of text over them.

import AppKit
import ImageIO

enum Thumbnail {
    /// The lists show pictures at up to 130 by 100 points, which is 260 by
    /// 200 pixels on a Retina display.
    static let longestSide = 320

    /// A small copy of a picture, made away from the main thread. A photo
    /// takes about 48 MB of memory at 12 megapixels and under 0.5 MB here.
    static func make(from data: Data) async -> NSImage? {
        let small = await Task.detached(priority: .userInitiated) {
            autoreleasepool { reduced(data, longestSide: longestSide) }
        }.value
        if let small { return NSImage(cgImage: small, size: .zero) }
        // Drawings (PDF, SVG, EMF) are not photos: NSImage draws them at any size.
        return NSImage(data: data)
    }

    static func reduced(_ data: Data, longestSide: Int) -> CGImage? {
        let options: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true, // turned the way the camera was held
            kCGImageSourceThumbnailMaxPixelSize: longestSide,
        ]
        guard let source = CGImageSourceCreateWithData(data as CFData, [kCGImageSourceShouldCache: false] as CFDictionary) else { return nil }
        return CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary)
    }

    /// The pictures at `paths` as a few coloured squares each, as the web
    /// version makes them (everyslide-web/src/picture-colours.ts). One at a time, as
    /// each is held in memory. One that can't be read is left out, and the
    /// text over it is listed to check by eye.
    static func colours(of paths: [String], in file: Data) async -> [String: PictureColours] {
        guard !paths.isEmpty else { return [:] }
        let pictures = await Engine.shared.pictures(file, paths: paths)
        return await Task.detached(priority: .userInitiated) {
            paths.reduce(into: [:]) { found, path in
                found[path] = autoreleasepool { pictures.data(path).flatMap { reduced($0, longestSide: 64) }.flatMap(colours) }
            }
        }.value
    }

    private static func colours(_ image: CGImage) -> PictureColours? {
        let (width, height) = (image.width, image.height)
        guard let space = CGColorSpace(name: CGColorSpace.sRGB),
              let context = CGContext(data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4, space: space,
                                      bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return nil }
        context.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
        guard let start = context.data else { return nil }
        var rgba = Data(bytes: start, count: width * height * 4)
        // Core Graphics darkens see-through colours; the engine wants them as they are.
        for i in stride(from: 0, to: rgba.count, by: 4) where rgba[i + 3] > 0 && rgba[i + 3] < 255 {
            for c in i..<i + 3 { rgba[c] = UInt8(min(255, Int(rgba[c]) * 255 / Int(rgba[i + 3]))) }
        }
        return PictureColours(width: width, height: height, rgba: rgba)
    }
}
