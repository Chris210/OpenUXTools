// SPDX-License-Identifier: GPL-3.0-or-later
// Debug builds only: with the launch argument -OUXDiagnose, the app writes a
// report on its menus, recent documents, toolbar layout and icon to /tmp,
// then quits. The continuous-integration build runs this, because the cloud
// cannot see the app's window. It never runs in normal use.

#if DEBUG
import AppKit

@MainActor
enum Diagnostics {
    static var isRequested: Bool { CommandLine.arguments.contains("-OUXDiagnose") }

    @MainActor
    static func run() {
        var lines: [String] = []
        func log(_ s: String) { lines.append(s) }
        let info = Bundle.main.infoDictionary ?? [:]
        log("name: \(info["CFBundleName"] ?? "?") display: \(info["CFBundleDisplayName"] ?? "?") id: \(Bundle.main.bundleIdentifier ?? "?") app: \(Bundle.main.bundleURL.lastPathComponent)")

        log("== Menus")
        for item in NSApp.mainMenu?.items ?? [] {
            log("[\(item.title)]")
            for sub in item.submenu?.items ?? [] {
                let kids = sub.submenu.map { " (submenu: \($0.items.map(\.title)))" } ?? ""
                log("   \(sub.isSeparatorItem ? "---" : sub.title)\(kids)")
            }
        }

        log("== Recent documents")
        let controller = NSDocumentController.shared
        log("max \(controller.maximumRecentDocumentCount), classes \(controller.documentClassNames), types for pptx: \(controller.documentClass(forType: "org.openxmlformats.presentationml.presentation").map { "\($0)" } ?? "none")")
        let probe = FileManager.default.temporaryDirectory.appendingPathComponent("OUX probe.pptx")
        FileManager.default.createFile(atPath: probe.path, contents: Data([0x50, 0x4B, 0x03, 0x04]))
        log("before: \(controller.recentDocumentURLs.map(\.lastPathComponent))")
        controller.noteNewRecentDocumentURL(probe)
        log("after noting probe: \(controller.recentDocumentURLs.map(\.lastPathComponent))")

        log("== Windows and toolbar")
        for window in NSApp.windows where window.isVisible {
            log("window '\(window.title)' frame \(window.frame), toolbar style \(window.toolbarStyle.rawValue)")
            for item in window.toolbar?.items ?? [] {
                let frame = item.view.map { $0.convert($0.bounds, to: nil) }.map { "\($0)" } ?? "no view"
                log("   toolbar item \(item.itemIdentifier.rawValue) \(frame)")
            }
            if let frameView = window.contentView?.superview {
                for control in allViews(in: frameView).compactMap({ $0 as? NSSegmentedControl }) {
                    let rect = control.convert(control.bounds, to: nil)
                    log("   segmented control x \(Int(rect.minX))–\(Int(rect.maxX)) of window width \(Int(window.frame.width))")
                }
                if let rep = frameView.bitmapImageRepForCachingDisplay(in: frameView.bounds) {
                    frameView.cacheDisplay(in: frameView.bounds, to: rep)
                    try? rep.representation(using: .png, properties: [:])?.write(to: URL(fileURLWithPath: "/tmp/oux-window.png"))
                }
            }
        }

        log("== Icon")
        log("CFBundleIconName \(Bundle.main.object(forInfoDictionaryKey: "CFBundleIconName") ?? "none"), CFBundleIconFile \(Bundle.main.object(forInfoDictionaryKey: "CFBundleIconFile") ?? "none")")
        write(NSWorkspace.shared.icon(forFile: Bundle.main.bundlePath), to: "/tmp/oux-icon-workspace.png")
        write(NSApp.applicationIconImage, to: "/tmp/oux-icon-app.png")
        if let rep = NSWorkspace.shared.icon(forFile: Bundle.main.bundlePath).bestRepresentation(for: NSRect(x: 0, y: 0, width: 32, height: 32), context: nil, hints: nil) {
            log("workspace icon best rep \(rep.pixelsWide)x\(rep.pixelsHigh) \(type(of: rep))")
        }

        try? lines.joined(separator: "\n").write(toFile: "/tmp/oux-diagnostics.txt", atomically: true, encoding: .utf8)
        print(lines.joined(separator: "\n"))
        NSApp.terminate(nil)
    }

    private static func allViews(in view: NSView) -> [NSView] {
        [view] + view.subviews.flatMap { allViews(in: $0) }
    }

    private static func write(_ image: NSImage?, to path: String) {
        guard let image else { return }
        let size = NSSize(width: 48, height: 48)
        let bitmap = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: 48, pixelsHigh: 48, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)
        guard let bitmap else { return }
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: bitmap)
        image.draw(in: NSRect(origin: .zero, size: size))
        NSGraphicsContext.restoreGraphicsState()
        try? bitmap.representation(using: .png, properties: [:])?.write(to: URL(fileURLWithPath: path))
    }
}
#endif
