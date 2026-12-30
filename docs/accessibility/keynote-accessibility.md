# How to make Keynote presentations accessible on Mac

Keynote gives you most of what you need for an accessible deck: layouts with real titles, editable text and image descriptions. The risk comes when you convert or export, because some of that work can be lost on the way.

## In Keynote

- Use the slide layouts, give every slide a title and keep text as text.
- Check the contrast of text against its background. Do not rely on colour alone.
- Select each picture that matters and add a description in the Image tab of the Format sidebar. Apple explains how assistive technology uses it.
- Write links that say where they go. Explain complex diagrams in words.
- Leave out autoplay and showy transitions unless they explain something. Caption your videos.

## With EverySlide

[EverySlide for Mac](https://openuxtools.gumroad.com/l/EverySlide?utm_source=github&utm_medium=referral&utm_campaign=everyslide_discovery&utm_content=keynote-accessibility) opens a Keynote file by asking Keynote to convert it to PowerPoint on your Mac. Keynote must be installed, and macOS may ask you to let EverySlide control it. From version 1.1.0, EverySlide gives Keynote a temporary copy, so your original stays closed.

The [web version](https://everyslide.co.uk/check/) does not open Keynote files. Export a .pptx from Keynote first.

## After converting

Conversion between Keynote and PowerPoint can change fonts, effects, animations and layout. If you take the deck back into Keynote, the corrected reading order may not survive. We have not fully tested whether picture descriptions do.

So choose the format you will share, and do the last checks there. Add any missing descriptions, then test the file with VoiceOver. If you export a PDF, check its tags, reading order and descriptions as well.

## Resources

- [Apple: Add an image in Keynote, including image descriptions](https://support.apple.com/guide/keynote/add-an-image-tan77aea6844/mac)
- [Apple: Keynote compatibility](https://www.apple.com/keynote/compatibility/)
- [EverySlide format and conversion limitations](../../tools/accessible-slides/README.md)
- [Presentation accessibility checklist](wcag-presentation-checklist.md)

## Related guides

- [How to fix PowerPoint reading order](powerpoint-reading-order.md)
- [How to test PowerPoint slides with VoiceOver on Mac](voiceover-powerpoint.md)
- [Check PowerPoint accessibility without uploading confidential slides](privacy-accessibility-checker.md)
