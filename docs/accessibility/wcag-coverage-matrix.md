# EverySlide WCAG 2.2 coverage matrix: checks, fixes and manual review

A transparent mapping of EverySlide's 13 selected WCAG checks to supported actions and remaining author responsibilities.

Open UX Tools · Published 21 December 2026

EverySlide checks 13 selected WCAG 2.2 level A or AA criteria for supported PowerPoint content. Some checks suggest changes, others flag issues. This matrix describes documented capabilities, not a claim that the app guarantees conformance.

## Supported checks
| Criterion | EverySlide's documented approach | Manual review |
| --- | --- | --- |
| 1.4.3 Text contrast | Adjust supported text colours against known backgrounds | Inspect actual background, gradients, photos and rendered output |
| 1.4.11 Non-text contrast | Improve supported outlines and lines | Verify meaningful graphics and adjacent colours |
| 1.4.1 Use of colour | Flag charts without data labels | Check that colour-only meaning is not used |
| 1.1.1 Non-text content | Suggest alternative text or mark decoration where supported | Verify meaning and descriptions |
| 1.3.2 Meaningful sequence | Propose logical/spatial order while preserving overlaps | Verify the intended sequence with assistive technology |
| 1.3.1 Structure and relationships | Convert eligible typed lists; enable table header rows where supported | Check hierarchy, lists, tables and semantics |
| 1.2.2 Captions (prerecorded) | Flag videos for review | Verify actual captions and other required alternatives |
| 2.4.2 Titles | Suggest missing or distinguish repeated slide titles | Verify meaningful titles and navigation |
| 2.4.4 Link purpose | Flag vague links | Rewrite with meaningful destinations |
| 2.2.2 Pause, stop, hide | Remove supported auto-advance, looping and prolonged animation | Check timing and user control |
| 2.3.1 Three flashes or below threshold | Flag animated imagery and videos | Assess flashing content; supply alternatives |
| 3.1.1 Language | Preserve existing language information and infer missing language from context where confident | Verify language of document |
| 3.1.2 Language of parts | Retain mixed languages; flag uncertainty | Verify language changes and pronunciation |

EverySlide additionally offers 20 configurable neuroinclusive adjustments and flags. These are different from WCAG checks; some defaults are design heuristics.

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
