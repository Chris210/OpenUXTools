# Contributing to EverySlide

Please follow the project-wide [contributing guide](../../CONTRIBUTING.md). Points specific to this tool:

- **Checks and wording live in the engine** (`engine/src/catalogue.ts`), not in Swift. The Mac app and the future Tauri app both read them from there.
- **After changing the engine**, run `npm test -w @openuxtools/accessible-slides`. It rebuilds `engine.js`, copies it into the Xcode project and runs the tests. Commit the updated `macos/AccessibleSlides/Resources/engine.js`; the checks on GitHub fail if it is out of date.
- **Mac app changes** must pass the build and tests in `.github/workflows/mac.yml`, including the on-screen tests, before they are merged. A maintainer runs them on a Mac or starts them on GitHub (Actions › Mac app › Run workflow), so a pull request does not need your own Mac.
- **Never guess.** If a colour, size or style cannot be worked out with confidence, leave the content alone.
- **Never overwrite the original file**, and never mark automatically written alt text or titles as reviewed.
- **Cite sources.** A new check that encodes a UX method or guideline needs a published source in the README. A threshold chosen for this tool must say so.
- **Swift files** go in `macos/AccessibleSlides/`. The Xcode project uses folder-synchronised groups, so new files in that folder are picked up without editing the project.
- **UK English** in interface text, comments and documentation. Mac buttons use title case, as Apple's Human Interface Guidelines ask.
