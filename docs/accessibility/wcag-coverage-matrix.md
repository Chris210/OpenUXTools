# EverySlide WCAG 2.2 coverage matrix: checks, fixes and manual review

Which WCAG 2.2 criteria EverySlide checks, what it does about each one, and what it leaves to you.

Open UX Tools · Updated 1 January 2027

EverySlide 2.0.0 makes 17 checks at level AA, its default. They cover parts of the 18 WCAG 2.2 criteria below, for supported PowerPoint content. Some checks make or suggest a change. Others only flag a problem. The last column is the work that stays with you, and passing every check does not mean that a deck conforms to WCAG.

## Checks at level AA

| Criterion | What EverySlide does | What you check |
| --- | --- | --- |
| 1.4.3 Text contrast | Adjusts supported text colours against known backgrounds. Measures text over pictures, gradients and styled tables. Lists text it cannot settle, such as text over a video | Gradients, photos and how the slide looks |
| 1.4.11 Non-text contrast | Improves supported outlines and lines | Graphics that carry meaning, and the colours beside them |
| 1.4.1 Use of colour | Flags charts without data labels | That colour is never the only cue |
| 1.1.1 Non-text content | Suggests alternative text for images or marks decoration. Lists drawings with no description, and grouped shapes that look like a diagram | That each description is right |
| 1.3.2 Meaningful sequence | Keeps an order that already reads sensibly. Otherwise proposes one, and preserves overlaps. Lets you change the order of each slide | The order, with a screen reader |
| 1.3.1 Structure and relationships | Converts eligible typed bullets and numbers to real lists. Turns on table header rows where supported. Lists merged cells | List levels, tables and headings |
| 1.2.2 Captions (prerecorded) | Lists videos without captions, and adds the captions you write, choose or check | The captions themselves |
| 2.4.2 Titles | Suggests missing titles, replaces leftover template titles and makes repeated ones different | That each title fits its slide |
| 2.4.4 Link purpose | Flags vague links | Rewrite them to say where they go |
| 2.2.2 Pause, stop, hide | Removes supported auto-advance, looping and prolonged animation | Timing, and whether people can control it |
| 2.3.1 Three flashes or below threshold | Flags animated imagery and videos | Flashing content |
| 3.1.1 Language | Keeps existing language information. Works out a missing language from context where it is confident | The language of the document |
| 3.1.2 Language of parts | Keeps mixed languages, and flags uncertainty | Language changes and pronunciation |
| 1.2.1, 1.2.3 and 1.2.5 Media alternatives | Lists each video and sound for review | The transcript or audio description |
| 1.4.5 Images of text | Lists pictures that hold five words or more (Latin alphabet only) | Replace them with real text where you can. Logos are exempt |
| 2.5.8 Target size (minimum) | Enlarges buttons and linked shapes under 24 pixels where there is room. Lists the rest | The layout, and any small targets that remain |

EverySlide also offers 27 neuroinclusive adjustments and flags, which you can change. They are separate from the WCAG checks, and some of their defaults are our own design choices.

## Levels A and AAA

Settings › General sets the WCAG 2.2 level. Level A makes 13 checks. It leaves out text contrast, non-text contrast, images of text and target size.

Level AAA makes 27 checks. Some also become stricter: text contrast rises to 7:1. Four count as WCAG checks only at AAA. Below that, reading level is offered as good practice, with a limit you can set.

| Check | Criterion | What EverySlide does |
| --- | --- | --- |
| Panels behind text | 1.4.6 | Lightens or darkens a panel on which no text colour reaches 7:1 |
| Line length and paragraph gaps | 1.4.8 | Lists long lines and paragraphs that sit too close |
| Abbreviations | 3.1.4 | Lists abbreviations that are not explained |
| Reading level | 3.1.5 | Lists slides in English estimated to need more than nine years of schooling |

The other six are neuroinclusive adjustments that also relate to an AAA criterion: line spacing, left-aligned text, reduced motion, no sound effects, slide numbers and figures of speech.

W3C does not recommend AAA as a general policy, because some content cannot meet it. WCAG2ICT does not cover AAA, so how it applies to slides here is our own reading.

## What is not covered

WCAG was written for the web. WCAG2ICT explains how it can apply to documents, including presentations, and which requirements bind you depends on where you work and who the deck is for. This table leaves out the other WCAG criteria, the quality of your content, how your audience’s software behaves, and anything lost in conversion. Keep the original, look through the copy and listen to it with a screen reader.

## Sources and further reading

- [W3C: Web Content Accessibility Guidelines (WCAG) 2.2](https://www.w3.org/TR/WCAG22/)
- [W3C: Applying WCAG 2 to non-web documents and software (WCAG2ICT)](https://www.w3.org/TR/wcag2ict-22/)
- [EverySlide: documented capabilities, source and limitations](https://github.com/Chris210/OpenUXTools/blob/main/tools/accessible-slides/README.md)

## Related guides

- [What automated presentation accessibility checkers can and cannot fix](automatic-checker-limitations.md)
- [WCAG 2.2 presentation accessibility checklist](wcag-presentation-checklist.md)
- [A reproducible presentation accessibility checker benchmark](accessibility-checker-benchmark.md)

[Download EverySlide for Mac](https://openuxtools.gumroad.com/l/EverySlide?utm_source=github&utm_medium=referral&utm_campaign=everyslide_discovery&utm_content=wcag-coverage-matrix) · [Web version of this guide](https://chris210.github.io/OpenUXTools/everyslide/guides/wcag-coverage-matrix/)
