# A reproducible presentation accessibility checker benchmark

Run every checker on the same deck, score them the same way, and publish enough detail for someone else to repeat the test.

Open UX Tools · Updated 30 December 2026

A feature list tells you what a checker looks for. It does not tell you how often the checker is right. To find that out, run each tool on a deck whose faults you already know, then count what it finds, what it misses and how much work it leaves you.

We publish a deck you can start with. It was made to test EverySlide during development, so it may favour EverySlide, and it is not a representative sample of real slides. We have published no comparative results. For a benchmark that other people should trust, use independent decks and independent reviewers.

## Get a deck with known faults

Download [problem-deck.pptx](https://github.com/Chris210/OpenUXTools/raw/refs/heads/main/tools/accessible-slides/engine/test/fixtures/problem-deck.pptx), or build your own from made-up content. Never use confidential slides in a public benchmark. Before you run anything, go through the deck by hand and list each fault with its slide number. That list is your ground truth, and every score depends on it.

## Run the test

1. Write down the deck version, file format, operating system, tool version, settings and date.
2. For EverySlide, add the preset, the mode and the WCAG level. They change the result: one 63-slide lecture gave 631 changes in Automatic and 633 in Review Each Change, because Automatic leaves out the least certain picture descriptions.
3. Give each tool a fresh copy of the deck. Score detection, suggestions and edits separately.
4. Count the true findings, the known faults it missed and the false alarms. Where a finding is arguable, ask a second reviewer to decide.
5. Open the repaired file. A repair that breaks the layout or changes the meaning is a failure, whatever the report says.
6. Time the review, including the checks you do with a screen reader.
7. Publish the deck, the fault list, the settings and the result for each fault.

## What to record for each fault

| Field | What to write |
| --- | --- |
| Fault | Slide number, object and WCAG criterion |
| Detection | Found, missed, unclear or not supported |
| Repair | Correct, partial, wrong or none offered |
| Side effects | Any change to content, layout or navigation |
| Work left | What a person still had to do, and how long it took |

## Sources and further reading

- [EverySlide: documented capabilities, source and limitations](https://github.com/Chris210/OpenUXTools/blob/main/tools/accessible-slides/README.md)
- [W3C: Applying WCAG 2 to non-web documents and software (WCAG2ICT)](https://www.w3.org/TR/wcag2ict-22/)
- [Microsoft: Make PowerPoint presentations accessible](https://support.microsoft.com/en-gb/accessibility/powerpoint/make-your-powerpoint-presentations-accessible-to-people-with-disabilities)

## Related guides

- [Best PowerPoint accessibility checkers for Mac: how to choose](choosing-an-accessibility-checker.md)
- [EverySlide WCAG 2.2 coverage matrix: checks, fixes and manual review](wcag-coverage-matrix.md)
- [Before-and-after PowerPoint accessibility examples](before-after-slide-accessibility.md)

[Download EverySlide for Mac](https://openuxtools.gumroad.com/l/EverySlide?utm_source=github&utm_medium=referral&utm_campaign=everyslide_discovery&utm_content=accessibility-checker-benchmark) · [Web version of this guide](https://chris210.github.io/OpenUXTools/everyslide/guides/accessibility-checker-benchmark/)
