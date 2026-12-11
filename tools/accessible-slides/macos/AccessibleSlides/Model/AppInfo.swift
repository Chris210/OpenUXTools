// SPDX-License-Identifier: GPL-3.0-or-later
// Version and credits. The version comes from the Xcode project's Marketing
// Version (MARKETING_VERSION), so there is one place to change it.

import AppKit

enum AppInfo {
    /// Semantic Versioning (semver.org): MAJOR.MINOR.PATCH. 0.x means beta.
    static var version: String {
        Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "0.0.0"
    }

    static var build: String {
        Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? "0"
    }

    static let author = "Christopher J. Parker"
    static let authorRole = "Author and developer"
    static let orcid = URL(string: "https://orcid.org/0000-0002-3435-1883")!
    /// The public source code, so anyone can check what the app does.
    static let sourceCode = URL(string: "https://github.com/Chris210/OpenUXTools")!

    /// Opens the standard macOS About panel with the author credit added.
    @MainActor
    static func showAboutPanel() {
        let credits = NSMutableAttributedString(
            string: "\(authorRole): \(author)\nORCID: ",
            attributes: [.font: NSFont.systemFont(ofSize: NSFont.smallSystemFontSize), .foregroundColor: NSColor.labelColor]
        )
        credits.append(NSAttributedString(
            string: orcid.absoluteString,
            attributes: [.font: NSFont.systemFont(ofSize: NSFont.smallSystemFontSize), .link: orcid]
        ))
        credits.append(NSAttributedString(
            string: "\n\nFree software under the GNU General Public License 3.0.",
            attributes: [.font: NSFont.systemFont(ofSize: NSFont.smallSystemFontSize), .foregroundColor: NSColor.secondaryLabelColor]
        ))
        NSApp.orderFrontStandardAboutPanel(options: [
            .applicationVersion: "\(version) (beta)",
            .version: "Build \(build)",
            .credits: credits,
        ])
        NSApp.activate()
    }
}
