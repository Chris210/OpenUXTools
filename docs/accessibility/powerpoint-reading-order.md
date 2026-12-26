# How to fix PowerPoint reading order

Check what a screen reader says first, second and third on a PowerPoint slide, and correct the order when it makes no sense.

Open UX Tools · Updated 26 December 2026

A screen reader does not see your layout. It reads the items on a slide in a stored order, which may start with a picture and end with the title. That stored list is the reading order. It should tell the same story as the slide you see. Moving an object on the slide does not always change it.

## Review and repair
1. Open a working copy in PowerPoint. Run Review → Check Accessibility. Review any reading-order findings and use the reading-order or selection tools available in your version.
2. Identify the intended sequence: meaningful title first, then introduction, main information, chart explanation and supporting references.
3. Reorder the objects using the available controls. Be careful with overlapping objects, because changing stacking order can change their appearance. Use the correct panel for your PowerPoint version.
4. Mark strictly decorative images appropriately rather than inserting unnecessary audible clutter.
5. Test navigation in the delivered application with a screen reader; confirm that nothing is omitted or announced in a misleading sequence.

## Example: two-column slide
A slide titled "Two approaches to prototyping" has the left column explaining paper prototypes and the right explaining digital prototypes. The intended order is title, complete paper example, then complete digital example. A naive alternating sequence between columns will jumble the comparison, even if it looks correct on screen.

EverySlide keeps an order that already reads sensibly, down each column or across each row. Otherwise it proposes one from the layout and lists unclear slides for you to check. In Review Each Change, the Preview step lists what the file gives a screen reader on each slide, in order. Use Move Up and Move Down to change it. A person still needs to decide the intended meaning, so do not rely on the proposed order alone.

If you convert to Keynote or PDF, recheck the result. Reading-order corrections may not survive conversions.

## Sources and further reading

- [Microsoft: Make PowerPoint presentations accessible](https://support.microsoft.com/en-gb/accessibility/powerpoint/make-your-powerpoint-presentations-accessible-to-people-with-disabilities)
- [Microsoft: Use the Reading Order pane](https://support.microsoft.com/en-us/powerpoint/make-slides-easier-to-read-by-using-the-reading-order-pane)
- [WebAIM: PowerPoint accessibility](https://webaim.org/techniques/powerpoint/)
- [EverySlide: documented capabilities, source and limitations](https://github.com/Chris210/OpenUXTools/blob/main/tools/accessible-slides/README.md)

## Related guides

- [How to test PowerPoint slides with VoiceOver on Mac](voiceover-powerpoint.md)
- [How to add accessible slide titles in PowerPoint](powerpoint-slide-titles.md)
- [How to make Keynote presentations accessible on Mac](keynote-accessibility.md)

[Download EverySlide for Mac](https://openuxtools.gumroad.com/l/EverySlide?utm_source=github&utm_medium=referral&utm_campaign=everyslide_discovery&utm_content=powerpoint-reading-order) · [Web version of this guide](https://chris210.github.io/OpenUXTools/everyslide/guides/powerpoint-reading-order/)
