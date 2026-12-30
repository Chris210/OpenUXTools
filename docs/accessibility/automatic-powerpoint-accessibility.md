# How to automatically fix PowerPoint accessibility issues on Mac

Fix the accessibility problems software can correct for you, check the ones it cannot, and keep your original PowerPoint file.

Open UX Tools · Updated 30 December 2026

Yes, software can fix some PowerPoint accessibility issues for you. Low contrast on a plain background, typed bullets and a muddled reading order often follow rules that a program can apply. What a picture means, or whether a title makes sense, does not.

EverySlide is a free Mac app that applies its supported fixes to a whole deck, saves a separate copy and lists what is left for you. A [web version](https://everyslide.co.uk/check/) does the same for .pptx, .ppsx and .potx files in a browser, but it cannot find pictures of text or draft picture descriptions.

## Fix a deck

1. Open a .pptx in EverySlide on macOS 14 or later. It can also convert a Keynote file, but conversion may change some features, so keep the original.
2. Say who the slides are for. Then choose Automatic, which applies the supported changes for that audience, or Review Each Change, which lets you decide on each one.
3. Read every suggested title and picture description, and correct the wrong ones.
4. Export the new copy. Save the report too if you want a list of what is left. It comes as HTML, CSV or PDF, and PDF needs LibreOffice.
5. Open the copy in the program your audience will use. Look for clipped text, changed fonts and diagrams that have moved, then listen to the reading order.

![EverySlide on a Mac at step 3 of 4, Preview changes. Slide 1 of 63 is shown before and after. Below, a list headed Before you share starts with missing alt text: 1, and suggested alt text to check: 52.](https://everyslide.co.uk/screenshots/case-study/app-preview.webp)

*Review Each Change shows every slide before and after, with what is left to check underneath.*

**In Automatic, choose Review Items before you save.** That button opens everything left to check. If you save without checking, the picture descriptions and slide titles that EverySlide wrote go into the copy as they are, with nothing to mark them. To leave them as comments on their slides instead, change the setting in Settings › Automatic.

## What gets fixed, and what you still check

| Problem | What the software does | What you check |
| --- | --- | --- |
| Pale text on a solid background | Changes the text colour to reach the contrast target | That headings still stand out |
| Typed bullet characters | Turns supported text into real lists | Nesting and layout |
| Missing or repeated title | Adds or suggests a distinct title | That it describes the slide |
| Picture without a description | Suggests one | That it is true, and says why the picture is there |

## Where it stops

Software can see that a video needs captions. It cannot see that the captions are right. It can sort objects from top to bottom without knowing the logic of your diagram. Complex tables, links and text over photographs may need you as well.

When you have finished, run PowerPoint’s own checker on the copy as a second opinion, then test it with a screen reader. Automatic fixes do not certify that a deck meets WCAG.

## Sources and further reading

- [Microsoft: Make PowerPoint presentations accessible](https://support.microsoft.com/en-gb/accessibility/powerpoint/make-your-powerpoint-presentations-accessible-to-people-with-disabilities)
- [EverySlide: documented capabilities, source and limitations](https://github.com/Chris210/OpenUXTools/blob/main/tools/accessible-slides/README.md)
- [W3C: Applying WCAG 2 to non-web documents and software (WCAG2ICT)](https://www.w3.org/TR/wcag2ict-22/)

## Related guides

- [What automated presentation accessibility checkers can and cannot fix](automatic-checker-limitations.md)
- [How to fix accessibility issues across an entire PowerPoint presentation](fix-entire-presentation.md)
- [How to test PowerPoint slides with VoiceOver on Mac](voiceover-powerpoint.md)

[Download EverySlide for Mac](https://openuxtools.gumroad.com/l/EverySlide?utm_source=github&utm_medium=referral&utm_campaign=everyslide_discovery&utm_content=automatic-powerpoint-accessibility) · [Web version of this guide](https://chris210.github.io/OpenUXTools/everyslide/guides/automatic-powerpoint-accessibility/)
