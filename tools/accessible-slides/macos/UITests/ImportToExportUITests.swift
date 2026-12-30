// SPDX-License-Identifier: GPL-3.0-or-later
// UI tests for EverySlide's whole journey, from opening a deck to saving the
// accessible copy, in both modes. Written with Swift Testing and
// XCUIAutomation (Xcode 27.3 and later).
//
// The app is launched with environment variables that open the test deck
// and name the folder to save in (see UITestSupport.swift, Debug builds
// only), because a UI test cannot use Finder or the folder picker. Buttons
// are found by accessibility identifiers, which are not translated, so the
// tests pass whatever language the Mac uses. Apple Intelligence is turned
// off for the run so results do not depend on the Mac.
//
// Run in Xcode with Product › Test (⌘U), or from Terminal in
// tools/accessible-slides/macos:
//   xcodebuild test -project EverySlide.xcodeproj -scheme AccessibleSlides \
//     -destination 'platform=macOS' -only-testing:EverySlideUITests

import Foundation
import Testing
import XCUIAutomation

/// Finds the test bundle, which holds the deck in Fixtures/.
private final class BundleToken {}

@MainActor
@Suite("Import to export", .serialized, .timeLimit(.minutes(5)))
struct ImportToExportUITests {
    /// How long the engine may take to check or fix the deck.
    private static let workTimeout: TimeInterval = 120

    /// The test deck, and a new folder for the accessible copy. Neither is in
    /// this runner's own container: macOS stops other apps reading there. The
    /// runner cannot write anywhere else, so EverySlide makes the folder.
    // shortcut: the folder is left for macOS to clear from /tmp, tidy it in the app if the copies get large.
    private func makeWorkFolder() throws -> (deck: URL, saved: URL) {
        let bundle = Bundle(for: BundleToken.self)
        let deck = try #require(bundle.url(forResource: "problem-deck", withExtension: "pptx"),
                                "The test deck is missing from the UI test bundle.")
        return (deck, URL(fileURLWithPath: "/private/tmp/EverySlideUITests-\(UUID().uuidString)", isDirectory: true))
    }

    private func launch(mode: String, deck: URL, saveIn saved: URL, reports: String = "()") -> XCUIApplication {
        let app = XCUIApplication()
        app.launchArguments += [
            // UserDefaults read these before anything saved on the Mac.
            "-mode", mode,
            "-useAppleIntelligence", "NO",
            "-reportFormats", reports,
            "-setupDone", "YES",
            "-ApplePersistenceIgnoreState", "YES",
        ]
        app.launchEnvironment["EVERYSLIDE_UI_TESTING"] = "1"
        app.launchEnvironment["EVERYSLIDE_UI_TEST_OPEN"] = deck.path
        app.launchEnvironment["EVERYSLIDE_UI_TEST_EXPORT_FOLDER"] = saved.path
        // Opened under 0.2 s into the first test, EverySlide was closed after 30 s
        // in all 5 such runs on GitHub, and in none of the 7 that opened it later.
        RunLoop.current.run(until: Date().addingTimeInterval(1))
        app.launch()
        return app
    }

    /// Waits until the pinned primary button is the one for the expected
    /// step and can be pressed, then presses it. Several labels are allowed
    /// where the wording differs between builds (for example with and
    /// without an ellipsis when the step opens a dialog).
    private func pressNext(in app: XCUIApplication, expecting labels: [String], _ comment: Comment) {
        let next = app.buttons["step-next"].firstMatch
        #expect(next.waitForExistence(timeout: Self.workTimeout), comment)
        let labelled = app.buttons.matching(NSPredicate(format: "identifier == 'step-next' AND label IN %@", labels)).firstMatch
        #expect(labelled.waitForExistence(timeout: Self.workTimeout), comment)
        #expect(labelled.wait(for: \.isEnabled, toEqual: true, timeout: Self.workTimeout), comment)
        labelled.click()
    }

    /// Does something, then waits for the element to show something else.
    private func changes(_ element: XCUIElement, _ act: () -> Void) -> Bool {
        let old = "\(element.value ?? "")", deadline = Date().addingTimeInterval(10)
        act()
        while "\(element.value ?? "")" == old, Date() < deadline { RunLoop.current.run(until: Date().addingTimeInterval(0.2)) }
        return "\(element.value ?? "")" != old
    }

    /// Waits until the element is still, then scrolls it clear of the pinned
    /// buttons, which would take the click. Returns where it was.
    @discardableResult
    private func scrollClear(_ identifier: String, in app: XCUIApplication) -> CGRect {
        let element = app.descendants(matching: .any)[identifier].firstMatch
        var place = CGRect.null
        for _ in 0..<20 where place != element.frame {
            place = element.frame
            RunLoop.current.run(until: Date().addingTimeInterval(0.5))
        }
        let found = element.frame
        for _ in 0..<10 where element.frame.maxY > app.buttons["step-next"].firstMatch.frame.minY - 20 {
            app.scrollViews.containing(.any, identifier: identifier).firstMatch.scroll(byDeltaX: 0, deltaY: -200)
        }
        return found
    }

    /// The saved copy is a real PowerPoint package (a ZIP file) and the
    /// original deck is unchanged.
    private func checkSavedCopy(in saved: URL, original deck: URL, originalBytes: Data) throws {
        let copy = saved.appendingPathComponent("problem-deck-accessible.pptx")
        #expect(FileManager.default.fileExists(atPath: copy.path), "The accessible copy was not saved in the chosen folder.")
        let bytes = try Data(contentsOf: copy)
        #expect(bytes.prefix(4) == Data([0x50, 0x4B, 0x03, 0x04]), "The saved copy is not a .pptx (ZIP) file.")
        #expect(bytes != originalBytes, "The saved copy is identical to the original, so no fixes were applied.")
        #expect(try Data(contentsOf: deck) == originalBytes, "The original deck was changed.")
    }

    @Test("Review Each Change: import, choose fixes, preview and export")
    func reviewEachChange() throws {
        let (deck, saved) = try makeWorkFolder()
        let originalBytes = try Data(contentsOf: deck)
        let app = launch(mode: "pro", deck: deck, saveIn: saved, reports: "(html, csv)")
        defer { app.terminate() }

        // ⌘Z puts a switch back, and ⇧⌘Z changes it again.
        let fix = app.descendants(matching: .any)["fix-text-contrast"].firstMatch
        #expect(fix.waitForExistence(timeout: Self.workTimeout), "Choose fixes did not show the text contrast switch.")
        // The list still moves while suggestions start, and the pinned buttons
        // cover its end: wait until it is still, then scroll clear of them.
        let next = app.buttons["step-next"].firstMatch
        let found = scrollClear("fix-text-contrast", in: app)
        print("Switch found at \(found), now at \(fix.frame), buttons at \(next.frame)")
        #expect(changes(fix) { fix.click() }, "The text contrast switch did not change. Found at \(found), clicked at \(fix.frame), buttons at \(next.frame).")
        #expect(changes(fix) { app.typeKey("z", modifierFlags: .command) }, "⌘Z did not put the switch back.")
        #expect(changes(fix) { app.typeKey("z", modifierFlags: [.command, .shift]) }, "⇧⌘Z did not change the switch again.")
        #expect(changes(fix) { app.typeKey("z", modifierFlags: .command) }, "⌘Z did not put the switch back the second time.")

        // Import: the deck is checked, then the app moves on to Choose fixes.
        pressNext(in: app, expecting: ["Preview Changes"], "Choose fixes did not appear after the deck was checked.")
        // Preview: the fixed copy is made on the way in.
        // The sidebar, slides and buttons must all be inside the window: the
        // page once grew taller than it and pushed them out of sight.
        let back = app.buttons["step-back"].firstMatch
        let slide = app.buttons["preview-next-slide"].firstMatch
        let step = app.buttons["sidebar-step-3"].firstMatch
        #expect(slide.waitForExistence(timeout: Self.workTimeout), "The preview slides did not appear.")
        let window = app.windows.firstMatch.frame
        for element in [step, slide, back] {
            #expect(element.exists && window.contains(element.frame), "\(element) is outside the window in Preview.")
        }
        pressNext(in: app, expecting: ["Continue to Export"], "Preview did not finish.")
        // Export: the folder comes from the test, not the folder picker.
        pressNext(in: app, expecting: ["Export Accessible Copy", "Export Accessible Copy…"], "Export was not ready.")

        let heading = app.descendants(matching: .any)["saved-heading"].firstMatch
        #expect(heading.waitForExistence(timeout: Self.workTimeout), "The Accessible copy saved sheet did not appear.")
        try checkSavedCopy(in: saved, original: deck, originalBytes: originalBytes)
        let report = saved.appendingPathComponent("problem-deck-accessible.report.html")
        #expect(FileManager.default.fileExists(atPath: report.path), "The accessibility report was not saved next to the copy.")
        let table = saved.appendingPathComponent("problem-deck-accessible.report.csv")
        #expect(FileManager.default.fileExists(atPath: table.path), "The CSV report was not saved next to the copy.")

        // Done returns to the start, ready for the next deck.
        app.buttons["saved-done"].firstMatch.click()
        #expect(heading.waitForNonExistence(timeout: 10), "The saved sheet did not close.")
    }

    @Test("Automatic: import and save with no decisions")
    func automatic() throws {
        let (deck, saved) = try makeWorkFolder()
        let originalBytes = try Data(contentsOf: deck)
        let app = launch(mode: "automatic", deck: deck, saveIn: saved)
        defer { app.terminate() }

        // Automatic checks, writes titles and alt text, and fixes the deck,
        // then offers to save.
        // Suggestions are still unchecked, and the button works all the same.
        let save = app.buttons["step-next"].firstMatch
        #expect(save.waitForExistence(timeout: Self.workTimeout), "Automatic did not reach the ready screen.")
        #expect(save.wait(for: \.isEnabled, toEqual: true, timeout: Self.workTimeout), "The save button never became available.")

        // The sidebar opened with the file, and has Start Again.
        #expect(app.descendants(matching: .any)["sidebar-start-again"].firstMatch.exists, "The sidebar does not name the presentation.")
        save.click()

        let heading = app.descendants(matching: .any)["saved-heading"].firstMatch
        #expect(heading.waitForExistence(timeout: Self.workTimeout), "The Accessible copy saved sheet did not appear.")
        try checkSavedCopy(in: saved, original: deck, originalBytes: originalBytes)
        // No report unless the person asks for one.
        let report = saved.appendingPathComponent("problem-deck-accessible.report.html")
        #expect(!FileManager.default.fileExists(atPath: report.path), "A report was saved although it was not asked for.")
    }

    @Test("Automatic: Review Items opens Preview, its list works, and the checklist on Export leads back to it")
    func reviewFromAutomatic() throws {
        let (deck, saved) = try makeWorkFolder()
        let originalBytes = try Data(contentsOf: deck)
        let app = launch(mode: "automatic", deck: deck, saveIn: saved)
        defer { app.terminate() }

        let review = app.buttons["review-items"].firstMatch
        #expect(review.waitForExistence(timeout: Self.workTimeout), "Automatic did not offer to review the items.")
        #expect(review.wait(for: \.isEnabled, toEqual: true, timeout: Self.workTimeout), "The review button never became available.")
        review.click()
        let export = app.buttons.matching(NSPredicate(format: "identifier == 'step-next' AND label == 'Continue to Export'")).firstMatch
        #expect(export.waitForExistence(timeout: Self.workTimeout), "Preview did not open.")

        // The first item is open. Its answer moves on to the next, and can be undone.
        let count = app.descendants(matching: .any)["review-count"].firstMatch
        let main = app.buttons["review-main"].firstMatch
        #expect(main.waitForExistence(timeout: Self.workTimeout), "No item opened in the list.")
        #expect(app.descendants(matching: .any)["outline-line"].firstMatch.exists, "Nothing says what is outlined.")
        if !main.isEnabled {
            let field = app.textFields.firstMatch
            field.click()
            field.typeText("A test picture")
            #expect(main.wait(for: \.isEnabled, toEqual: true, timeout: 10), "Alt text could not be used once it was written.")
        }
        #expect(changes(count) { app.typeKey(.return, modifierFlags: .command) }, "⌘Return did not check the open item.")
        app.typeKey(.downArrow, modifierFlags: [.command, .option])
        #expect(changes(count) { app.typeKey("z", modifierFlags: .command) }, "⌘Z did not put the item back.")

        // On Export, a line under Before you share opens the same list with those items.
        #expect(export.wait(for: \.isEnabled, toEqual: true, timeout: Self.workTimeout), "Preview did not finish.")
        export.click()
        let reader = app.descendants(matching: .any)["checklist-screen-reader"].firstMatch
        #expect(reader.waitForExistence(timeout: Self.workTimeout), "Export did not open.")
        let place = scrollClear("checklist-screen-reader", in: app)
        #expect(changes(reader) { reader.click() }, "The screen reader line was not ticked. Found at \(place), clicked at \(reader.frame).")
        app.descendants(matching: .any)["checklist-others"].firstMatch.click()
        #expect(main.waitForExistence(timeout: Self.workTimeout), "The other items did not open in Preview.")
        #expect(changes(count) { main.click() }, "The open item was not checked.")

        pressNext(in: app, expecting: ["Continue to Export"], "Preview did not finish.")
        pressNext(in: app, expecting: ["Export Accessible Copy", "Export Accessible Copy…"], "Export was not ready.")
        #expect(app.descendants(matching: .any)["saved-heading"].firstMatch.waitForExistence(timeout: Self.workTimeout), "The Accessible copy saved sheet did not appear.")
        try checkSavedCopy(in: saved, original: deck, originalBytes: originalBytes)
    }

    @Test("Shortcuts: the action saves a copy beside the original, with its suggestions as comments")
    func shortcut() throws {
        let (fixture, saved) = try makeWorkFolder()
        let originalBytes = try Data(contentsOf: fixture)
        let app = XCUIApplication()
        app.launchArguments += ["-useAppleIntelligence", "NO", "-setupDone", "YES", "-defaultExportFormat", "pptx", "-ApplePersistenceIgnoreState", "YES"]
        app.launchEnvironment["EVERYSLIDE_UI_TESTING"] = "1"
        app.launchEnvironment["EVERYSLIDE_UI_TEST_SHORTCUT"] = fixture.path
        app.launchEnvironment["EVERYSLIDE_UI_TEST_EXPORT_FOLDER"] = saved.path
        app.launch()
        defer { app.terminate() }

        let copy = saved.appendingPathComponent("problem-deck-accessible.pptx")
        let problem = saved.appendingPathComponent("error.txt")
        let deadline = Date().addingTimeInterval(Self.workTimeout)
        while !FileManager.default.fileExists(atPath: copy.path), !FileManager.default.fileExists(atPath: problem.path), Date() < deadline {
            RunLoop.current.run(until: Date().addingTimeInterval(0.5))
        }
        #expect(!FileManager.default.fileExists(atPath: problem.path), "The action failed: \((try? String(contentsOf: problem, encoding: .utf8)) ?? "")")
        try checkSavedCopy(in: saved, original: saved.appendingPathComponent("problem-deck.pptx"), originalBytes: originalBytes)
        // No one checks this copy before it is saved. File names in a ZIP can be read as they are.
        #expect(try Data(contentsOf: copy).range(of: Data("ppt/comments/".utf8)) != nil, "The suggestions were not left as comments.")
    }

    @Test("A folder: every presentation in it is copied for every profile")
    func folderForEveryProfile() throws {
        let (deck, saved) = try makeWorkFolder()
        let originalBytes = try Data(contentsOf: deck)
        let app = launch(mode: "automatic", deck: deck.deletingLastPathComponent(), saveIn: saved)
        defer { app.terminate() }

        let all = app.buttons["select-all-profiles"].firstMatch
        #expect(all.waitForExistence(timeout: Self.workTimeout), "The screen that sets up copies did not appear.")
        all.click()
        pressNext(in: app, expecting: ["Make Copies"], "The folder was not searched.")
        pressNext(in: app, expecting: ["Done"], "The copies were not finished.")

        let folder = saved.appendingPathComponent("EverySlide copies")
        let profiles = try FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)
        #expect(profiles.count >= 10, "There is not a folder for each profile: \(profiles.map(\.lastPathComponent))")
        for profile in profiles {
            let copies = try FileManager.default.contentsOfDirectory(at: profile, includingPropertiesForKeys: nil)
            #expect(copies.contains { $0.lastPathComponent.hasPrefix("problem-deck-accessible-") }, "\(profile.lastPathComponent) has no copy.")
        }
        #expect(try Data(contentsOf: deck) == originalBytes, "The original deck was changed.")
    }

    @Test("Setup: the questions run in order, a choice can be changed, and it closes")
    func setup() {
        let app = XCUIApplication()
        // The answers shown are the ones already in use, and none is changed.
        app.launchArguments += ["-setupDone", "NO", "-ApplePersistenceIgnoreState", "YES"]
        app.launchEnvironment["EVERYSLIDE_UI_TESTING"] = "1"
        app.launch()
        defer { app.terminate() }

        let next = app.buttons["setup-next"].firstMatch
        #expect(next.waitForExistence(timeout: 30), "The setup did not open for a new person.")
        #expect(!app.buttons["setup-back"].exists, "The first question has nothing to go back to.")
        let fonts = app.descendants(matching: .any)["setup-install-fonts"].firstMatch
        let textSize = app.descendants(matching: .any)["setup-text-size"].firstMatch
        #expect(textSize.exists, "The first page has no text size.")
        #expect(fonts.waitForExistence(timeout: 10), "The font question does not offer to install the fonts.")
        // Off, so that the test puts nothing in the Fonts folder.
        #expect(changes(fonts) { fonts.click() }, "The font switch did not change.")
        for _ in 0..<4 { next.click() }
        // The summary asks nothing, so there is nothing left to skip.
        #expect(app.buttons["setup-skip"].waitForNonExistence(timeout: 10), "The summary did not appear.")
        #expect(textSize.exists, "The summary has no text size.")
        app.buttons["setup-change-level"].firstMatch.click()
        #expect(app.buttons["setup-skip"].waitForExistence(timeout: 10), "Change… did not go back to the question.")
        next.click()
        #expect(app.buttons["setup-skip"].waitForNonExistence(timeout: 10), "Done did not go back to the summary.")
        next.click()
        #expect(next.waitForNonExistence(timeout: 10), "The setup did not close.")
    }
}
