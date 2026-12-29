// SPDX-License-Identifier: GPL-3.0-or-later
// Checks where the outline goes on the After slide. Run with macos/Tests/run.sh.

#if canImport(CoreGraphics)
import CoreGraphics
#endif
import Foundation

var failures = 0
func check(_ passed: Bool, _ what: String) {
    print(passed ? "ok: \(what)" : "FAILED: \(what)")
    if !passed { failures += 1 }
}
let slide = CGSize(width: 800, height: 450)
func area(_ x: Double, _ y: Double, _ w: Double, _ h: Double) -> SlideArea { SlideArea(part: 0, x: x, y: y, w: w, h: h) }
/// To a hundredth of a point, as shares such as 0.1 are not exact.
func frames(_ areas: SlideArea...) -> [CGRect] {
    func round(_ value: CGFloat) -> CGFloat { (value * 100).rounded() / 100 }
    return MarkLayout.frames(areas, in: slide).map { CGRect(x: round($0.minX), y: round($0.minY), width: round($0.width), height: round($0.height)) }
}

check(frames(area(0.25, 0.2, 0.5, 0.4)) == [CGRect(x: 196, y: 86, width: 408, height: 188)], "4 pt clear of the box")
check(frames(area(0, 0, 1, 1)) == [CGRect(x: 3.5, y: 3.5, width: 793, height: 443)], "a full slide is outlined just inside its edges")
let edge = frames(area(0, 0.2, 0.5, 0.4))[0]
check(edge.minX == 3.5 && edge.maxX == 404, "at one edge only that side moves in")
let bounds = CGRect(origin: .zero, size: slide).insetBy(dx: MarkLayout.reach, dy: MarkLayout.reach)
for spot in [area(0.5, 0.5, 0, 0), area(0, 0, 0, 0), area(1, 1, 0, 0), area(0.99, 0.3, 0.01, 0.001)] {
    let frame = frames(spot)[0]
    check(frame.width >= 24 && frame.height >= 24 && bounds.contains(frame), "a tiny box at \(spot.x), \(spot.y) gets 24 by 24 pt on the slide")
}
check(frames(area(0.1, 0.1, 0.2, 0.2), area(0.7, 0.7, 0.2, 0.2)).count == 2, "boxes apart have an outline each")
check(frames(area(0.1, 0.1, 0.2, 0.2), area(0.3, 0.1, 0.2, 0.2)) == [CGRect(x: 76, y: 41, width: 328, height: 98)], "boxes that touch share one")
check(frames(area(0.1, 0.1, 0.1, 0.2), area(0.5, 0.1, 0.1, 0.2), area(0.15, 0.1, 0.4, 0.2)).count == 1, "a box between two joins all three")
check(MarkLayout.frames([area(0, 0, 1, 1)], in: .zero).isEmpty, "nothing on a slide with no size")
check(MarkLayout.third(area(0, 0, 0.2, 0.2)) == (0, 0) && MarkLayout.third(area(0, 0, 1, 1)) == (1, 1) && MarkLayout.third(area(0.8, 0.9, 0.2, 0.1)) == (2, 2), "places are named by thirds")

if failures > 0 { exit(1) }
