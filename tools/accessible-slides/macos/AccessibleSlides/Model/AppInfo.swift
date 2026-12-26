// SPDX-License-Identifier: GPL-3.0-or-later
// Version and credits. The version comes from the Xcode project's Marketing
// Version (MARKETING_VERSION), so there is one place to change it.

import AppKit

enum AppInfo {
    /// Semantic Versioning (semver.org): MAJOR.MINOR.PATCH, with a final .0 left off (1.1, not 1.1.0).
    static var version: String {
        Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "0.0.0"
    }

    static var build: String {
        Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? "0"
    }

    static let author = "Christopher J. Parker"
    static var authorRole: String { String(localized: "Author and developer") }
    static let orcid = URL(string: "https://orcid.org/0000-0002-3435-1883")!
    /// The public source code, so anyone can check what the app does.
    static let sourceCode = URL(string: "https://github.com/Chris210/OpenUXTools")!
    /// The feedback form (Chris's choice, 2026-12-18): a Microsoft Forms
    /// questionnaire that opens in the default web browser. Microsoft hosts
    /// it; the app itself sends nothing.
    static let feedbackForm = URL(string: "https://forms.cloud.microsoft/e/xfM25qpPKQ")!

    /// Opens the feedback form in the default web browser.
    @MainActor
    static func provideFeedback() {
        NSWorkspace.shared.open(feedbackForm)
    }

    /// The slide templates (built in tools/accessible-slides/templates), as one zip file on
    /// the website. The web browser downloads it.
    static let slideTemplates = URL(string: "https://everyslide.co.uk/downloads/everyslide-templates.zip")!

    /// The public download page (Chris's Gumroad page).
    static let downloadPage = URL(string: "https://openuxtools.gumroad.com/l/EverySlide")!

    /// Where people can pay what they like towards Open UX Tools.
    static let supportPage = URL(string: "https://openuxtools.gumroad.com/coffee")!

    /// Opens the support page in the default web browser.
    @MainActor
    static func openSupportPage() {
        NSWorkspace.shared.open(supportPage)
    }

    /// Opens a new email, with no recipient, that the person can send to
    /// others. The app itself sends nothing. If no mail app can open it, the
    /// message is copied so it can be pasted anywhere.
    @MainActor
    static func shareByEmail() {
        let subject = String(localized: "A free tool for making slides easier to read")
        let body = String(localized: "I thought you might find EverySlide useful. It is a free, open-source Mac app that helps make presentations more accessible and easier to read. It works on your Mac, so your slides never leave your computer.")
            + "\n\n" + String(localized: "You can download it here:") + "\n" + downloadPage.absoluteString
        var parts = URLComponents()
        parts.scheme = "mailto"
        parts.path = ""
        parts.queryItems = [URLQueryItem(name: "subject", value: subject), URLQueryItem(name: "body", value: body)]
        if let url = parts.url, NSWorkspace.shared.urlForApplication(toOpen: url) != nil, NSWorkspace.shared.open(url) { return }
        NSPasteboard.general.clearContents()
        NSPasteboard.general.setString(subject + "\n\n" + body, forType: .string)
        let alert = NSAlert()
        alert.messageText = String(localized: "No mail app is set up on this Mac")
        alert.informativeText = String(localized: "The message has been copied. Paste it into an email or message to share EverySlide.")
        alert.runModal()
    }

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
            string: "\n\n" + String(localized: "Free software under the GNU General Public License 3.0."),
            attributes: [.font: NSFont.systemFont(ofSize: NSFont.smallSystemFontSize), .foregroundColor: NSColor.labelColor]
        ))
        NSApp.orderFrontStandardAboutPanel(options: [
            .applicationVersion: version,
            // macOS puts this in brackets after the version, in every language.
            .version: build,
            .credits: credits,
        ])
        NSApp.activate()
    }
}
