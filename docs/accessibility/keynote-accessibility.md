# How to make Keynote presentations accessible on Mac

Keynote can be used to create readable presentations, but accessibility also depends on how you structure a deck, describe visual content and distribute the final file.

## In Keynote

- Use consistent slide layouts, meaningful titles and editable text.
- Check text/background contrast, use legible type and avoid relying on colour alone.
- Select relevant images and add a description in the Image tab of the Format sidebar. Apple explains how these descriptions are available to assistive technology.
- Use short, descriptive links, meaningful visual labels and accessible alternatives to complex diagrams.
- Avoid distracting transitions, autoplay and motion unless they are essential. Supply accessible alternatives to audiovisual material.

## If you use EverySlide

[EverySlide for Mac](https://openuxtools.gumroad.com/l/EverySlide?utm_source=github&utm_medium=referral&utm_campaign=everyslide_discovery&utm_content=keynote-accessibility) can process a Keynote file by converting it locally to PowerPoint using Keynote. It requires Keynote to be installed and may ask for permission to control the application. From version 1.1.0, EverySlide gives Keynote a temporary copy, so your original stays closed. The [web version](https://everyslide.co.uk/check/) does not open Keynote files. Export a .pptx from Keynote first if you want to use it.

Review your converted copy carefully. Keynote–PowerPoint conversions can change font rendering, effects, animations and slide layout. Reading-order corrections may not survive a return to Keynote, and the project documentation notes that alt-text preservation on round trips has not been fully tested. Do not assume that exporting an improved PowerPoint deck automatically makes a Keynote or PDF copy accessible.

If possible, retain the original editable presentation, add descriptions in the final format, and test with VoiceOver before sharing. If you export PDF, check that tagging, reading order, text and descriptions survive.

## Resources

- [Apple: Add an image in Keynote, including image descriptions](https://support.apple.com/guide/keynote/add-an-image-tan77aea6844/mac)
- [Apple: Keynote compatibility](https://www.apple.com/keynote/compatibility/)
- [EverySlide format and conversion limitations](../../tools/accessible-slides/README.md)
- [Presentation accessibility checklist](wcag-presentation-checklist.md)

## Related guides

- [How to fix PowerPoint reading order](powerpoint-reading-order.md)
- [How to test PowerPoint slides with VoiceOver on Mac](voiceover-powerpoint.md)
- [Check PowerPoint accessibility without uploading confidential slides](privacy-accessibility-checker.md)
