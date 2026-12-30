# How to make PowerPoint presentations accessible

Four things decide whether most people can use a PowerPoint deck: real slide titles, a sensible reading order, text they can see, and pictures described in words. Start with those. This guide works through them, then shows you how to check the result.

## Structure

1. Use PowerPoint’s slide layouts, and give every slide its own title. Avoid slides that are pictures of text.
2. Put objects in the order they should be read: usually the title, the main content, the pictures, then anything extra.
3. Use PowerPoint’s own lists and tables. A typed bullet character is not a list to a screen reader. Keep tables simple, with clear headers.
4. Describe pictures, graphs and diagrams that carry information. For a complex chart, add a summary or the data. Mark the rest as decorative.
5. Put extra detail in the speaker notes, and share the notes with the slides.

## Visual design

Choose a readable font, at a size that works from the back of the room. Check text against the background it sits on. WCAG 2.2 asks for contrast of at least 4.5:1 for ordinary text and 3:1 for large text. Graphics that carry meaning generally need 3:1 against the colours next to them. Add labels or patterns wherever colour means something.

Turn off slides that advance by themselves, and movement that explains nothing. Write links that say where they go. Caption your videos.

## Check it

1. In PowerPoint, choose **Review → Check Accessibility** if your version has it. Read each warning before you accept the suggested fix.
2. On a Mac, you can also open a copy in [EverySlide](https://openuxtools.gumroad.com/l/EverySlide?utm_source=github&utm_medium=referral&utm_campaign=everyslide_discovery&utm_content=powerpoint-accessibility). It saves a separate improved deck and never changes the original. On another computer, use the [EverySlide web version](https://everyslide.co.uk/check/), which opens .pptx, .ppsx and .potx files and keeps them on your device.
3. Open the exported file. Look for clipped text, and check that charts and pictures still make sense.
4. Listen to it with a screen reader, such as VoiceOver on a Mac. Then ask a colleague or someone from your audience to try it.

## References and further reading

- [Microsoft: Make your PowerPoint presentations accessible](https://support.microsoft.com/en-us/accessibility/powerpoint/make-your-powerpoint-presentations-accessible-to-people-with-disabilities)
- [W3C: WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- [WCAG presentation checklist](wcag-presentation-checklist.md)
- [EverySlide documentation and limitations](../../tools/accessible-slides/README.md)

## Related guides

- [How to automatically fix PowerPoint accessibility issues on Mac](automatic-powerpoint-accessibility.md)
- [How to fix PowerPoint reading order](powerpoint-reading-order.md)
- [How to write effective alt text for PowerPoint images](alt-text-powerpoint.md)
- [WCAG 2.2 presentation accessibility checklist](wcag-presentation-checklist.md)
