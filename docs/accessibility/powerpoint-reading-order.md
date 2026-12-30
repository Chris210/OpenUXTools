# How to fix PowerPoint reading order

Check what a screen reader says first, second and third on a PowerPoint slide, and correct the order when it makes no sense.

Open UX Tools · Updated 30 December 2026

A screen reader does not see your layout. It reads the items on a slide in a stored order, which may start with a picture and end with the title. That stored list is the reading order, and moving an object on the slide does not always change it.

## Fix the order

1. Open a copy in PowerPoint and run Review → Check Accessibility. Open the Reading Order pane, or the Selection pane in versions without it.
2. Decide what someone should hear first. Usually that is the title, then the introduction, the main point, the chart and its explanation, and the references.
3. Move the objects into that order. Take care where they overlap, because the order also decides which one sits on top.
4. Mark decorative pictures as decorative, so that nobody has to listen to them.
5. Listen to the slide with a screen reader, in the program your audience will use.

## Example: two columns

A slide called “Two approaches to prototyping” describes paper prototypes on the left and digital ones on the right. It should read the title, all of the left column, then all of the right. If it reads across instead, the listener hears a line about paper, a line about digital and another about paper, and the comparison falls apart. On screen, the slide looks fine.

## What EverySlide does

EverySlide keeps an order that already reads sensibly, down each column or across each row. Otherwise it proposes one from the layout, and lists the slides it is unsure about. In Review Each Change, the Preview step lists what the file gives a screen reader on each slide, in order. Use Move Up and Move Down to change it. It works from position, so it can be wrong about meaning.

If you convert the deck to Keynote or PDF, check the order again. Corrections may not survive.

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
