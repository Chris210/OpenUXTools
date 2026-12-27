# WCAG presentation accessibility checklist

Use this as a practical review aid for slide decks rather than a certification or statement of conformance. WCAG 2.2 describes web accessibility requirements; individual principles can inform document and presentation design, but the complete applicable requirements depend on the format and context.

## Review before sharing

| Check | What to inspect | Relevant WCAG 2.2 criterion |
| --- | --- | --- |
| Text contrast | Ordinary text at least 4.5:1; large text at least 3:1 | 1.4.3 |
| Meaningful graphics | Sufficient contrast for meaningful non-text details | 1.4.11 |
| Colour | Information is not conveyed solely through colour | 1.4.1 |
| Images | Relevant equivalent descriptions; identify decoration | 1.1.1 |
| Pictures of text | Real text is used instead of a picture of text, unless the exact look is essential, as in a logo | 1.4.5 |
| Sequence | Screen-reader order conveys the same meaning as visual order | 1.3.2 |
| Structure | Real headings, lists and appropriate table headers | 1.3.1 |
| Titles | Slides have meaningful, distinguishable titles | 2.4.2 |
| Links | Link descriptions make sense in context | 2.4.4 |
| Button size | Buttons and icons that people click are at least 24 by 24 CSS pixels, or have enough space around them | 2.5.8 |
| Media | Captions and other accessible alternatives as appropriate | 1.2.2 |
| Transcripts and audio description | Audio has a transcript. Video has an audio description when the sound alone does not explain what is shown | 1.2.1, 1.2.3, 1.2.5 |
| Motion and timing | No unnecessary timed advancement, flashing or unstoppable movement | 2.2.2, 2.3.1 |
| Language | Document and content languages correctly identified, where supported | 3.1.1, 3.1.2 |

## Record your review

For each problem, note the slide number, the issue, the action you took, and whether the exported file was tested. Where an automatic correction is suggested, check the actual presentation and record any remaining issues. Recheck after conversions or significant edits.

[EverySlide](https://openuxtools.gumroad.com/l/EverySlide?utm_source=github&utm_medium=referral&utm_campaign=everyslide_discovery&utm_content=wcag-presentation-checklist) can make 16 selected checks at level AA and apply supported fixes on a Mac. The optional report, saved as HTML, CSV or PDF, can aid review, but does not prove conformance. In particular, a person must assess the correctness of descriptions, meaningful reading order, media alternatives and the result in the final file.

## References

- [W3C: Web Content Accessibility Guidelines (WCAG) 2.2](https://www.w3.org/TR/WCAG22/)
- [W3C: Understanding WCAG](https://www.w3.org/WAI/WCAG22/Understanding/)
- [EverySlide checks and limitations](../../tools/accessible-slides/README.md)

## How to check a deck and record the result

WCAG2ICT gives informative guidance for applying WCAG 2 to non-web documents. Use this checklist to prioritise barriers: it is not an official certification. Start with the original deck, run your chosen checker, repair supported issues on a copy, then test the actual file you will share.

## Print-ready review record

- [ ] File name and version recorded; original preserved.
- [ ] Unique and meaningful titles, real lists, table headers and languages checked.
- [ ] Contrast, colour-only information, text size and chart labels checked.
- [ ] Informative images described; decoration marked; equivalent data provided.
- [ ] Reading sequence tested with assistive technology.
- [ ] Links, captions, timing, movement and media reviewed.
- [ ] Export tested in the audience's intended viewer; issues and alternatives recorded.

Read the [EverySlide coverage matrix](wcag-coverage-matrix.md) and [W3C WCAG2ICT guidance](https://www.w3.org/TR/wcag2ict-22/).


## Related guides

- [EverySlide WCAG 2.2 coverage matrix: checks, fixes and manual review](wcag-coverage-matrix.md)
- [What automated presentation accessibility checkers can and cannot fix](automatic-checker-limitations.md)
- [How to test PowerPoint slides with VoiceOver on Mac](voiceover-powerpoint.md)
