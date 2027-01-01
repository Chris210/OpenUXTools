// SPDX-License-Identifier: GPL-3.0-or-later
// UI tests for EverySlide's whole journey, from opening a deck to saving the
// accessible copy, in both modes. Written with XCTest, not Swift Testing:
// in Xcode 27.3 Swift Testing can start a test inside XCTest's own 30 second
// wait, and the test is then cut off when that wait ends
// (https://developer.apple.com/forums/thread/865429).
//
// The app is launched with environment variables that open the test deck
// and name the folder to save in (see UITestSupport.swift, Debug builds
// only), because a UI test cannot use Finder or the folder picker. Buttons
// are found by accessibility identifiers, which are not translated, so the
// tests pass whatever language the Mac uses. Apple Intelligence is turned
// off, and the run has empty settings of its own, so results do not depend on
// the Mac and nobody's settings are changed.
//
// Run in Xcode with Product › Test (⌘U), or from Terminal in
// tools/accessible-slides/macos:
//   xcodebuild test -project EverySlide.xcodeproj -scheme AccessibleSlides \
//     -destination 'platform=macOS' -only-testing:EverySlideUITests

import XCTest

@MainActor
final class ImportToExportUITests: XCTestCase {
    /// How long the engine may take to check or fix the deck.
    private static let workTimeout: TimeInterval = 120

    /// The test deck, and a new folder for the accessible copy. Neither is in
    /// this runner's own container: macOS stops other apps reading there. The
    /// runner cannot write anywhere else, so EverySlide makes the folder.
    // shortcut: the folder is left for macOS to clear from /tmp, tidy it in the app if the copies get large.
    private func makeWorkFolder() throws -> (deck: URL, saved: URL) {
        let bundle = Bundle(for: Self.self)
        let deck = try XCTUnwrap(bundle.url(forResource: "problem-deck", withExtension: "pptx"),
                                 "The test deck is missing from the UI test bundle.")
        return (deck, URL(fileURLWithPath: "/private/tmp/EverySlideUITests-\(UUID().uuidString)", isDirectory: true))
    }

    private func launch(mode: String, deck: URL, saveIn saved: URL, reports: String = "()", profiles: String = "[]") -> XCUIApplication {
        let app = XCUIApplication()
        app.launchArguments += [
            // UserDefaults read these before anything saved on the Mac.
            "-mode", mode,
            "-useAppleIntelligence", "NO",
            "-reportFormats", reports,
            "-setupDone", "YES",
            // Whatever is chosen on this Mac. None means one profile.
            "-chosenProfiles", "<\(Data(profiles.utf8).map { String(format: "%02x", $0) }.joined())>",
            "-ApplePersistenceIgnoreState", "YES",
        ]
        app.launchEnvironment["EVERYSLIDE_UI_TESTING"] = "1"
        app.launchEnvironment["EVERYSLIDE_UI_TEST_OPEN"] = deck.path
        app.launchEnvironment["EVERYSLIDE_UI_TEST_EXPORT_FOLDER"] = saved.path
        app.launch()
        return app
    }

    /// Waits until the pinned primary button is the one for the expected
    /// step and can be pressed, then presses it. Several labels are allowed
    /// where the wording differs between builds (for example with and
    /// without an ellipsis when the step opens a dialog).
    private func pressNext(in app: XCUIApplication, expecting labels: [String], _ comment: String) {
        let next = app.buttons["step-next"].firstMatch
        XCTAssert(next.waitForExistence(timeout: Self.workTimeout), comment)
        let labelled = app.buttons.matching(NSPredicate(format: "identifier == 'step-next' AND label IN %@", labels)).firstMatch
        XCTAssert(labelled.waitForExistence(timeout: Self.workTimeout), comment)
        XCTAssert(labelled.wait(for: \.isEnabled, toEqual: true, timeout: Self.workTimeout), comment)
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
        XCTAssert(FileManager.default.fileExists(atPath: copy.path), "The accessible copy was not saved in the chosen folder.")
        let bytes = try Data(contentsOf: copy)
        XCTAssert(bytes.prefix(4) == Data([0x50, 0x4B, 0x03, 0x04]), "The saved copy is not a .pptx (ZIP) file.")
        XCTAssert(bytes != originalBytes, "The saved copy is identical to the original, so no fixes were applied.")
        XCTAssert(try Data(contentsOf: deck) == originalBytes, "The original deck was changed.")
    }

    /// Review Each Change: import, choose profiles and fixes, preview and export.
    func testReviewEachChange() throws {
        let (deck, saved) = try makeWorkFolder()
        let originalBytes = try Data(contentsOf: deck)
        let app = launch(mode: "pro", deck: deck, saveIn: saved, reports: "(html, csv)")
        defer { app.terminate() }

        pressNext(in: app, expecting: ["Continue"], "The profiles were not asked for after the import.")
        // ⌘Z puts a switch back, and ⇧⌘Z changes it again.
        let fix = app.descendants(matching: .any)["fix-text-contrast"].firstMatch
        XCTAssert(fix.waitForExistence(timeout: Self.workTimeout), "Choose fixes did not show the text contrast switch.")
        // The list still moves while suggestions start, and the pinned buttons
        // cover its end: wait until it is still, then scroll clear of them.
        let next = app.buttons["step-next"].firstMatch
        let found = scrollClear("fix-text-contrast", in: app)
        print("Switch found at \(found), now at \(fix.frame), buttons at \(next.frame)")
        XCTAssert(changes(fix) { fix.click() }, "The text contrast switch did not change. Found at \(found), clicked at \(fix.frame), buttons at \(next.frame).")
        XCTAssert(changes(fix) { app.typeKey("z", modifierFlags: .command) }, "⌘Z did not put the switch back.")
        XCTAssert(changes(fix) { app.typeKey("z", modifierFlags: [.command, .shift]) }, "⇧⌘Z did not change the switch again.")
        XCTAssert(changes(fix) { app.typeKey("z", modifierFlags: .command) }, "⌘Z did not put the switch back the second time.")

        // Import: the deck is checked, then the app moves on to Choose fixes.
        pressNext(in: app, expecting: ["Preview Changes"], "Choose fixes did not appear after the deck was checked.")
        // Preview: the fixed copy is made on the way in.
        // The sidebar, slides and buttons must all be inside the window: the
        // page once grew taller than it and pushed them out of sight.
        let back = app.buttons["step-back"].firstMatch
        let slide = app.buttons["preview-next-slide"].firstMatch
        let step = app.buttons["sidebar-step-4"].firstMatch
        XCTAssert(slide.waitForExistence(timeout: Self.workTimeout), "The preview slides did not appear.")
        let window = app.windows.firstMatch.frame
        for element in [step, slide, back] {
            XCTAssert(element.exists && window.contains(element.frame), "\(element) is outside the window in Preview.")
        }
        // The View menu changes the slide, as the buttons beside it do.
        app.typeKey("[", modifierFlags: [.command, .option])
        let second = app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH 'Slide 2 of' OR value BEGINSWITH 'Slide 2 of'")).firstMatch
        XCTAssert(second.waitForNonExistence(timeout: 10), "⌥⌘[ did not go to the first slide.")
        app.menuBars.menuBarItems["View"].click()
        app.menuBars.menuItems["Next Slide"].click()
        XCTAssert(second.waitForExistence(timeout: 10), "View › Next Slide did not change the slide.")
        pressNext(in: app, expecting: ["Continue to Export"], "Preview did not finish.")
        // Export, from the File menu: the folder comes from the test, not the folder picker.
        let export = app.buttons.matching(NSPredicate(format: "identifier == 'step-next' AND label BEGINSWITH 'Export Accessible Copy'")).firstMatch
        XCTAssert(export.waitForExistence(timeout: Self.workTimeout) && export.wait(for: \.isEnabled, toEqual: true, timeout: Self.workTimeout), "Export was not ready.")
        app.menuBars.menuBarItems["File"].click()
        app.menuBars.menuItems["Export…"].click()

        let heading = app.descendants(matching: .any)["saved-heading"].firstMatch
        XCTAssert(heading.waitForExistence(timeout: Self.workTimeout), "The Accessible copy saved sheet did not appear.")
        try checkSavedCopy(in: saved, original: deck, originalBytes: originalBytes)
        let report = saved.appendingPathComponent("problem-deck-accessible.report.html")
        XCTAssert(FileManager.default.fileExists(atPath: report.path), "The accessibility report was not saved next to the copy.")
        let table = saved.appendingPathComponent("problem-deck-accessible.report.csv")
        XCTAssert(FileManager.default.fileExists(atPath: table.path), "The CSV report was not saved next to the copy.")

        // Done returns to the start, ready for the next deck.
        app.buttons["saved-done"].firstMatch.click()
        XCTAssert(heading.waitForNonExistence(timeout: 10), "The saved sheet did not close.")
    }

    /// Review Each Change: every profile ticked is on Export, with one copy for them all.
    func testReviewForEveryProfile() throws {
        let (deck, saved) = try makeWorkFolder()
        let originalBytes = try Data(contentsOf: deck)
        let app = launch(mode: "pro", deck: deck, saveIn: saved)
        defer { app.terminate() }

        let all = app.buttons["select-all-profiles"].firstMatch
        XCTAssert(all.waitForExistence(timeout: Self.workTimeout), "The profiles were not asked for after the import.")
        all.click()
        pressNext(in: app, expecting: ["Continue"], "The profiles could not be used.")
        pressNext(in: app, expecting: ["Preview Changes"], "Choose fixes did not appear.")
        pressNext(in: app, expecting: ["Continue to Export"], "Preview did not finish.")
        let together = app.descendants(matching: .any)["export-all-profiles"].firstMatch
        XCTAssert(together.waitForExistence(timeout: Self.workTimeout), "Export has no copy for all the profiles.")
        let each = app.descendants(matching: .any).matching(identifier: "export-profile")
        XCTAssert(each.count >= 9, "Export lists only \(each.count) profiles.")
        // One left out is not saved.
        let expected = each.count
        each.firstMatch.click()
        pressNext(in: app, expecting: ["Export Copies…"], "Export was not ready.")
        XCTAssert(app.descendants(matching: .any)["saved-heading"].firstMatch.waitForExistence(timeout: Self.workTimeout), "The saved sheet did not appear.")

        let copies = try FileManager.default.contentsOfDirectory(at: saved.appendingPathComponent("EverySlide copies"), includingPropertiesForKeys: nil)
        XCTAssert(copies.count == expected, "\(expected) copies were expected: \(copies.map(\.lastPathComponent))")
        // Each has its own changes, so no two of the needs give the same file.
        let bytes = try copies.map { try Data(contentsOf: $0) }
        XCTAssert(bytes.allSatisfy { $0.prefix(2) == Data([0x50, 0x4B]) } && Set(bytes).count > 1, "The copies are all the same.")
        XCTAssert(try Data(contentsOf: deck) == originalBytes, "The original deck was changed.")
    }

    /// Automatic: one presentation is copied and listed as a folder is, with nothing to set up.
    func testAutomatic() throws {
        let (deck, saved) = try makeWorkFolder()
        let originalBytes = try Data(contentsOf: deck)
        let app = launch(mode: "automatic", deck: deck, saveIn: saved)
        defer { app.terminate() }

        let done = app.buttons.matching(NSPredicate(format: "identifier == 'step-next' AND label == 'Done'")).firstMatch
        XCTAssert(done.waitForExistence(timeout: Self.workTimeout), "The copy was not finished.")
        let copies = saved.appendingPathComponent("EverySlide copies")
        try checkSavedCopy(in: copies, original: deck, originalBytes: originalBytes)
        // One copy, with no report or folder for the profile beside it.
        XCTAssert(try FileManager.default.contentsOfDirectory(atPath: copies.path) == ["problem-deck-accessible.pptx"], "Something else was saved with the copy.")
        // The EverySlide menu, in Chris's order. The first menu is Apple's. Dividers have no title.
        let menu = app.menuBars.menuBarItems.element(boundBy: 1).menuItems.allElementsBoundByIndex.map(\.title)
        print("EverySlide menu: \(menu)")
        XCTAssertEqual(menu.prefix(10), ["About EverySlide", "Check for Updates…", "", "Settings…", "Set Up EverySlide…", "", "Share EverySlide…", "Support EverySlide", "", "Services"])
        done.click()
        XCTAssert(app.buttons["choose-one"].firstMatch.waitForExistence(timeout: 10), "Done did not go back to the start page.")
    }

    /// Automatic: each profile in Settings gets a copy of its own, to open or preview, and none is for them all.
    func testAutomaticForSeveralProfiles() throws {
        let (deck, saved) = try makeWorkFolder()
        let originalBytes = try Data(contentsOf: deck)
        let ids = ["low-vision", "dyslexia-university", "autism-university"]
        let app = launch(mode: "automatic", deck: deck, saveIn: saved, profiles: "[\(ids.map { #"{"preset":{"_0":"\#($0)"}}"# }.joined(separator: ","))]")
        defer { app.terminate() }

        let done = app.buttons.matching(NSPredicate(format: "identifier == 'step-next' AND label == 'Done'")).firstMatch
        XCTAssert(done.waitForExistence(timeout: Self.workTimeout), "The copies were not finished.")
        let folders = try FileManager.default.contentsOfDirectory(at: saved.appendingPathComponent("EverySlide copies"), includingPropertiesForKeys: nil)
        XCTAssert(folders.count == ids.count, "There is not one folder for each profile: \(folders.map(\.lastPathComponent))")
        let copies = try folders.flatMap { try FileManager.default.contentsOfDirectory(at: $0, includingPropertiesForKeys: nil) }
        XCTAssert(copies.count == ids.count, "There is not one copy for each profile: \(copies.map(\.lastPathComponent))")
        XCTAssert(Set(try copies.map { try Data(contentsOf: $0) }).count == ids.count, "Two copies are the same.")
        XCTAssert(try Data(contentsOf: deck) == originalBytes, "The original deck was changed.")
        XCTAssert(app.buttons.matching(identifier: "open-copy").count == ids.count, "Not every copy has an Open button.")
        XCTAssert(app.buttons.matching(identifier: "preview-copy").count == ids.count, "Not every copy has a Preview button.")
    }

    /// Automatic: a saved copy opens in Preview and leads back to the list. Review Items
    /// opens Review Each Change, its list works, and the checklist on Export leads back to it.
    func testReviewFromAutomatic() throws {
        let (deck, saved) = try makeWorkFolder()
        let originalBytes = try Data(contentsOf: deck)
        let app = launch(mode: "automatic", deck: deck, saveIn: saved)
        defer { app.terminate() }

        let preview = app.buttons["preview-copy"].firstMatch
        XCTAssert(preview.waitForExistence(timeout: Self.workTimeout), "The saved copy has no Preview button.")
        preview.click()
        // The copy is made already, so nothing is checked or made again.
        XCTAssert(app.buttons["review-items"].firstMatch.waitForExistence(timeout: 5), "The finished copy did not open straight away.")
        // The sidebar opened with the file, and has Start Again.
        XCTAssert(app.descendants(matching: .any)["sidebar-start-again"].firstMatch.exists, "The sidebar does not name the presentation.")
        pressNext(in: app, expecting: ["Back to Copies"], "An unchanged copy was offered for export again.")
        XCTAssert(preview.waitForExistence(timeout: 10), "Back did not return to the list of copies.")
        preview.click()

        let review = app.buttons["review-items"].firstMatch
        XCTAssert(review.waitForExistence(timeout: Self.workTimeout), "Automatic did not offer to review the items.")
        XCTAssert(review.wait(for: \.isEnabled, toEqual: true, timeout: Self.workTimeout), "The review button never became available.")
        review.click()
        let export = app.buttons.matching(NSPredicate(format: "identifier == 'step-next' AND label == 'Continue to Export'")).firstMatch
        XCTAssert(export.waitForExistence(timeout: Self.workTimeout), "Preview did not open.")

        // The first item is open. Its answer moves on to the next, and can be undone.
        let count = app.descendants(matching: .any)["review-count"].firstMatch
        let main = app.buttons["review-main"].firstMatch
        XCTAssert(main.waitForExistence(timeout: Self.workTimeout), "No item opened in the list.")
        XCTAssert(app.descendants(matching: .any)["outline-line"].firstMatch.exists, "Nothing says what is outlined.")
        if !main.isEnabled {
            let field = app.textFields.firstMatch
            field.click()
            field.typeText("A test picture")
            XCTAssert(main.wait(for: \.isEnabled, toEqual: true, timeout: 10), "Alt text could not be used once it was written.")
        }
        XCTAssert(changes(count) { app.typeKey(.return, modifierFlags: .command) }, "⌘Return did not check the open item.")
        app.typeKey(.downArrow, modifierFlags: [.command, .option])
        XCTAssert(changes(count) { app.typeKey("z", modifierFlags: .command) }, "⌘Z did not put the item back.")

        // On Export, a line under Before you share opens the same list with those items.
        XCTAssert(export.wait(for: \.isEnabled, toEqual: true, timeout: Self.workTimeout), "Preview did not finish.")
        export.click()
        let reader = app.descendants(matching: .any)["checklist-screen-reader"].firstMatch
        XCTAssert(reader.waitForExistence(timeout: Self.workTimeout), "Export did not open.")
        let place = scrollClear("checklist-screen-reader", in: app)
        XCTAssert(changes(reader) { reader.click() }, "The screen reader line was not ticked. Found at \(place), clicked at \(reader.frame).")
        app.descendants(matching: .any)["checklist-others"].firstMatch.click()
        XCTAssert(main.waitForExistence(timeout: Self.workTimeout), "The other items did not open in Preview.")
        XCTAssert(changes(count) { main.click() }, "The open item was not checked.")

        pressNext(in: app, expecting: ["Continue to Export"], "Preview did not finish.")
        pressNext(in: app, expecting: ["Export Accessible Copy", "Export Accessible Copy…"], "Export was not ready.")
        XCTAssert(app.descendants(matching: .any)["saved-heading"].firstMatch.waitForExistence(timeout: Self.workTimeout), "The Accessible copy saved sheet did not appear.")
        try checkSavedCopy(in: saved, original: deck, originalBytes: originalBytes)
        app.buttons["saved-done"].firstMatch.click()
        XCTAssert(preview.waitForExistence(timeout: 10), "Done did not return to the list of copies.")
    }

    /// Shortcuts: the action saves a copy beside the original, with its suggestions as comments.
    func testShortcut() throws {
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
        XCTAssert(!FileManager.default.fileExists(atPath: problem.path), "The action failed: \((try? String(contentsOf: problem, encoding: .utf8)) ?? "")")
        try checkSavedCopy(in: saved, original: saved.appendingPathComponent("problem-deck.pptx"), originalBytes: originalBytes)
        // No one checks this copy before it is saved. File names in a ZIP can be read as they are.
        XCTAssert(try Data(contentsOf: copy).range(of: Data("ppt/comments/".utf8)) != nil, "The suggestions were not left as comments.")
    }

    /// A folder: every presentation in it is copied for every profile.
    func testFolderForEveryProfile() throws {
        let (deck, saved) = try makeWorkFolder()
        let originalBytes = try Data(contentsOf: deck)
        let app = launch(mode: "pro", deck: deck.deletingLastPathComponent(), saveIn: saved)
        defer { app.terminate() }

        let all = app.buttons["select-all-profiles"].firstMatch
        XCTAssert(all.waitForExistence(timeout: Self.workTimeout), "The screen that sets up copies did not appear.")
        all.click()
        pressNext(in: app, expecting: ["Make Copies"], "The folder was not searched.")
        pressNext(in: app, expecting: ["Done"], "The copies were not finished.")

        let folder = saved.appendingPathComponent("EverySlide copies")
        let profiles = try FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)
        // Nine come with EverySlide, and one is for them all.
        XCTAssert(profiles.count == 10, "There is not a folder for each profile: \(profiles.map(\.lastPathComponent))")
        for profile in profiles {
            let copies = try FileManager.default.contentsOfDirectory(at: profile, includingPropertiesForKeys: nil)
            XCTAssert(copies.contains { $0.lastPathComponent.hasPrefix("problem-deck-accessible") }, "\(profile.lastPathComponent) has no copy.")
        }
        XCTAssert(try Data(contentsOf: deck) == originalBytes, "The original deck was changed.")
    }

    /// Setup: the questions run in order, a choice can be changed, and it closes.
    func testSetup() {
        let app = XCUIApplication()
        app.launchArguments += ["-setupDone", "NO", "-ApplePersistenceIgnoreState", "YES"]
        app.launchEnvironment["EVERYSLIDE_UI_TESTING"] = "1"
        app.launch()
        defer { app.terminate() }

        let next = app.buttons["setup-next"].firstMatch
        XCTAssert(next.waitForExistence(timeout: 30), "The setup did not open for a new person.")
        XCTAssert(!app.buttons["setup-back"].exists, "The first question has nothing to go back to.")
        let fonts = app.descendants(matching: .any)["setup-install-fonts"].firstMatch
        let textSize = app.descendants(matching: .any)["setup-text-size"].firstMatch
        XCTAssert(textSize.exists, "The first page has no text size.")
        XCTAssert(fonts.waitForExistence(timeout: 10), "The font question does not offer to install the fonts.")
        // Off, so that the test puts nothing in the Fonts folder.
        XCTAssert(changes(fonts) { fonts.click() }, "The font switch did not change.")
        for _ in 0..<4 { next.click() }
        // The summary asks nothing, so there is nothing left to skip.
        XCTAssert(app.buttons["setup-skip"].waitForNonExistence(timeout: 10), "The summary did not appear.")
        XCTAssert(textSize.exists, "The summary has no text size.")
        app.buttons["setup-change-level"].firstMatch.click()
        XCTAssert(app.buttons["setup-skip"].waitForExistence(timeout: 10), "Change… did not go back to the question.")
        next.click()
        XCTAssert(app.buttons["setup-skip"].waitForNonExistence(timeout: 10), "Done did not go back to the summary.")
        next.click()
        XCTAssert(next.waitForNonExistence(timeout: 10), "The setup did not close.")
    }
}
