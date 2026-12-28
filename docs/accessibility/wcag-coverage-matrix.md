# EverySlide WCAG 2.2 coverage matrix: checks, fixes and manual review

A transparent mapping of EverySlide's 16 selected WCAG A/AA checks to supported actions and remaining author responsibilities.

Open UX Tools · Updated 27 December 2026

EverySlide 1.1.0 makes 16 checks at level AA, its default. They cover parts of the 18 WCAG 2.2 criteria below, for supported PowerPoint content. Some checks make or suggest changes, others flag issues. This matrix describes documented capabilities, not a claim that EverySlide guarantees conformance.

## Supported checks
| Criterion | EverySlide's documented approach | Manual review |
| --- | --- | --- |
| 1.4.3 Text contrast | Adjust supported text colours against known backgrounds; list text whose contrast cannot be measured, such as text over a picture | Inspect actual background, gradients, photos and rendered output |
| 1.4.11 Non-text contrast | Improve supported outlines and lines | Verify meaningful graphics and adjacent colours |
| 1.4.1 Use of colour | Flag charts without data labels | Check that colour-only meaning is not used |
| 1.1.1 Non-text content | Suggest alternative text for images or mark decoration; list undescribed drawings, and grouped shapes that look like a diagram | Verify meaning and descriptions |
| 1.3.2 Meaningful sequence | Keep an order that already reads sensibly, otherwise propose one while preserving overlaps; let you change the order of each slide | Verify the intended sequence with assistive technology |
| 1.3.1 Structure and relationships | Convert eligible typed bullets and numbers to real lists; enable table header rows where supported | Check hierarchy, lists, tables and semantics |
| 1.2.2 Captions (prerecorded) | Flag videos for review | Verify actual captions and other required alternatives |
| 2.4.2 Titles | Suggest missing titles, replace leftover template titles and distinguish repeated ones | Verify meaningful titles and navigation |
| 2.4.4 Link purpose | Flag vague links | Rewrite with meaningful destinations |
| 2.2.2 Pause, stop, hide | Remove supported auto-advance, looping and prolonged animation | Check timing and user control |
| 2.3.1 Three flashes or below threshold | Flag animated imagery and videos | Assess flashing content; supply alternatives |
| 3.1.1 Language | Preserve existing language information and infer missing language from context where confident | Verify language of document |
| 3.1.2 Language of parts | Retain mixed languages; flag uncertainty | Verify language changes and pronunciation |
| 1.2.1, 1.2.3 and 1.2.5 Media alternatives | List each video and sound for review | Verify the transcript or audio description |
| 1.4.5 Images of text | List pictures that hold five words or more (Latin alphabet only) | Replace with real text where possible; logos are exempt |
| 2.5.8 Target size (minimum) | Enlarge buttons and linked shapes under 24 pixels where there is room; list the rest | Check the layout and any small targets that remain |

EverySlide additionally offers 23 configurable neuroinclusive adjustments and flags. These are different from WCAG checks; some defaults are design heuristics.

## Choose level A, AA or AAA
Settings › General sets the WCAG 2.2 level to check against. AA is the default. Level A makes 12 checks: it leaves out text contrast, non-text contrast, images of text and target size. Level AAA makes 26 checks. Some checks also become stricter, such as text contrast of 7:1. Four count as WCAG checks only at AAA. Below it, reading level is offered as good practice, with a limit you can set:

| Check | Criterion | EverySlide's documented approach |
| --- | --- | --- |
| Panels behind text | 1.4.6 | Lighten or darken a panel on which no text colour reaches 7:1 |
| Line length and paragraph gaps | 1.4.8 | List long lines and paragraphs that sit too close |
| Abbreviations | 3.1.4 | List abbreviations that are not explained |
| Reading level | 3.1.5 | List slides in English estimated to need more than nine years of schooling |

The other six are neuroinclusive adjustments that also relate to an AAA criterion: line spacing, left-aligned text, reduced motion, no sound effects, slide numbers and figures of speech.

W3C does not recommend AAA as a general policy, because some content cannot meet it. WCAG2ICT does not cover AAA, so how it applies to slides here is our own reading.

## Scope of this matrix
WCAG was developed for web content; WCAG2ICT provides informative guidance for applying it to non-web documents, including presentations. A presentation's applicable requirements depend on the context. Other WCAG criteria, content quality, viewer behaviour, conversion fidelity and institutional obligations may require separate evaluation. Keep the source deck, inspect the output and test with assistive technology.

## Sources and further reading

- [W3C: Web Content Accessibility Guidelines (WCAG) 2.2](https://www.w3.org/TR/WCAG22/)
- [W3C: Applying WCAG 2 to non-web documents and software (WCAG2ICT)](https://www.w3.org/TR/wcag2ict-22/)
- [EverySlide: documented capabilities, source and limitations](https://github.com/Chris210/OpenUXTools/blob/main/tools/accessible-slides/README.md)

## Related guides

- [What automated presentation accessibility checkers can and cannot fix](automatic-checker-limitations.md)
- [WCAG 2.2 presentation accessibility checklist](wcag-presentation-checklist.md)
- [A reproducible presentation accessibility checker benchmark](accessibility-checker-benchmark.md)

[Download EverySlide for Mac](https://openuxtools.gumroad.com/l/EverySlide?utm_source=github&utm_medium=referral&utm_campaign=everyslide_discovery&utm_content=wcag-coverage-matrix) · [Web version of this guide](https://chris210.github.io/OpenUXTools/everyslide/guides/wcag-coverage-matrix/)
