// SPDX-License-Identifier: GPL-3.0-or-later
// Two-finger left and right swipes on a trackpad (or a sideways scroll on a
// mouse) over a view. Used to move between slides in the preview. Up and down
// scrolling is left alone, so the page still scrolls as usual.

import AppKit
import SwiftUI

extension View {
    /// Calls `next` for a swipe towards the left and `previous` for a swipe
    /// towards the right, once per gesture, following the Mac's scroll
    /// direction setting.
    func onHorizontalSwipe(previous: @escaping () -> Void, next: @escaping () -> Void) -> some View {
        background(SwipeMonitor(previous: previous, next: next))
    }
}

private struct SwipeMonitor: NSViewRepresentable {
    let previous: () -> Void
    let next: () -> Void

    func makeNSView(context: Context) -> MonitorView {
        let view = MonitorView()
        view.previous = previous
        view.next = next
        return view
    }

    func updateNSView(_ view: MonitorView, context: Context) {
        view.previous = previous
        view.next = next
    }

    static func dismantleNSView(_ view: MonitorView, coordinator: ()) {
        view.stop()
    }
}

final class MonitorView: NSView {
    var previous: () -> Void = {}
    var next: () -> Void = {}
    private var monitor: Any?
    private var travelled: CGFloat = 0
    private var firedThisGesture = false
    private static let threshold: CGFloat = 50

    // Clicks and the Quick Look previews underneath keep working.
    override func hitTest(_ point: NSPoint) -> NSView? { nil }

    override func viewDidMoveToWindow() {
        super.viewDidMoveToWindow()
        stop()
        guard window != nil else { return }
        monitor = NSEvent.addLocalMonitorForEvents(matching: .scrollWheel) { [weak self] event in
            guard let self else { return event }
            return self.handle(event) ? nil : event
        }
    }

    func stop() {
        if let monitor { NSEvent.removeMonitor(monitor) }
        monitor = nil
    }

    /// Returns true when the event was a sideways swipe over this view.
    private func handle(_ event: NSEvent) -> Bool {
        guard event.window === window, !isHiddenOrHasHiddenAncestor else { return false }
        let point = convert(event.locationInWindow, from: nil)
        guard bounds.contains(point) else { return false }

        // After a swipe has moved the slide, the trackpad's momentum events
        // belong to that same swipe.
        if event.momentumPhase != [] { return firedThisGesture }
        if event.phase.contains(.began) || event.phase.contains(.mayBegin) {
            travelled = 0
            firedThisGesture = false
        }
        let dx = event.scrollingDeltaX
        let dy = event.scrollingDeltaY
        guard abs(dx) > abs(dy) else { return false }

        // Fingers moving left means "next", whichever scroll direction is set.
        let towardsLeft = event.isDirectionInvertedFromDevice ? dx < 0 : dx > 0
        if event.phase == [] && !event.hasPreciseScrollingDeltas {
            // A mouse with a sideways wheel: one notch, one slide.
            towardsLeft ? next() : previous()
            return true
        }
        travelled += abs(dx)
        if !firedThisGesture && travelled >= Self.threshold {
            firedThisGesture = true
            towardsLeft ? next() : previous()
        }
        if event.phase.contains(.ended) || event.phase.contains(.cancelled) { travelled = 0 }
        return true
    }
}
