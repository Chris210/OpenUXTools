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
    /// Where feedback goes (Chris's choice). The subject stays in English so
    /// feedback is easy to sort.
    static let feedbackAddress = "778tcbfs2@relay.firefox.com"
    static let feedbackSubject = "EverySlide Feedback"

    /// Where Help › User Testing… sends its anonymous answers: the relay in
    /// tools/accessible-slides/feedback/relay, once it is deployed. Until then
    /// this is nil and the window says sending is not set up, keeping the
    /// answers. The app holds no token; the relay does.
    static let susEndpoint: URL? = nil

    /// Help › User Testing… and its privacy wording appear only once answers
    /// can be sent. Releases made before the relay is live hide it, so no one
    /// meets a questionnaire that cannot submit.
    static var userTestingAvailable: Bool { susEndpoint != nil }

    /// Opens a new email to the feedback address in the default mail app.
    /// If no mail app can open it, the address is copied and shown instead.
    @MainActor
    static func provideFeedback() {
        var parts = URLComponents()
        parts.scheme = "mailto"
        parts.path = feedbackAddress
        parts.queryItems = [URLQueryItem(name: "subject", value: feedbackSubject)]
        if let url = parts.url, NSWorkspace.shared.urlForApplication(toOpen: url) != nil, NSWorkspace.shared.open(url) { return }
        NSPasteboard.general.clearContents()
        NSPasteboard.general.setString(feedbackAddress, forType: .string)
        let alert = NSAlert()
        alert.messageText = String(localized: "No mail app is set up on this Mac")
        alert.informativeText = String(localized: "The feedback address has been copied: \(feedbackAddress). Paste it into your email, with the subject “\(feedbackSubject)”.")
        alert.runModal()
    }

    /// The public download page, where people can pay what they like
    /// (Chris's Gumroad page). Free remains the default.
    static let downloadPage = URL(string: "https://openuxtools.gumroad.com/l/EverySlide")!

    /// Opens the download page in the default web browser.
    @MainActor
    static func openSupportPage() {
        NSWorkspace.shared.open(downloadPage)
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
