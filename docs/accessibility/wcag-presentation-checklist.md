# WCAG presentation accessibility checklist

Work through this list before you share a deck. The numbers are the WCAG 2.2 criteria behind each check. WCAG was written for the web, and [W3C’s WCAG2ICT guidance](https://www.w3.org/TR/wcag2ict-22/) explains how it can apply to documents. Ticking every box does not certify the deck, and your organisation may have requirements of its own.

## What to check

| Check | What to look for | WCAG 2.2 criterion |
| --- | --- | --- |
| Text contrast | At least 4.5:1 for ordinary text, and 3:1 for large text | 1.4.3 |
| Graphics | Lines, icons and shapes that carry meaning stand out from what is next to them | 1.4.11 |
| Colour | Nothing depends on colour alone | 1.4.1 |
| Images | Each picture has a description, or is marked as decorative | 1.1.1 |
| Pictures of text | Real text is used instead of a picture of text, unless the exact look is essential, as in a logo | 1.4.5 |
| Reading order | A screen reader gives the content in an order that makes sense | 1.3.2 |
| Structure | Headings, lists and table headers are real ones | 1.3.1 |
| Titles | Every slide has a title that tells it apart from the others | 2.4.2 |
| Links | Each link says where it goes | 2.4.4 |
| Button size | Buttons and icons that people click are at least 24 by 24 CSS pixels, or have enough space around them | 2.5.8 |
| Captions | Videos with speech have captions | 1.2.2 |
| Transcripts and audio description | Audio has a transcript. Video has an audio description when the sound alone does not explain what is shown | 1.2.1, 1.2.3, 1.2.5 |
| Motion and timing | Nothing flashes, advances by itself without need or moves without a way to stop it | 2.2.2, 2.3.1 |
| Language | The language of the deck is set, and so is any passage in another language | 3.1.1, 3.1.2 |

## How to work through it

Start with the original deck and run a checker. Repair what you can on a copy, then test the file you will share. For each problem, note the slide number, what was wrong, what you did and whether you tested the export. Check again after a conversion or a big edit.

[EverySlide](https://openuxtools.gumroad.com/l/EverySlide?utm_source=github&utm_medium=referral&utm_campaign=everyslide_discovery&utm_content=wcag-presentation-checklist) makes 16 checks at level AA on a Mac, applies the fixes it supports and can save a report as HTML, CSV or PDF. The [coverage matrix](wcag-coverage-matrix.md) shows exactly what it does for each criterion. You still have to judge the descriptions, the reading order and the media.

## Review record to print

Print this page from your browser and fill in one copy for each version of a file.

- [ ] File name and version written down, and the original kept.
- [ ] Titles, lists, table headers and languages checked.
- [ ] Contrast, use of colour, text size and chart labels checked.
- [ ] Pictures described or marked as decorative. Data shared for complex charts.
- [ ] Reading order heard with a screen reader.
- [ ] Links, captions, timing, movement and media checked.
- [ ] Export tested in the program the audience will use. Open problems and other formats written down.

## References

- [W3C: Web Content Accessibility Guidelines (WCAG) 2.2](https://www.w3.org/TR/WCAG22/)
- [W3C: Understanding WCAG](https://www.w3.org/WAI/WCAG22/Understanding/)
- [EverySlide checks and limitations](../../tools/accessible-slides/README.md)

## Related guides

- [EverySlide WCAG 2.2 coverage matrix: checks, fixes and manual review](wcag-coverage-matrix.md)
- [What automated presentation accessibility checkers can and cannot fix](automatic-checker-limitations.md)
- [How to test PowerPoint slides with VoiceOver on Mac](voiceover-powerpoint.md)
