# How to automatically fix PowerPoint accessibility issues on Mac

Fix the accessibility problems software can correct for you, check the ones it cannot, and keep your original PowerPoint file.

Open UX Tools · Updated 27 December 2026

Yes, software can fix some PowerPoint accessibility issues for you. Low contrast on a plain background, typed bullets and a muddled reading order often follow rules a program can apply. What a picture means, or whether a title makes sense, does not.

EverySlide is a free Mac app that applies the supported fixes to a whole deck, saves a separate copy, and lists what is left for you. A [web version](https://everyslide.co.uk/check/) applies its fixes to .pptx, .ppsx and .potx files in a browser. It cannot find pictures of text or draft picture descriptions. PowerPoint’s own checker is a good second opinion on the copy.

## Start with a copy and choose a mode
1. Open a .pptx in EverySlide on macOS 14 or later. If the original is Keynote, converting it to PowerPoint may change some features; retain the original.
2. Say who the slides are for. Then choose Automatic to apply the supported changes for that audience, or Review Each Change to inspect findings, select fixes and compare before and after.
3. Review proposed slide titles and image descriptions. Correct incorrect labels or descriptions before distributing the file.
4. Export a new presentation and, if helpful, save the optional report as HTML, CSV or PDF to keep track of remaining work. PDF needs LibreOffice.
5. Open the new file in your intended viewer. Check clipping, diagrams, fonts, actual reading sequence and media.

![EverySlide on a Mac at step 3 of 4, Preview changes. Slide 1 of 63 is shown before and after. Below, a list headed Before you share starts with missing alt text: 1, and suggested alt text to check: 52.](https://everyslide.co.uk/screenshots/case-study/app-preview.webp)

*Review Each Change shows every slide before and after, with what is left to check underneath.*

**In Automatic, choose Review Items before you save.** That button opens everything left to check. If you save without checking, the picture descriptions and slide titles that EverySlide wrote go into the copy as they are, with nothing to mark them. To leave them as comments on their slides instead, change the setting in Settings › Automatic.

## What an automatic fix looks like
| Example problem | Possible supported correction | Human review |
| --- | --- | --- |
| Pale text on a solid background | Adjust text colour to meet a contrast target | Inspect actual background and visual hierarchy |
| Bullet characters typed into text | Convert supported text to real lists | Check nesting, meaning and layout |
| Missing or repeated slide title | Suggest or add a distinct title | Confirm it describes the slide |
| Images without descriptions | Offer text suggestions | Verify content, context and meaningful detail |

## Where automation stops
A caption cannot be verified merely because text exists. Similarly, a spatially sorted sequence may not express the intended logic of a diagram. Links, media, complex tables and unresolved contrast on photographs may need individual review. For these, the best fix is author judgement, not a fabricated label.

Finish by running your authoring application's checker and testing using a screen reader. Automation makes the first pass easier; it does not certify WCAG conformance.

## Sources and further reading

- [Microsoft: Make PowerPoint presentations accessible](https://support.microsoft.com/en-gb/accessibility/powerpoint/make-your-powerpoint-presentations-accessible-to-people-with-disabilities)
- [EverySlide: documented capabilities, source and limitations](https://github.com/Chris210/OpenUXTools/blob/main/tools/accessible-slides/README.md)
- [W3C: Applying WCAG 2 to non-web documents and software (WCAG2ICT)](https://www.w3.org/TR/wcag2ict-22/)

## Related guides

- [What automated presentation accessibility checkers can and cannot fix](automatic-checker-limitations.md)
- [How to fix accessibility issues across an entire PowerPoint presentation](fix-entire-presentation.md)
- [How to test PowerPoint slides with VoiceOver on Mac](voiceover-powerpoint.md)

[Download EverySlide for Mac](https://openuxtools.gumroad.com/l/EverySlide?utm_source=github&utm_medium=referral&utm_campaign=everyslide_discovery&utm_content=automatic-powerpoint-accessibility) · [Web version of this guide](https://chris210.github.io/OpenUXTools/everyslide/guides/automatic-powerpoint-accessibility/)
