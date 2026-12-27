# A reproducible presentation accessibility checker benchmark

Use a common test deck and transparent scoring method to evaluate PowerPoint accessibility tools without invented results.

Open UX Tools · Updated 27 December 2026

An accessibility checker benchmark should test detection quality, repair quality and review effort on the same input files. Open UX Tools makes a PowerPoint fixture available in the EverySlide engine tests. It contains deliberate problems for development testing; it is not a representative dataset or evidence of independent comparative performance.

## Start with a reproducible fixture
Download the existing [problem-deck.pptx](https://github.com/Chris210/OpenUXTools/raw/refs/heads/main/tools/accessible-slides/engine/test/fixtures/problem-deck.pptx) from the open-source repository, or build a separate synthetic deck with known issues. Never use confidential material for a public benchmark. Inspect the input and create a ground-truth list of each problem and its location.

## Protocol
1. Record test deck revision, file format, operating system, app version, tool configuration and test date.
2. For EverySlide, also record the preset, the mode and the WCAG level. The same 63-slide lecture gave 631 changes in Automatic and 633 in Review Each Change, because Automatic leaves out the least certain picture descriptions.
3. Run each tool on equivalent untouched copies. Separate detection, suggestions and edits.
4. Record true detections, missed known issues and findings that are not actually problems. Have a second reviewer resolve ambiguity if possible.
5. Inspect output against the ground truth: did the repair preserve meaning, formatting, file structure and usable navigation?
6. Record time spent reviewing and resolving issues. Include manual checks with assistive technologies on the actual output.
7. Publish the inputs, expected findings, tool settings, per-issue results and unresolved differences so others can repeat the test.

## Suggested result fields
| Field | Example description |
| --- | --- |
| Known issue ID | Slide number, object and criterion |
| Detection | Found, missed, ambiguous or not supported |
| Repair | Correct, partial, wrong, no automatic fix |
| Fidelity | Change to content, visual layout or navigation |
| Review | Remaining human work and time |

No comparative benchmark results are claimed here. The fixture is created by the project and may favour its test coverage; use independent decks and reviewers in a credible evaluation.

## Sources and further reading

- [EverySlide: documented capabilities, source and limitations](https://github.com/Chris210/OpenUXTools/blob/main/tools/accessible-slides/README.md)
- [W3C: Applying WCAG 2 to non-web documents and software (WCAG2ICT)](https://www.w3.org/TR/wcag2ict-22/)
- [Microsoft: Make PowerPoint presentations accessible](https://support.microsoft.com/en-gb/accessibility/powerpoint/make-your-powerpoint-presentations-accessible-to-people-with-disabilities)

## Related guides

- [Best PowerPoint accessibility checkers for Mac: how to choose](choosing-an-accessibility-checker.md)
- [EverySlide WCAG 2.2 coverage matrix: checks, fixes and manual review](wcag-coverage-matrix.md)
- [Before-and-after PowerPoint accessibility examples](before-after-slide-accessibility.md)

[Download EverySlide for Mac](https://openuxtools.gumroad.com/l/EverySlide?utm_source=github&utm_medium=referral&utm_campaign=everyslide_discovery&utm_content=accessibility-checker-benchmark) · [Web version of this guide](https://chris210.github.io/OpenUXTools/everyslide/guides/accessibility-checker-benchmark/)
