# How to fix poor colour contrast in PowerPoint

Find pale or low-contrast text in PowerPoint, measure it, and fix it, including text over photographs.

Open UX Tools · Updated 27 December 2026

Contrast compares the relative luminance of foreground and background colours. When applying WCAG 2.2 principles to slide documents, aim for at least 4.5:1 for normal text and 3:1 for large text (18 pt regular or 14 pt bold or equivalent). Meaningful graphical details generally need 3:1 against adjacent colours. These are contrast thresholds, not recommendations for type size in a lecture theatre.

## Fix a slide in four steps
1. Select the text, shape or chart label in PowerPoint and identify the actual background behind it, including the theme, transparency or photograph.
2. For solid colours, measure the colour pair with a contrast calculator. Use the displayed values rather than judging the colour names.
3. Change the foreground or background while keeping the intended hierarchy. If a picture creates variable contrast, place text in an opaque, solid panel or outside the image.
4. Verify against the new background, export and view from the back of the room or at a small screen size.

## Worked colour examples
| Foreground | Background | Contrast (approximately) | Meaning |
| --- | --- | --- | --- |
| #595959 | #FFFFFF | 7:1 | Exceeds normal-text AA minimum |
| #AAAAAA | #FFFFFF | 2.32:1 | Below the normal and large-text thresholds |
| #000000 | #FFFFFF | 21:1 | Maximum contrast; offer personal preferences if needed |

Do not treat a visual simulation or hex pair as proof that every pixel on a complex slide meets the threshold. Gradients, photos, patterns and transparency require inspection.

EverySlide can adjust supported text and graphical colours when the app can confidently determine them. When it cannot measure the contrast of text, such as text over a picture, it leaves the text unchanged and lists it for you to check. Recheck the actual slide, and maintain labels and non-colour cues.

![Text contrast fix. It changes text colour to reach at least 4.5 to 1, or 3 to 1 for large text. Text on photos, gradients and table styles is left for you to check. It is on, and will change slide 62. Success criterion 1.4.3, level AA.](https://everyslide.co.uk/screenshots/case-study/fix-contrast.webp)

*The text contrast fix in EverySlide says what it changes and what it leaves for you to check.*

## Sources and further reading

- [W3C: Web Content Accessibility Guidelines (WCAG) 2.2](https://www.w3.org/TR/WCAG22/)
- [W3C: Applying WCAG 2 to non-web documents and software (WCAG2ICT)](https://www.w3.org/TR/wcag2ict-22/)
- [Microsoft: Make PowerPoint presentations accessible](https://support.microsoft.com/en-gb/accessibility/powerpoint/make-your-powerpoint-presentations-accessible-to-people-with-disabilities)
- [EverySlide: documented capabilities, source and limitations](https://github.com/Chris210/OpenUXTools/blob/main/tools/accessible-slides/README.md)

## Related guides

- [Accessible PowerPoint colour palettes: five starting combinations](accessible-powerpoint-colours.md)
- [How to design PowerPoint slides for colour blindness](colour-blind-presentations.md)
- [EverySlide WCAG 2.2 coverage matrix: checks, fixes and manual review](wcag-coverage-matrix.md)

[Download EverySlide for Mac](https://openuxtools.gumroad.com/l/EverySlide?utm_source=github&utm_medium=referral&utm_campaign=everyslide_discovery&utm_content=powerpoint-colour-contrast) · [Web version of this guide](https://chris210.github.io/OpenUXTools/everyslide/guides/powerpoint-colour-contrast/)
