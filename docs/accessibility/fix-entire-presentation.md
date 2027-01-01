# How to fix accessibility issues across an entire PowerPoint presentation

Improve a whole PowerPoint deck in one working session: fix repeated problems first, then review the slides that need you.

Open UX Tools · Updated 1 January 2027

Fix repeated problems before single ones. Small text or a poor template colour may affect most of a deck, and correcting it slide by slide wastes time.

EverySlide applies its supported fixes to every slide in one deck, on a Mac or in the [web version](https://everyslide.co.uk/check/). EverySlide for Mac can also copy a whole folder, for one or more profiles at once. The web version opens one presentation at a time.

## Find what repeats

1. Keep the original, and note which version you started from.
2. Look at a title slide, a typical content slide, a dense chart, a table and a slide with media.
3. Open the slide master in PowerPoint. If pale titles or small text come from there, fix them there.
4. Run a checker over the whole deck, and group its findings by type.
5. Apply the shared fixes, with EverySlide if it helps, and save the report.

Grouping makes the job smaller. EverySlide flagged all 63 slides in one real lecture, but the findings came down to 22 types of issue.

![Full issues summary. Slides with issues: 63 of 63. Accessibility failures: 4. Possible issues: 6. Suggestions: 12.](https://everyslide.co.uk/screenshots/case-study/issues-summary.webp)

*The issues summary for a 63-slide lecture, counted by type of issue.*

## Then take the worst first

| Finding | First action |
| --- | --- |
| Essential content exists only in a picture | Describe it, or share the data |
| Text is hard to read on many slides | Fix the template colours, then look for exceptions |
| The reading order scrambles the explanation | Reorder those slides one by one |
| Long blocks of text | Shorten them, or move detail to the notes |
| Media without alternatives | Arrange captions and transcripts early, because they take time |

![Export summary headed What will change. Changes applied: 633. Slides added: 16. Alt text confirmed: 0. Slide titles confirmed: 0. Still need your review: 157. Turned off: 4.](https://everyslide.co.uk/screenshots/case-study/export-totals.webp)

*The totals for the same lecture before export, in version 1.1.0 with its default settings. It applied 633 changes and left 157 items for a person to check. Totals depend on the version, the settings and the mode: Automatic made 631 changes, because it leaves out the least certain picture descriptions.*

In Automatic, the **Review Items** button opens everything that still needs a person. To share the work, save the report as a CSV file. It opens in Excel, where you can sort the findings by type and give each one an owner.

## Check the copy

Open the saved copy beside the original. Compare the number of slides, and allow for any that EverySlide added when it split a full one. Look through a sample for clipped text and changed fonts, then check every slide with a diagram, a description or an unusual layout. Test the format you will share. If someone edits the deck later, check it again.

If your team has many decks, keep a list of file names, owners, dates of last review and open problems. “80% complete” tells you nothing unless someone checked it.

## Sources and further reading

- [EverySlide: documented capabilities, source and limitations](https://github.com/Chris210/OpenUXTools/blob/main/tools/accessible-slides/README.md)
- [Microsoft: Make PowerPoint presentations accessible](https://support.microsoft.com/en-gb/accessibility/powerpoint/make-your-powerpoint-presentations-accessible-to-people-with-disabilities)
- [WebAIM: PowerPoint accessibility](https://webaim.org/techniques/powerpoint/)

## Related guides

- [How to automatically fix PowerPoint accessibility issues on Mac](automatic-powerpoint-accessibility.md)
- [How to make existing lecture slides accessible](accessible-lecture-slides.md)
- [WCAG 2.2 presentation accessibility checklist](wcag-presentation-checklist.md)

[Download EverySlide for Mac](https://openuxtools.gumroad.com/l/EverySlide?utm_source=github&utm_medium=referral&utm_campaign=everyslide_discovery&utm_content=fix-entire-presentation) · [Web version of this guide](https://chris210.github.io/OpenUXTools/everyslide/guides/fix-entire-presentation/)
