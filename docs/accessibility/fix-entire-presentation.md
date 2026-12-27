# How to fix accessibility issues across an entire PowerPoint presentation

Improve a whole PowerPoint deck in one working session: fix repeated problems first, then review the slides that need you.

Open UX Tools · Updated 27 December 2026

Fix repeated problems before single ones. Small text or a poor template colour may affect most of a deck, and correcting it slide by slide wastes time. Look at a few typical slides and their layouts first, then review the whole presentation.

EverySlide applies its supported fixes to every slide in one PowerPoint deck, in the Mac app or the [web version](https://everyslide.co.uk/check/). It opens one presentation at a time. It does not process a folder.

## Diagnose repeatable problems first
1. Keep the original deck. Record the target file format, deck version and intended audience.
2. Sample a title slide, a typical content slide, a dense chart, a table and a slide with media.
3. In PowerPoint, check the slide master and layouts. If low-contrast titles or small text originate in a template, correct the source first.
4. Run a checker over the entire deck. Group findings by recurring issue: missing titles, contrast, descriptions or order.
5. Fix shared design problems and apply supported changes with EverySlide when useful. Enable the optional report and keep it with the review record.

For example, EverySlide flagged all 63 slides in one real lecture. The findings came down to 22 types of issue, which is a much shorter list to work through.

![Full issues summary. Slides with issues: 63 of 63. Accessibility failures: 4. Possible issues: 6. Suggestions: 12.](https://everyslide.co.uk/screenshots/case-study/issues-summary.webp)

*The issues summary for a 63-slide lecture, counted by type of issue.*

## Prioritise the work
| Finding | First action |
| --- | --- |
| Critical content only exists in an image | Supply an equivalent description or accessible data |
| Text on many slides is unreadable | Repair common template colours and verify exceptions |
| Reading order garbles the explanation | Repair the affected slides in context |
| Long blocks of text | Simplify where possible or provide supplementary notes |
| Media without alternatives | Arrange captions, transcript and other appropriate alternatives |

![Export summary headed What will change. Changes applied: 633. Slides added: 16. Alt text confirmed: 0. Slide titles confirmed: 0. Still need your review: 157. Turned off: 4.](https://everyslide.co.uk/screenshots/case-study/export-totals.webp)

*The totals for the same lecture before export, in version 1.1.0 with its default settings. It applied 633 changes and left 157 items for a person to check. Totals depend on the version, the settings and the mode: Automatic made 631 changes, because it leaves out the least certain picture descriptions.*

In Automatic, the **Review Items** button opens everything that still needs a person. To share the work, save the report as a CSV file. It opens in Excel, where you can sort the findings by type and give each one an owner.

## Verify the result systematically
Reopen the saved copy, compare slide count and meaning with the source, and inspect a representative sample for clipping, fonts and layout. Then check every slide requiring interpretation, descriptions or unusual navigation. Test the actual distribution format. Log anything outstanding and assign an owner. If the deck is edited again, repeat the review.

For teams with many presentations, a register of file name, owner, last audit date and unresolved issues is more useful than an unverified completion percentage.

## Sources and further reading

- [EverySlide: documented capabilities, source and limitations](https://github.com/Chris210/OpenUXTools/blob/main/tools/accessible-slides/README.md)
- [Microsoft: Make PowerPoint presentations accessible](https://support.microsoft.com/en-gb/accessibility/powerpoint/make-your-powerpoint-presentations-accessible-to-people-with-disabilities)
- [WebAIM: PowerPoint accessibility](https://webaim.org/techniques/powerpoint/)

## Related guides

- [How to automatically fix PowerPoint accessibility issues on Mac](automatic-powerpoint-accessibility.md)
- [How to make existing lecture slides accessible](accessible-lecture-slides.md)
- [WCAG 2.2 presentation accessibility checklist](wcag-presentation-checklist.md)

[Download EverySlide for Mac](https://openuxtools.gumroad.com/l/EverySlide?utm_source=github&utm_medium=referral&utm_campaign=everyslide_discovery&utm_content=fix-entire-presentation) · [Web version of this guide](https://chris210.github.io/OpenUXTools/everyslide/guides/fix-entire-presentation/)
