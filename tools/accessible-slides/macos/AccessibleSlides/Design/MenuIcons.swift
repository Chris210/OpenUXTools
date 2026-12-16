// SPDX-License-Identifier: GPL-3.0-or-later
// Keeps menu item icons visible on macOS 27 and later.
//
// Chris asked (16 December 2026) for every item in a menu group to have an
// icon, as the HIG asks (Menus › Icons: "provide icons for all menu items in
// a group, or none of them"). On macOS 27, AppKit decides whether a menu
// item's image is shown and "will typically hide images" unless the item's
// `preferredImageVisibility` is `.visible` (NSMenuItem.h, macOS 27.3 SDK).
// SwiftUI has no modifier for this, so the app sets it on the AppKit menu
// items that SwiftUI builds. Even then AppKit may still hide an image in
// some cases; that is the system's choice.
//
// Only items that already have an image are touched, so a group never gains
// an empty icon column. macOS 14 to 26 show the images anyway, so nothing
// runs there. The code needs the macOS 27 SDK (Swift 6.4, Xcode 27), so it
// is left out when the app is built with an older Xcode.

import AppKit

@MainActor
enum MenuIcons {
    private static var observers: [NSObjectProtocol] = []

    /// Call once at launch. Shows the images in the menu bar now, and again
    /// whenever SwiftUI adds items or a menu opens.
    static func keepVisible() {
        #if compiler(>=6.4)
        guard #available(macOS 27.0, *), observers.isEmpty else { return }
        apply()
        let centre = NotificationCenter.default
        for name in [NSMenu.didAddItemNotification, NSMenu.didBeginTrackingNotification] {
            observers.append(centre.addObserver(forName: name, object: nil, queue: .main) { _ in
                MainActor.assumeIsolated { apply() }
            })
        }
        #endif
    }

    /// Shows the image of one item that AppKit builds directly (the Dock menu).
    static func show(_ item: NSMenuItem) {
        #if compiler(>=6.4)
        if #available(macOS 27.0, *), item.image != nil, item.preferredImageVisibility != .visible {
            item.preferredImageVisibility = .visible
        }
        #endif
    }

    #if compiler(>=6.4)
    @available(macOS 27.0, *)
    private static func apply() {
        guard let menu = NSApp.mainMenu else { return }
        apply(to: menu)
    }

    @available(macOS 27.0, *)
    private static func apply(to menu: NSMenu) {
        for item in menu.items {
            // Only change items that need it, so no extra change notices.
            if item.image != nil, item.preferredImageVisibility != .visible {
                item.preferredImageVisibility = .visible
            }
            if let submenu = item.submenu { apply(to: submenu) }
        }
    }
    #endif
}
