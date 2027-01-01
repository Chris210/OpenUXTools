// SPDX-License-Identifier: GPL-3.0-or-later
// Menu item icons: hidden by default, shown when the person turns on
// Settings › Menus › Show menu icons.
//
// Chris's choice (16 December 2026). macOS 27 moved away from the icon on
// every menu item that macOS 26 introduced: in the macOS 27.3 SDK,
// NSMenuItem.h says "in macOS 27 and later, AppKit determines the visibility
// of menu item images, and will typically hide images", and only symbol
// images are hidden automatically (Apple engineer, Developer Forums thread
// 832718). Off by default matches that.
//
// - Off: the app's own menu items carry no icon at all, on every macOS
//   version, so no group is half with icons and half without. Standard
//   items that macOS supplies itself (Settings…, Quit, Edit) keep the
//   system's own behaviour.
// - On: every item in each of the app's groups has an icon (HIG, Menus ›
//   Icons: "provide icons for all menu items in a group, or none of them").
//   On macOS 27, where AppKit would otherwise hide them, each item that has
//   an image is set to `.visible`. AppKit may still hide an image in some
//   cases; that is the system's choice.
//
// The macOS 27 code needs the macOS 27 SDK (Swift 6.4, Xcode 27), so it is
// left out when the app is built with an older Xcode.

import AppKit
import SwiftUI

@MainActor
enum MenuIcons {
    /// UserDefaults key for Settings › Menus › Show menu icons (off by default).
    static let showKey = "showMenuIcons"

    static var isOn: Bool { UserDefaults.standard.bool(forKey: showKey) }

    private static var observers: [NSObjectProtocol] = []

    /// Call once at launch. On macOS 27, keeps each menu image's visibility
    /// in step with the setting: now, whenever SwiftUI adds items, and each
    /// time a menu opens (which also picks up a change in Settings).
    static func keepInStep() {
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

    /// Gives an AppKit menu item (the Dock menu) its icon when the setting is on.
    static func decorate(_ item: NSMenuItem, systemImage: String) {
        guard isOn else { return }
        item.image = NSImage(systemSymbolName: systemImage, accessibilityDescription: nil)
        #if compiler(>=6.4)
        if #available(macOS 27.0, *) { item.preferredImageVisibility = .visible }
        #endif
    }

    #if compiler(>=6.4)
    @available(macOS 27.0, *)
    private static func apply() {
        guard let menu = NSApp.mainMenu else { return }
        apply(to: menu, visibility: isOn ? .visible : .automatic)
    }

    @available(macOS 27.0, *)
    private static func apply(to menu: NSMenu, visibility: NSMenuItem.ImageVisibility) {
        for item in menu.items {
            // Only change items that need it, so no extra change notices.
            // With the setting off, items go back to the system's choice.
            if item.image != nil, item.preferredImageVisibility != visibility {
                item.preferredImageVisibility = visibility
            }
            if let submenu = item.submenu { apply(to: submenu, visibility: visibility) }
        }
    }
    #endif
}

/// A menu item's title, with its icon only when Show menu icons is on.
/// The title is the same either way, so VoiceOver and the localised
/// string keys do not change.
struct MenuItemLabel: View {
    @AppStorage(MenuIcons.showKey) private var showIcons = false
    private let title: Text
    private let systemImage: String

    init(_ key: LocalizedStringKey, systemImage: String) {
        title = Text(key)
        self.systemImage = systemImage
    }

    /// For names that are never translated, such as file names.
    init(verbatim: String, systemImage: String) {
        title = Text(verbatim: verbatim)
        self.systemImage = systemImage
    }

    var body: some View {
        if showIcons {
            Label { title } icon: { Image(systemName: systemImage) }
        } else {
            title
        }
    }
}
