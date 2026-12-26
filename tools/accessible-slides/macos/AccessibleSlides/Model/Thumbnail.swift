// SPDX-License-Identifier: GPL-3.0-or-later
// Small copies of a deck's pictures, for the alt text lists.

import AppKit
import ImageIO

enum Thumbnail {
    /// The lists show pictures at up to 130 by 100 points, which is 260 by
    /// 200 pixels on a Retina display.
    static let longestSide = 320

    /// A small copy of a picture, made away from the main thread. A photo
    /// takes about 48 MB of memory at 12 megapixels and under 0.5 MB here.
    static func make(from data: Data, longestSide: Int = Thumbnail.longestSide) async -> NSImage? {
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
}
