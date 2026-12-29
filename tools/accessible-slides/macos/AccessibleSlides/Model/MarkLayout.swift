// SPDX-License-Identifier: GPL-3.0-or-later
// Where the outline goes on the After slide.
//
// Foundation only, so it can be tested without a Mac (macos/Tests).

#if canImport(CoreGraphics)
import CoreGraphics
#endif
import Foundation

enum MarkLayout {
    /// From the box to the middle of the line.
    static let distance: CGFloat = 4
    /// Half of the line and its white ring, so all of both stays on the slide.
    static let reach: CGFloat = 3.5
    static let smallest: CGFloat = 24

    /// The frames to outline, in points, for a slide drawn at `size`.
    /// Outlines that would overlap become one around both.
    static func frames(_ areas: [SlideArea], in size: CGSize) -> [CGRect] {
        guard size.width > smallest + 2 * reach, size.height > smallest + 2 * reach else { return [] }
        /// Both ends of one side, trimmed to the slide and at least `smallest` apart.
        func side(_ start: Double, _ length: Double, _ whole: CGFloat) -> (CGFloat, CGFloat) {
            var low = max(start * whole - distance, reach), high = min((start + length) * whole + distance, whole - reach)
            if high - low < smallest {
                low = min(max((low + high - smallest) / 2, reach), whole - reach - smallest)
                high = low + smallest
            }
            return (low, high)
        }
        var frames: [CGRect] = []
        for area in areas {
            let (left, right) = side(area.x, area.w, size.width), (top, bottom) = side(area.y, area.h, size.height)
            var frame = CGRect(x: left, y: top, width: right - left, height: bottom - top)
            // A joined frame may now touch another one.
            while let index = frames.firstIndex(where: { $0.insetBy(dx: -reach, dy: -reach).intersects(frame.insetBy(dx: -reach, dy: -reach)) }) {
                frame = frame.union(frames.remove(at: index))
            }
            frames.append(frame)
        }
        return frames
    }

    /// Which third of the slide the middle of an area is in: 0 to 2 across, and 0 to 2 down.
    static func third(_ area: SlideArea) -> (column: Int, row: Int) {
        func third(_ middle: Double) -> Int { min(max(Int(middle * 3), 0), 2) }
        return (third(area.x + area.w / 2), third(area.y + area.h / 2))
    }
}
